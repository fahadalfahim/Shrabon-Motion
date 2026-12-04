import { dbQuery, defaultDb, type DbQueryable } from '@/lib/db/postgres';
import type { AvailabilityBlock, AvailabilityCheckResult, Vehicle } from '@/types';

export interface AvailabilitySettings {
  turnaroundBufferMinutes: number;
  pendingBlocksDates: boolean;
  holdDurationMinutes: number;
  allowHoldExtension: boolean;
  maxHoldExtensions: number;
}

export async function getAvailabilitySettings(db: DbQueryable = defaultDb): Promise<AvailabilitySettings> {
  const res = await db.query<{ content_en: Partial<AvailabilitySettings> }>(
    `SELECT content_en FROM website_content WHERE section_key = 'availability_settings' LIMIT 1`
  );
  const cfg = res.rows[0]?.content_en || {};
  return {
    turnaroundBufferMinutes: Number(cfg.turnaroundBufferMinutes ?? 60),
    pendingBlocksDates: cfg.pendingBlocksDates ?? true,
    holdDurationMinutes: Number(cfg.holdDurationMinutes ?? 30),
    allowHoldExtension: cfg.allowHoldExtension ?? true,
    maxHoldExtensions: Number(cfg.maxHoldExtensions ?? 2),
  };
}

export async function releaseExpiredPendingHolds(
  vehicleId?: string,
  db: DbQueryable = defaultDb
): Promise<number> {
  const res = await db.query<{ released: number }>(
    `SELECT expire_pending_holds($1::uuid) AS released`,
    [vehicleId ?? null]
  );
  return Number(res.rows[0]?.released ?? 0);
}

export async function checkVehicleAvailability(
  params: {
    vehicleId: string;
    pickupDatetime: Date;
    returnDatetime: Date;
    excludeBookingId?: string;
  },
  db: DbQueryable = defaultDb
): Promise<AvailabilityCheckResult> {
  await releaseExpiredPendingHolds(params.vehicleId, db);
  const settings = await getAvailabilitySettings(db);

  const res = await db.query<{ result: AvailabilityCheckResult }>(
    `SELECT check_vehicle_availability($1::uuid, $2::timestamptz, $3::timestamptz, $4::integer, $5::uuid) AS result`,
    [
      params.vehicleId,
      params.pickupDatetime.toISOString(),
      params.returnDatetime.toISOString(),
      settings.turnaroundBufferMinutes,
      params.excludeBookingId ?? null,
    ]
  );
  return res.rows[0]?.result ?? { available: false, conflict_type: 'error', reason: 'Availability check failed.' };
}

export async function computeCurrentEffectiveStatus(
  vehicleId: string,
  operationalStatus: Vehicle['operational_status']
): Promise<{
  effective_status: Vehicle['effective_status'];
  unavailable_until: string | null;
  unavailable_reason: string | null;
}> {
  if (operationalStatus === 'archived') {
    return { effective_status: 'archived', unavailable_until: null, unavailable_reason: 'Archived' };
  }

  await releaseExpiredPendingHolds(vehicleId);

  // Check active global fleet block covering now()
  const fleetBlock = await dbQuery<{ reason: string; end_datetime: string | null; is_indefinite: boolean }>(
    `SELECT reason, end_datetime, is_indefinite FROM fleet_availability_blocks
     WHERE is_active = true
       AND start_datetime <= now()
       AND (is_indefinite = true OR end_datetime > now())
     ORDER BY is_indefinite DESC, end_datetime DESC NULLS FIRST
     LIMIT 1`
  );
  if (fleetBlock.rows[0]) {
    return {
      effective_status: 'temporarily_unavailable',
      unavailable_until: fleetBlock.rows[0].is_indefinite ? null : fleetBlock.rows[0].end_datetime,
      unavailable_reason: fleetBlock.rows[0].reason,
    };
  }

  // Check active vehicle-specific block covering now()
  const vehBlock = await dbQuery<{ block_type: string; reason: string; end_datetime: string | null; is_indefinite: boolean }>(
    `SELECT block_type, reason, end_datetime, is_indefinite FROM vehicle_availability_blocks
     WHERE vehicle_id = $1 AND is_active = true
       AND start_datetime <= now()
       AND (is_indefinite = true OR end_datetime > now())
     ORDER BY is_indefinite DESC, end_datetime DESC NULLS FIRST
     LIMIT 1`,
    [vehicleId]
  );
  if (vehBlock.rows[0]) {
    return {
      effective_status: vehBlock.rows[0].block_type === 'maintenance' ? 'maintenance' : 'temporarily_unavailable',
      unavailable_until: vehBlock.rows[0].is_indefinite ? null : vehBlock.rows[0].end_datetime,
      unavailable_reason: vehBlock.rows[0].reason,
    };
  }

  // Check active/confirmed rental overlapping now()
  const activeBooking = await dbQuery<{ status: string; effective_return_datetime: string; hold_expires_at: string | null }>(
    `SELECT status, effective_return_datetime, hold_expires_at
     FROM bookings
     WHERE vehicle_id = $1
       AND pickup_datetime <= now()
       AND effective_return_datetime > now()
       AND (
         status IN ('active', 'confirmed', 'approved')
         OR (status IN ('pending', 'under_review') AND hold_active = true AND (hold_expires_at IS NULL OR hold_expires_at > now()))
       )
     ORDER BY CASE WHEN status = 'active' THEN 0 WHEN status IN ('confirmed', 'approved') THEN 1 ELSE 2 END
     LIMIT 1`,
    [vehicleId]
  );
  if (activeBooking.rows[0]) {
    const b = activeBooking.rows[0];
    if (b.status === 'pending' || b.status === 'under_review') {
      return {
        effective_status: 'pending_hold',
        unavailable_until: b.hold_expires_at || b.effective_return_datetime,
        unavailable_reason: 'Temporary guest hold active',
      };
    }
    return {
      effective_status: 'rented',
      unavailable_until: b.effective_return_datetime,
      unavailable_reason: 'Currently on active reservation',
    };
  }

  if (operationalStatus === 'maintenance') {
    return { effective_status: 'maintenance', unavailable_until: null, unavailable_reason: 'Scheduled Maintenance' };
  }

  return { effective_status: 'available', unavailable_until: null, unavailable_reason: null };
}

export async function createVehicleAvailabilityBlock(params: {
  vehicleId: string;
  startDatetime: Date;
  endDatetime: Date | null;
  isIndefinite: boolean;
  blockType: 'manual_block' | 'maintenance' | 'unavailable_until' | 'reserved_offline';
  reason: string;
  actorId: string;
}) {
  const res = await dbQuery<{ result: { block_id: string; vehicle_id: string } }>(
    `SELECT create_vehicle_block_atomic($1::uuid, $2::timestamptz, $3::timestamptz, $4::boolean, $5::text, $6::text, $7::uuid) AS result`,
    [
      params.vehicleId,
      params.startDatetime.toISOString(),
      params.endDatetime ? params.endDatetime.toISOString() : null,
      params.isIndefinite,
      params.blockType,
      params.reason,
      params.actorId,
    ]
  );
  return res.rows[0].result;
}

export async function createFleetAvailabilityBlock(params: {
  startDatetime: Date;
  endDatetime: Date | null;
  isIndefinite: boolean;
  blockType: 'fleet_shutdown' | 'holiday' | 'emergency' | 'maintenance';
  reason: string;
  actorId: string;
}) {
  const res = await dbQuery<{ result: { block_id: string } }>(
    `SELECT create_fleet_block_atomic($1::timestamptz, $2::timestamptz, $3::boolean, $4::text, $5::text, $6::uuid) AS result`,
    [
      params.startDatetime.toISOString(),
      params.endDatetime ? params.endDatetime.toISOString() : null,
      params.isIndefinite,
      params.blockType,
      params.reason,
      params.actorId,
    ]
  );
  return res.rows[0].result;
}

export async function releaseVehicleBlock(blockId: string, actorId: string) {
  await dbQuery(
    `UPDATE vehicle_availability_blocks
     SET is_active = false, released_by = $2, released_at = now()
     WHERE id = $1`,
    [blockId, actorId]
  );
  await dbQuery(
    `INSERT INTO audit_logs (actor_id, actor_type, action, entity_type, entity_id)
     VALUES ($1, 'admin', 'availability.vehicle_block_released', 'vehicle_availability_blocks', $2)`,
    [actorId, blockId]
  );
}

export async function releaseFleetBlock(blockId: string, actorId: string) {
  // Releases ONLY the global fleet block; never touches individual vehicle_availability_blocks
  await dbQuery(
    `UPDATE fleet_availability_blocks
     SET is_active = false, released_by = $2, released_at = now()
     WHERE id = $1`,
    [blockId, actorId]
  );
  await dbQuery(
    `INSERT INTO audit_logs (actor_id, actor_type, action, entity_type, entity_id)
     VALUES ($1, 'admin', 'availability.fleet_block_released', 'fleet_availability_blocks', $2)`,
    [actorId, blockId]
  );
}

export async function getAvailabilityCalendarData(params: {
  rangeStart: Date;
  rangeEnd: Date;
  vehicleId?: string;
}) {
  await releaseExpiredPendingHolds(params.vehicleId);

  const [vehicleBlocks, fleetBlocks, bookings, maintenance] = await Promise.all([
    dbQuery<AvailabilityBlock>(
      `SELECT vab.*, v.name_en AS vehicle_name_en
       FROM vehicle_availability_blocks vab
       JOIN vehicles v ON v.id = vab.vehicle_id
       WHERE ($3::uuid IS NULL OR vab.vehicle_id = $3::uuid)
         AND vab.start_datetime < $2::timestamptz
         AND (vab.is_indefinite = true OR vab.end_datetime > $1::timestamptz)
       ORDER BY vab.is_active DESC, vab.start_datetime ASC`,
      [params.rangeStart.toISOString(), params.rangeEnd.toISOString(), params.vehicleId ?? null]
    ),
    dbQuery<AvailabilityBlock>(
      `SELECT * FROM fleet_availability_blocks
       WHERE start_datetime < $2::timestamptz
         AND (is_indefinite = true OR end_datetime > $1::timestamptz)
       ORDER BY is_active DESC, start_datetime ASC`,
      [params.rangeStart.toISOString(), params.rangeEnd.toISOString()]
    ),
    dbQuery<{
      id: string;
      booking_code: string;
      vehicle_id: string;
      vehicle_name_en: string;
      status: string;
      pickup_datetime: string;
      return_datetime: string;
      effective_return_datetime: string;
      hold_active: boolean;
      hold_expires_at: string | null;
      customer_name: string;
    }>(
      `SELECT b.id, b.booking_code, b.vehicle_id, v.name_en AS vehicle_name_en,
              b.status, b.pickup_datetime, b.return_datetime, b.effective_return_datetime,
              b.hold_active, b.hold_expires_at, b.customer_name
       FROM bookings b
       JOIN vehicles v ON v.id = b.vehicle_id
       WHERE ($3::uuid IS NULL OR b.vehicle_id = $3::uuid)
         AND b.status NOT IN ('rejected', 'cancelled')
         AND b.pickup_datetime < $2::timestamptz
         AND b.effective_return_datetime > $1::timestamptz
       ORDER BY b.pickup_datetime ASC`,
      [params.rangeStart.toISOString(), params.rangeEnd.toISOString(), params.vehicleId ?? null]
    ),
    dbQuery<{
      id: string;
      vehicle_id: string;
      vehicle_name_en: string;
      title: string;
      maintenance_type: string;
      start_datetime: string;
      end_datetime: string | null;
      is_completed: boolean;
    }>(
      `SELECT m.id, m.vehicle_id, v.name_en AS vehicle_name_en, m.title, m.maintenance_type,
              m.start_datetime, m.end_datetime, m.is_completed
       FROM maintenance_records m
       JOIN vehicles v ON v.id = m.vehicle_id
       WHERE ($3::uuid IS NULL OR m.vehicle_id = $3::uuid)
         AND m.start_datetime < $2::timestamptz
         AND (m.end_datetime IS NULL OR m.end_datetime > $1::timestamptz)
       ORDER BY m.start_datetime ASC`,
      [params.rangeStart.toISOString(), params.rangeEnd.toISOString(), params.vehicleId ?? null]
    ),
  ]);

  return {
    vehicleBlocks: vehicleBlocks.rows,
    fleetBlocks: fleetBlocks.rows,
    bookings: bookings.rows,
    maintenance: maintenance.rows,
  };
}
