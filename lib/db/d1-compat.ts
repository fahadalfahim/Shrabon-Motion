// ==============================================================================
// Shrabon Motion — Cloudflare D1 Runtime Adapter
// Executes normalized SQLite queries & atomic transactions when env.DB is bound.
// ==============================================================================
import crypto from 'node:crypto';
import type { QueryResultRow } from 'pg';

export interface D1PreparedStatementLike {
  bind(...values: unknown[]): D1PreparedStatementLike;
  all<T = Record<string, unknown>>(): Promise<{ results?: T[]; meta?: { changes?: number } }>;
  run(): Promise<{ meta?: { changes?: number } }>;
}

export interface D1DatabaseLike {
  prepare(query: string): D1PreparedStatementLike;
  batch<T = unknown>(statements: D1PreparedStatementLike[]): Promise<T[]>;
}

const JSON_COLUMNS = new Set([
  'features_en',
  'features_bn',
  'specs',
  'content_en',
  'content_bn',
  'breakdown',
  'snapshot_breakdown',
  'before_state',
  'after_state',
  'delivery_summary',
  'subscription_json',
  'checklist',
  'photo_urls',
  'metadata',
]);

const BOOL_COLUMNS = new Set([
  'is_active',
  'is_featured',
  'chauffeur_available',
  'self_drive_available',
  'is_indefinite',
  'hold_active',
  'is_locked',
  'is_completed',
  'is_read',
  'is_archived',
  'is_primary',
  'push_enabled',
  'email_enabled',
  'whatsapp_enabled',
  'sms_enabled',
  'notify_new_booking',
  'notify_booking_status',
  'notify_payment',
  'notify_overdue_return',
  'notify_maintenance',
  'notify_availability',
  'webhook_verified',
  'accepted_by_customer',
  'is_system',
]);

export async function getCloudflareEnv(): Promise<Record<string, unknown>> {
  const cfEnv = (globalThis as { __SHRABON_CF_ENV?: Record<string, unknown> }).__SHRABON_CF_ENV;
  try {
    const cfMod = 'cloudflare:workers';
    const mod = (await import(/* @vite-ignore */ cfMod)) as {
      env?: Record<string, unknown>;
    };
    if (mod?.env && (mod.env.DB || Object.keys(mod.env).length > 0)) {
      return mod.env;
    }
  } catch {
    // Fallback to Pages _worker.js global env bridge below
  }
  return cfEnv ?? {};
}

export async function getCloudflareD1Binding(): Promise<D1DatabaseLike | null> {
  const env = await getCloudflareEnv();
  return (env?.DB as D1DatabaseLike | undefined) ?? null;
}

function normalizeRow(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    if (typeof v === 'string' && JSON_COLUMNS.has(k)) {
      try {
        out[k] = JSON.parse(v);
        continue;
      } catch {
        out[k] = v;
        continue;
      }
    }
    if (BOOL_COLUMNS.has(k) && (v === 0 || v === 1)) {
      out[k] = v === 1;
      continue;
    }
    out[k] = v;
  }
  return out;
}

function bindableValue(v: unknown): unknown {
  if (v === undefined) return null;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (v instanceof Date) return v.toISOString();
  if (typeof v === 'object' && v !== null) return JSON.stringify(v);
  return v;
}

/** Convert PostgreSQL parameterized query ($1, casts, now(), ILIKE) into SQLite ? placeholders. */
function pgToSqlite(sql: string, params: unknown[]): { sql: string; bound: unknown[] } {
  let converted = sql
    .replace(/::(uuid\[\]|text\[\]|integer\[\]|numeric\[\]|timestamptz|uuid|text|integer|numeric|boolean|date|jsonb)/g, '')
    .replace(/\bFOR\s+(?:UPDATE|SHARE)\b/gi, '')
    .replace(/\bILIKE\b/gi, 'LIKE')
    .replace(/\bnow\(\)/gi, "strftime('%Y-%m-%dT%H:%M:%fZ','now')")
    .replace(/\btrue\b/gi, '1')
    .replace(/\bfalse\b/gi, '0')
    .replace(/NULLIF\(([^,]+),\s*''\)/gi, "NULLIF($1, '')");

  // Handle `$N * interval '1 minute'` in extendPendingHold if ever reached
  converted = converted.replace(
    /GREATEST\(COALESCE\(hold_expires_at,\s*strftime\([^)]+\)\),\s*strftime\([^)]+\)\)\s*\+\s*\(\$\d+\s*\*\s*interval\s*'1 minute'\)/i,
    "strftime('%Y-%m-%dT%H:%M:%fZ', COALESCE(hold_expires_at, 'now'), '+' || ? || ' minutes')"
  );

  // SQLite scalar max/min equivalents for PostgreSQL GREATEST/LEAST
  converted = converted.replace(/\bGREATEST\(/gi, 'MAX(').replace(/\bLEAST\(/gi, 'MIN(');

  // Rewrite `= ANY($N)` where $N is an array parameter
  const expandedParams = [...params];
  converted = converted.replace(/=\s*ANY\(\$(\d+)\)/gi, (_m, idxStr) => {
    const arr = expandedParams[Number(idxStr) - 1];
    if (!Array.isArray(arr) || arr.length === 0) return 'IN (NULL)';
    const placeholders = arr.map((item) => {
      expandedParams.push(item);
      return `$${expandedParams.length}`;
    });
    return `IN (${placeholders.join(', ')})`;
  });

  const bound: unknown[] = [];
  const finalSql = converted.replace(/\$(\d+)/g, (_m, idxStr) => {
    const idx = Number(idxStr) - 1;
    bound.push(bindableValue(expandedParams[idx]));
    return '?';
  });

  return { sql: finalSql, bound };
}

async function runRawD1<T extends QueryResultRow = Record<string, unknown>>(
  db: D1DatabaseLike,
  rawSql: string,
  rawParams: unknown[] = []
): Promise<{ rows: T[]; rowCount: number }> {
  const { sql, bound } = pgToSqlite(rawSql, rawParams);
  const res = await db
    .prepare(sql)
    .bind(...bound)
    .all<Record<string, unknown>>();
  const rows = (res.results ?? []).map(normalizeRow) as T[];
  return { rows, rowCount: res.meta?.changes ?? rows.length };
}

function nowIso(): string {
  return new Date().toISOString();
}

function addMinutesIso(baseIso: string, minutes: number): string {
  return new Date(new Date(baseIso).getTime() + minutes * 60_000).toISOString();
}

// ==============================================================================
// D1 Implementations of Atomic PostgreSQL RPCs
// ==============================================================================
async function rpcExpirePendingHolds(db: D1DatabaseLike, vehicleId: string | null): Promise<number> {
  const now = nowIso();
  const staleRes = await runRawD1<{ id: string; status: string }>(
    db,
    `SELECT id, status FROM bookings
     WHERE hold_active = 1
       AND hold_expires_at IS NOT NULL
       AND hold_expires_at <= $1
       AND status IN ('pending', 'under_review')
       AND ($2 IS NULL OR vehicle_id = $2)`,
    [now, vehicleId]
  );

  for (const row of staleRes.rows) {
    await db.batch([
      db
        .prepare(`UPDATE bookings SET hold_active = 0, hold_released_at = ?, updated_at = ? WHERE id = ?`)
        .bind(now, now, row.id),
      db
        .prepare(
          `INSERT INTO booking_status_history (id, booking_id, from_status, to_status, actor_type, reason, metadata)
           VALUES (?, ?, ?, ?, 'system', 'Pending hold expired automatically; vehicle availability released.', ?)`
        )
        .bind(
          crypto.randomUUID(),
          row.id,
          row.status,
          row.status,
          JSON.stringify({ event: 'hold_expired', released_at: now })
        ),
    ]);
  }
  return staleRes.rows.length;
}

async function rpcCheckVehicleAvailability(
  db: D1DatabaseLike,
  vehicleId: string,
  pickupIso: string,
  returnIso: string,
  turnaroundMinutes: number,
  excludeBookingId: string | null
) {
  if (returnIso <= pickupIso) {
    return {
      available: false,
      conflict_type: 'invalid_range',
      reason: 'Return date/time must be strictly after pickup date/time.',
    };
  }

  const vRes = await runRawD1<{ id: string; operational_status: string }>(
    db,
    `SELECT id, operational_status FROM vehicles WHERE id = $1 LIMIT 1`,
    [vehicleId]
  );
  const veh = vRes.rows[0];
  if (!veh) {
    return { available: false, conflict_type: 'not_found', reason: 'Vehicle does not exist.' };
  }
  if (veh.operational_status === 'archived') {
    return {
      available: false,
      conflict_type: 'archived',
      reason: 'Vehicle is archived and unavailable for booking.',
    };
  }

  const effectiveEnd = addMinutesIso(returnIso, Math.max(0, turnaroundMinutes));
  const now = nowIso();

  // A. Fleet-wide active blocks
  const fleetRes = await runRawD1<{
    id: string;
    reason: string;
    end_datetime: string | null;
    is_indefinite: boolean;
  }>(
    db,
    `SELECT id, reason, end_datetime, is_indefinite FROM fleet_availability_blocks
     WHERE is_active = 1
       AND start_datetime < $2
       AND (is_indefinite = 1 OR end_datetime > $1)
     ORDER BY is_indefinite DESC, end_datetime DESC
     LIMIT 1`,
    [pickupIso, effectiveEnd]
  );
  if (fleetRes.rows[0]) {
    const fb = fleetRes.rows[0];
    return {
      available: false,
      conflict_type: 'fleet_block',
      conflict_id: fb.id,
      conflict_until: fb.end_datetime,
      is_indefinite: Boolean(fb.is_indefinite),
      reason: fb.reason,
    };
  }

  // B. Vehicle-specific active blocks
  const vehBlockRes = await runRawD1<{
    id: string;
    block_type: string;
    reason: string;
    end_datetime: string | null;
    is_indefinite: boolean;
  }>(
    db,
    `SELECT id, block_type, reason, end_datetime, is_indefinite FROM vehicle_availability_blocks
     WHERE vehicle_id = $1 AND is_active = 1
       AND start_datetime < $3
       AND (is_indefinite = 1 OR end_datetime > $2)
     ORDER BY is_indefinite DESC, end_datetime DESC
     LIMIT 1`,
    [vehicleId, pickupIso, effectiveEnd]
  );
  if (vehBlockRes.rows[0]) {
    const vb = vehBlockRes.rows[0];
    return {
      available: false,
      conflict_type: vb.block_type,
      conflict_id: vb.id,
      conflict_until: vb.end_datetime,
      is_indefinite: Boolean(vb.is_indefinite),
      reason: vb.reason,
    };
  }

  // C. Incomplete maintenance
  const maintRes = await runRawD1<{ id: string; title: string; end_datetime: string | null }>(
    db,
    `SELECT id, title, end_datetime FROM maintenance_records
     WHERE vehicle_id = $1 AND is_completed = 0
       AND start_datetime < $3
       AND (end_datetime IS NULL OR end_datetime > $2)
     LIMIT 1`,
    [vehicleId, pickupIso, effectiveEnd]
  );
  if (maintRes.rows[0]) {
    const m = maintRes.rows[0];
    return {
      available: false,
      conflict_type: 'maintenance',
      conflict_id: m.id,
      conflict_until: m.end_datetime,
      is_indefinite: m.end_datetime == null,
      reason: m.title,
    };
  }

  // D. Committed bookings or non-expired holds
  const bRes = await runRawD1<{
    id: string;
    status: string;
    effective_return_datetime: string;
  }>(
    db,
    `SELECT id, status, effective_return_datetime FROM bookings
     WHERE vehicle_id = $1
       AND ($2 IS NULL OR id <> $2)
       AND (
         status IN ('approved', 'confirmed', 'active')
         OR (status IN ('pending', 'under_review') AND hold_active = 1 AND (hold_expires_at IS NULL OR hold_expires_at > $5))
       )
       AND pickup_datetime < $4
       AND effective_return_datetime > $3
     ORDER BY effective_return_datetime DESC
     LIMIT 1`,
    [vehicleId, excludeBookingId, pickupIso, effectiveEnd, now]
  );
  if (bRes.rows[0]) {
    const b = bRes.rows[0];
    const isHold = b.status === 'pending' || b.status === 'under_review';
    return {
      available: false,
      conflict_type: isHold ? 'pending_hold' : 'booking',
      conflict_id: b.id,
      conflict_until: b.effective_return_datetime,
      reason: isHold
        ? 'Vehicle currently has an active temporary hold for overlapping dates.'
        : 'Vehicle is already booked for the selected date and time range.',
    };
  }

  return { available: true, conflict_type: null, conflict_until: null, reason: null };
}

async function rpcCreateGuestBookingAtomic(db: D1DatabaseLike, params: unknown[]) {
  const [
    vehicleId,
    bookingCode,
    tokenHash,
    pickupIso,
    returnIso,
    turnaroundMinutes,
    pickupLocation,
    dropoffLocation,
    deliveryPreference,
    driveMode,
    customerName,
    customerPhone,
    phoneNormalized,
    customerEmail,
    drivingLicense,
    customerNotes,
    couponCode,
    holdActive,
    holdExpiresAt,
    estimatedTotalBdt,
    securityDepositBdt,
    snapshotJsonStr,
  ] = params as [
    string, string, string, string, string, number,
    string, string, string, string, string, string,
    string, string, string, string, string, boolean,
    string | null, number, number, string
  ];

  await rpcExpirePendingHolds(db, vehicleId);
  const avail = await rpcCheckVehicleAvailability(
    db,
    vehicleId,
    pickupIso,
    returnIso,
    Number(turnaroundMinutes || 0),
    null
  );
  if (!avail.available) {
    throw new Error(`SHRABON_UNAVAILABLE:${avail.reason || 'Vehicle is unavailable.'}`);
  }

  const now = nowIso();
  const existingCust = await runRawD1<{ id: string }>(
    db,
    `SELECT id FROM customers WHERE phone_normalized = $1 LIMIT 1`,
    [phoneNormalized]
  );
  const customerId = existingCust.rows[0]?.id || crypto.randomUUID();
  const bookingId = crypto.randomUUID();
  const effectiveEnd = addMinutesIso(returnIso, Math.max(0, Number(turnaroundMinutes || 0)));
  const snap = JSON.parse(snapshotJsonStr || '{}') as Record<string, unknown>;

  const statements = [];
  if (existingCust.rows[0]) {
    statements.push(
      db
        .prepare(
          `UPDATE customers SET full_name = ?, phone = ?, email = COALESCE(NULLIF(?, ''), email),
           driving_license_number = COALESCE(NULLIF(?, ''), driving_license_number), updated_at = ? WHERE id = ?`
        )
        .bind(customerName, customerPhone, customerEmail || '', drivingLicense || '', now, customerId)
    );
  } else {
    statements.push(
      db
        .prepare(
          `INSERT INTO customers (id, full_name, phone, phone_normalized, email, driving_license_number)
           VALUES (?, ?, ?, ?, NULLIF(?, ''), NULLIF(?, ''))`
        )
        .bind(customerId, customerName, customerPhone, phoneNormalized, customerEmail || '', drivingLicense || '')
    );
  }

  statements.push(
    db
      .prepare(
        `INSERT INTO bookings (
          id, booking_code, tracking_token_hash, vehicle_id, customer_id, status,
          pickup_datetime, return_datetime, effective_return_datetime,
          pickup_location, dropoff_location, delivery_preference, drive_mode,
          customer_name, customer_phone, customer_email, driving_license_details,
          customer_notes, coupon_code, hold_active, hold_expires_at,
          estimated_total_bdt, final_total_bdt, security_deposit_bdt
        ) VALUES (?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, NULLIF(?, ''), ?, ?, ?, ?, NULLIF(?, ''), NULLIF(?, ''), NULLIF(?, ''), NULLIF(?, ''), ?, ?, ?, ?, ?)`
      )
      .bind(
        bookingId, bookingCode, tokenHash, vehicleId, customerId,
        pickupIso, returnIso, effectiveEnd,
        pickupLocation, dropoffLocation || '', deliveryPreference, driveMode,
        customerName, customerPhone, customerEmail || '', drivingLicense || '',
        customerNotes || '', couponCode || '', holdActive ? 1 : 0, holdExpiresAt || null,
        estimatedTotalBdt, estimatedTotalBdt, securityDepositBdt
      ),
    db
      .prepare(
        `INSERT INTO booking_price_snapshots (
          id, booking_id, pricing_tier, duration_hours, duration_days, extra_days, extra_hours,
          base_rate_bdt, base_subtotal_bdt, seasonal_adjustment_bdt, delivery_charge_bdt,
          chauffeur_fee_bdt, discount_bdt, coupon_code, rental_total_bdt, security_deposit_bdt,
          breakdown, is_locked
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULLIF(?, ''), ?, ?, ?, 0)`
      )
      .bind(
        crypto.randomUUID(),
        bookingId,
        String(snap.pricing_tier || 'daily'),
        Number(snap.duration_hours || 24),
        Number(snap.duration_days || 1),
        Number(snap.extra_days || 0),
        Number(snap.extra_hours || 0),
        Number(snap.base_rate_bdt || estimatedTotalBdt),
        Number(snap.base_subtotal_bdt || estimatedTotalBdt),
        Number(snap.seasonal_adjustment_bdt || 0),
        Number(snap.delivery_charge_bdt || 0),
        Number(snap.chauffeur_fee_bdt || 0),
        Number(snap.discount_bdt || 0),
        couponCode || '',
        estimatedTotalBdt,
        securityDepositBdt,
        snapshotJsonStr || '{}'
      ),
    db
      .prepare(
        `INSERT INTO booking_status_history (id, booking_id, from_status, to_status, actor_type, reason)
         VALUES (?, ?, NULL, 'pending', 'customer', 'Guest booking request submitted.')`
      )
      .bind(crypto.randomUUID(), bookingId),
    db
      .prepare(
        `INSERT INTO audit_logs (id, actor_type, action, entity_type, entity_id, after_state)
         VALUES (?, 'guest', 'booking.created', 'bookings', ?, ?)`
      )
      .bind(
        crypto.randomUUID(),
        bookingId,
        JSON.stringify({
          booking_code: bookingCode,
          vehicle_id: vehicleId,
          pickup_datetime: pickupIso,
          return_datetime: returnIso,
          estimated_total_bdt: estimatedTotalBdt,
        })
      )
  );

  await db.batch(statements);
  return { booking_id: bookingId, booking_code: bookingCode, customer_id: customerId, status: 'pending' };
}

async function rpcTransitionBookingStatusAtomic(db: D1DatabaseLike, params: unknown[]) {
  const [bookingId, toStatus, actorId, reason, turnaroundMinutes, lateFeeBdt, actualReturnIso] =
    params as [string, string, string, string | null, number, number, string | null];

  const bRes = await runRawD1<{
    id: string;
    vehicle_id: string;
    status: string;
    pickup_datetime: string;
    return_datetime: string;
    hold_active: boolean;
    estimated_total_bdt: number;
    late_fee_bdt: number;
    confirmed_at: string | null;
    started_at: string | null;
    completed_at: string | null;
    cancelled_at: string | null;
    cancellation_reason: string | null;
    rejection_reason: string | null;
    actual_return_datetime: string | null;
  }>(db, `SELECT * FROM bookings WHERE id = $1 LIMIT 1`, [bookingId]);
  const b = bRes.rows[0];
  if (!b) throw new Error('SHRABON_NOT_FOUND:Booking not found.');

  await rpcExpirePendingHolds(db, b.vehicle_id);

  if (['approved', 'confirmed', 'active'].includes(toStatus)) {
    const avail = await rpcCheckVehicleAvailability(
      db,
      b.vehicle_id,
      b.pickup_datetime,
      b.return_datetime,
      Number(turnaroundMinutes || 60),
      b.id
    );
    if (!avail.available) {
      throw new Error(`SHRABON_UNAVAILABLE:${avail.reason || 'Conflicting booking or availability block exists.'}`);
    }
  }

  const now = nowIso();
  const clearHold = ['rejected', 'cancelled', 'completed', 'approved', 'confirmed', 'active'].includes(toStatus);
  const nextHoldActive = clearHold ? 0 : b.hold_active ? 1 : 0;
  const nextLateFee = Number(lateFeeBdt || 0) > 0 ? Number(lateFeeBdt) : Number(b.late_fee_bdt || 0);
  const nextFinal = Number(lateFeeBdt || 0) > 0 ? Number(b.estimated_total_bdt) + Number(lateFeeBdt) : undefined;

  const stmts = [
    db
      .prepare(
        `UPDATE bookings SET
          status = ?,
          hold_active = ?,
          hold_released_at = CASE WHEN ? = 1 AND hold_active = 1 THEN ? ELSE hold_released_at END,
          confirmed_at = CASE WHEN ? = 'confirmed' AND confirmed_at IS NULL THEN ? ELSE confirmed_at END,
          started_at = CASE WHEN ? = 'active' AND started_at IS NULL THEN ? ELSE started_at END,
          completed_at = CASE WHEN ? = 'completed' AND completed_at IS NULL THEN ? ELSE completed_at END,
          cancelled_at = CASE WHEN ? = 'cancelled' AND cancelled_at IS NULL THEN ? ELSE cancelled_at END,
          cancellation_reason = CASE WHEN ? = 'cancelled' THEN COALESCE(?, cancellation_reason) ELSE cancellation_reason END,
          rejection_reason = CASE WHEN ? = 'rejected' THEN COALESCE(?, rejection_reason) ELSE rejection_reason END,
          actual_return_datetime = COALESCE(?, actual_return_datetime),
          late_fee_bdt = ?,
          final_total_bdt = COALESCE(?, final_total_bdt),
          updated_at = ?
         WHERE id = ?`
      )
      .bind(
        toStatus,
        nextHoldActive,
        clearHold ? 1 : 0,
        now,
        toStatus,
        now,
        toStatus,
        now,
        toStatus,
        now,
        toStatus,
        now,
        toStatus,
        reason ?? null,
        toStatus,
        reason ?? null,
        actualReturnIso ?? null,
        nextLateFee,
        nextFinal ?? null,
        now,
        bookingId
      ),
    db
      .prepare(
        `INSERT INTO booking_status_history (id, booking_id, from_status, to_status, changed_by, actor_type, reason)
         VALUES (?, ?, ?, ?, ?, 'admin', ?)`
      )
      .bind(crypto.randomUUID(), bookingId, b.status, toStatus, actorId, reason ?? null),
    db
      .prepare(
        `INSERT INTO audit_logs (id, actor_id, actor_type, action, entity_type, entity_id, before_state, after_state)
         VALUES (?, ?, 'admin', 'booking.status_changed', 'bookings', ?, ?, ?)`
      )
      .bind(
        crypto.randomUUID(),
        actorId,
        bookingId,
        JSON.stringify({ status: b.status }),
        JSON.stringify({ status: toStatus, reason: reason ?? null })
      ),
  ];

  if (toStatus === 'confirmed') {
    stmts.push(
      db
        .prepare(`UPDATE booking_price_snapshots SET is_locked = 1, locked_at = ? WHERE booking_id = ?`)
        .bind(now, bookingId)
    );
  }

  await db.batch(stmts);
  return { booking_id: bookingId, from_status: b.status, to_status: toStatus };
}

async function rpcCreateBlockAtomic(
  db: D1DatabaseLike,
  scope: 'vehicle' | 'fleet',
  params: unknown[]
) {
  const blockId = crypto.randomUUID();
  if (scope === 'vehicle') {
    const [vehicleId, startIso, endIso, isIndefinite, blockType, reason, createdBy] = params as [
      string, string, string | null, boolean, string, string, string
    ];
    const effectiveEnd = isIndefinite ? '9999-12-31T23:59:59Z' : endIso!;
    const conflict = await runRawD1<{ booking_code: string; pickup_datetime: string; return_datetime: string }>(
      db,
      `SELECT booking_code, pickup_datetime, return_datetime FROM bookings
       WHERE vehicle_id = $1 AND status IN ('approved', 'confirmed', 'active')
         AND pickup_datetime < $3 AND effective_return_datetime > $2
       LIMIT 1`,
      [vehicleId, startIso, effectiveEnd]
    );
    if (conflict.rows[0]) {
      const c = conflict.rows[0];
      throw new Error(
        `SHRABON_BOOKING_CONFLICT:Cannot block vehicle during confirmed booking ${c.booking_code} (${c.pickup_datetime} to ${c.return_datetime}).`
      );
    }

    await db.batch([
      db
        .prepare(
          `INSERT INTO vehicle_availability_blocks
           (id, vehicle_id, start_datetime, end_datetime, is_indefinite, block_type, reason, is_active, created_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`
        )
        .bind(blockId, vehicleId, startIso, isIndefinite ? null : endIso, isIndefinite ? 1 : 0, blockType, reason, createdBy),
      db
        .prepare(
          `INSERT INTO audit_logs (id, actor_id, actor_type, action, entity_type, entity_id, after_state)
           VALUES (?, ?, 'admin', 'availability.vehicle_blocked', 'vehicle_availability_blocks', ?, ?)`
        )
        .bind(blockId, createdBy, blockId, JSON.stringify({ vehicle_id: vehicleId, start: startIso, end: endIso, indefinite: isIndefinite, reason })),
    ]);
    return { block_id: blockId, vehicle_id: vehicleId };
  }

  const [startIso, endIso, isIndefinite, blockType, reason, createdBy] = params as [
    string, string | null, boolean, string, string, string
  ];
  const effectiveEnd = isIndefinite ? '9999-12-31T23:59:59Z' : endIso!;
  const conflict = await runRawD1<{ booking_code: string; pickup_datetime: string; return_datetime: string }>(
    db,
    `SELECT booking_code, pickup_datetime, return_datetime FROM bookings
     WHERE status IN ('approved', 'confirmed', 'active')
       AND pickup_datetime < $2 AND effective_return_datetime > $1
     LIMIT 1`,
    [startIso, effectiveEnd]
  );
  if (conflict.rows[0]) {
    const c = conflict.rows[0];
    throw new Error(
      `SHRABON_BOOKING_CONFLICT:Fleet block conflicts with confirmed booking ${c.booking_code} (${c.pickup_datetime} to ${c.return_datetime}).`
    );
  }

  await db.batch([
    db
      .prepare(
        `INSERT INTO fleet_availability_blocks
         (id, start_datetime, end_datetime, is_indefinite, block_type, reason, is_active, created_by)
         VALUES (?, ?, ?, ?, ?, ?, 1, ?)`
      )
      .bind(blockId, startIso, isIndefinite ? null : endIso, isIndefinite ? 1 : 0, blockType, reason, createdBy),
    db
      .prepare(
        `INSERT INTO audit_logs (id, actor_id, actor_type, action, entity_type, entity_id, after_state)
         VALUES (?, ?, 'admin', 'availability.fleet_blocked', 'fleet_availability_blocks', ?, ?)`
      )
      .bind(crypto.randomUUID(), createdBy, blockId, JSON.stringify({ start: startIso, end: endIso, indefinite: isIndefinite, reason })),
  ]);
  return { block_id: blockId };
}

async function rpcRecordPaymentAtomic(db: D1DatabaseLike, params: unknown[]) {
  const [
    bookingId,
    category,
    method,
    amountBdt,
    receiptNumber,
    referenceNumber,
    notes,
    recordedBy,
    idempotencyKey,
  ] = params as [string, string, string, number, string, string, string, string, string | null];

  if (idempotencyKey) {
    const existing = await runRawD1<{ payment_id: string }>(
      db,
      `SELECT payment_id FROM payment_transactions WHERE idempotency_key = $1 LIMIT 1`,
      [idempotencyKey]
    );
    if (existing.rows[0]) {
      return { payment_id: existing.rows[0].payment_id, deduplicated: true };
    }
  }

  const bRes = await runRawD1<{ id: string; customer_id: string }>(
    db,
    `SELECT id, customer_id FROM bookings WHERE id = $1 LIMIT 1`,
    [bookingId]
  );
  const booking = bRes.rows[0];
  if (!booking) throw new Error('SHRABON_NOT_FOUND:Booking not found.');

  const paymentId = crypto.randomUUID();
  const txId = crypto.randomUUID();

  await db.batch([
    db
      .prepare(
        `INSERT INTO payments (id, booking_id, customer_id, payment_category, method, amount_bdt, status, receipt_number, reference_number, notes, recorded_by)
         VALUES (?, ?, ?, ?, ?, ?, 'completed', ?, NULLIF(?, ''), NULLIF(?, ''), ?)`
      )
      .bind(paymentId, bookingId, booking.customer_id, category, method, amountBdt, receiptNumber, referenceNumber || '', notes || '', recordedBy),
    db
      .prepare(
        `INSERT INTO payment_transactions (id, payment_id, booking_id, provider, external_tx_id, idempotency_key, amount_bdt, currency, status, webhook_verified)
         VALUES (?, ?, ?, ?, NULLIF(?, ''), ?, ?, 'BDT', 'completed', 1)`
      )
      .bind(txId, paymentId, bookingId, method, referenceNumber || '', idempotencyKey || null, amountBdt),
    category === 'security_deposit'
      ? db.prepare(`UPDATE bookings SET paid_deposit_bdt = paid_deposit_bdt + ? WHERE id = ?`).bind(amountBdt, bookingId)
      : db.prepare(`UPDATE bookings SET paid_rental_bdt = paid_rental_bdt + ? WHERE id = ?`).bind(amountBdt, bookingId),
    db
      .prepare(
        `INSERT INTO audit_logs (id, actor_id, actor_type, action, entity_type, entity_id, after_state)
         VALUES (?, ?, 'admin', 'payment.recorded', 'payments', ?, ?)`
      )
      .bind(crypto.randomUUID(), recordedBy, paymentId, JSON.stringify({ booking_id: bookingId, category, method, amount_bdt: amountBdt })),
  ]);

  return { payment_id: paymentId, deduplicated: false };
}

export async function d1Query<T extends QueryResultRow = Record<string, unknown>>(
  db: D1DatabaseLike,
  text: string,
  params: unknown[] = []
): Promise<{ rows: T[]; rowCount: number }> {
  const trimmed = text.trim();

  if (/^SELECT\s+expire_pending_holds\(/i.test(trimmed)) {
    const released = await rpcExpirePendingHolds(db, (params[0] as string | null) ?? null);
    return { rows: [{ released } as unknown as T], rowCount: 1 };
  }

  if (/^SELECT\s+check_vehicle_availability\(/i.test(trimmed)) {
    const result = await rpcCheckVehicleAvailability(
      db,
      params[0] as string,
      params[1] as string,
      params[2] as string,
      Number(params[3] ?? 60),
      (params[4] as string | null) ?? null
    );
    return { rows: [{ result } as unknown as T], rowCount: 1 };
  }

  if (/^SELECT\s+create_guest_booking_atomic\(/i.test(trimmed)) {
    const result = await rpcCreateGuestBookingAtomic(db, params);
    return { rows: [{ result } as unknown as T], rowCount: 1 };
  }

  if (/^SELECT\s+transition_booking_status_atomic\(/i.test(trimmed)) {
    const result = await rpcTransitionBookingStatusAtomic(db, params);
    return { rows: [{ result } as unknown as T], rowCount: 1 };
  }

  if (/^SELECT\s+create_vehicle_block_atomic\(/i.test(trimmed)) {
    const result = await rpcCreateBlockAtomic(db, 'vehicle', params);
    return { rows: [{ result } as unknown as T], rowCount: 1 };
  }

  if (/^SELECT\s+create_fleet_block_atomic\(/i.test(trimmed)) {
    const result = await rpcCreateBlockAtomic(db, 'fleet', params);
    return { rows: [{ result } as unknown as T], rowCount: 1 };
  }

  if (/^SELECT\s+record_payment_atomic\(/i.test(trimmed)) {
    const result = await rpcRecordPaymentAtomic(db, params);
    return { rows: [{ result } as unknown as T], rowCount: 1 };
  }

  return runRawD1<T>(db, text, params);
}
