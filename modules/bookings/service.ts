import { dbQuery, dbTransaction } from '@/lib/db/postgres';
import {
  generateAgreementNumber,
  generateBookingCode,
  generateGuestTrackingToken,
  hashTrackingToken,
  normalizeBangladeshPhone,
} from '@/lib/security/tokens';
import {
  checkVehicleAvailability,
  getAvailabilitySettings,
  releaseExpiredPendingHolds,
} from '@/modules/availability/service';
import { calculateServerSidePrice } from '@/modules/pricing/calculator';
import { dispatchAdminNotification } from '@/modules/notifications/dispatcher';
import { submitGuestMfsPayment } from '@/modules/payments/service';
import type { BookingStatus, BookingSummary } from '@/types';

export interface CreateGuestBookingInput {
  vehicleId: string;
  pickupDatetime: Date;
  returnDatetime: Date;
  pickupLocation: string;
  dropoffLocation?: string;
  deliveryPreference: 'pickup_hub' | 'dhaka_delivery' | 'airport_pickup' | 'chauffeur_included';
  driveMode: 'with_driver' | 'self_drive';
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  drivingLicenseDetails?: string;
  handoverPreferenceNote?: string;
  customerNotes?: string;
  couponCode?: string;
  mfsPayment?: {
    method: 'bkash' | 'nagad' | 'rocket';
    paymentCategory?: 'rental' | 'security_deposit';
    amountBdt: number;
    senderPhone: string;
    transactionId: string;
  };
}

export async function submitGuestBooking(input: CreateGuestBookingInput): Promise<{
  bookingId: string;
  bookingCode: string;
  trackingToken: string;
  status: BookingStatus;
  holdActive: boolean;
  holdExpiresAt: string | null;
  priceBreakdown: Awaited<ReturnType<typeof calculateServerSidePrice>>;
}> {
  if (input.returnDatetime <= input.pickupDatetime) {
    throw new Error('Return date/time must be after pickup date/time.');
  }

  const settings = await getAvailabilitySettings();
  const priceBreakdown = await calculateServerSidePrice({
    vehicleId: input.vehicleId,
    pickupDatetime: input.pickupDatetime,
    returnDatetime: input.returnDatetime,
    deliveryPreference: input.deliveryPreference,
    driveMode: input.driveMode,
    couponCode: input.couponCode,
  });

  const bookingCode = generateBookingCode();
  const { rawToken, tokenHash } = generateGuestTrackingToken();
  const normalizedPhone = normalizeBangladeshPhone(input.customerPhone);

  const holdActive = Boolean(settings.pendingBlocksDates);
  const holdExpiresAt = holdActive
    ? new Date(Date.now() + settings.holdDurationMinutes * 60 * 1000).toISOString()
    : null;

  const normalizedNotes = [
    input.handoverPreferenceNote?.trim()
      ? `Handover Preference: ${input.handoverPreferenceNote.trim()}`
      : '',
    input.customerNotes?.trim() || '',
  ]
    .filter(Boolean)
    .join(' | ');

  const rpcRes = await dbQuery<{ result: { booking_id: string; booking_code: string; status: BookingStatus } }>(
    `SELECT create_guest_booking_atomic(
      $1::uuid, $2::text, $3::text,
      $4::timestamptz, $5::timestamptz, $6::integer,
      $7::text, $8::text, $9::text, $10::text,
      $11::text, $12::text, $13::text, $14::text,
      $15::text, $16::text, $17::text,
      $18::boolean, $19::timestamptz,
      $20::numeric, $21::numeric, $22::jsonb
    ) AS result`,
    [
      input.vehicleId,
      bookingCode,
      tokenHash,
      input.pickupDatetime.toISOString(),
      input.returnDatetime.toISOString(),
      settings.turnaroundBufferMinutes,
      input.pickupLocation.trim(),
      input.dropoffLocation?.trim() || '',
      input.deliveryPreference,
      input.driveMode,
      input.customerName.trim(),
      input.customerPhone.trim(),
      normalizedPhone,
      input.customerEmail?.trim() || '',
      input.drivingLicenseDetails?.trim() || '',
      normalizedNotes,
      priceBreakdown.coupon_code || '',
      holdActive,
      holdExpiresAt,
      priceBreakdown.rental_total_bdt,
      priceBreakdown.security_deposit_bdt,
      JSON.stringify(priceBreakdown),
    ]
  );

  const created = rpcRes.rows[0].result;

  // Snapshot rental agreement terms for legal transparency
  const policyRes = await dbQuery<{
    content_en: { termsBody?: string };
    content_bn: { termsBody?: string };
  }>(`SELECT content_en, content_bn FROM website_content WHERE section_key = 'policies' LIMIT 1`);
  const termsEn = policyRes.rows[0]?.content_en?.termsBody || 'Standard Ventures Travel Rental Terms';
  const termsBn = policyRes.rows[0]?.content_bn?.termsBody || 'ভেনচারস ট্রাভেল স্ট্যান্ডার্ড ভাড়ার শর্তাবলি';

  await dbQuery(
    `INSERT INTO rental_agreements (booking_id, agreement_number, terms_snapshot_en, terms_snapshot_bn, accepted_by_customer, accepted_at)
     VALUES ($1, $2, $3, $4, true, now())`,
    [created.booking_id, generateAgreementNumber(), termsEn, termsBn]
  );

  if (priceBreakdown.coupon_code) {
    await dbQuery(`UPDATE coupons SET used_count = used_count + 1 WHERE code = $1`, [
      priceBreakdown.coupon_code,
    ]);
  }

  if (input.mfsPayment) {
    await submitGuestMfsPayment({
      bookingId: created.booking_id,
      method: input.mfsPayment.method,
      paymentCategory: input.mfsPayment.paymentCategory || 'rental',
      amountBdt: input.mfsPayment.amountBdt,
      senderPhone: input.mfsPayment.senderPhone,
      transactionId: input.mfsPayment.transactionId,
    });
  }

  // Trigger real server-side admin push notification (never blocks booking return if push provider fails)
  const vRes = await dbQuery<{ name_en: string }>('SELECT name_en FROM vehicles WHERE id = $1', [
    input.vehicleId,
  ]);
  const vehicleName = vRes.rows[0]?.name_en || 'Vehicle';

  try {
    await dispatchAdminNotification({
      eventType: 'new_booking',
      title: 'New Rental Request — Ventures Travel',
      body: `Vehicle: ${vehicleName} | Customer: ${input.customerName.trim()} | Code: ${created.booking_code} | Status: Pending`,
      deepLink: `/admin/bookings?bookingId=${created.booking_id}`,
      bookingId: created.booking_id,
      vehicleId: input.vehicleId,
    });
  } catch (notifyErr) {
    console.error('Notification dispatch warning:', notifyErr);
  }

  return {
    bookingId: created.booking_id,
    bookingCode: created.booking_code,
    trackingToken: rawToken,
    status: created.status,
    holdActive,
    holdExpiresAt,
    priceBreakdown,
  };
}

export async function getGuestBookingByTrackingToken(rawToken: string) {
  if (!rawToken || rawToken.length < 16) return null;
  await releaseExpiredPendingHolds();
  const tokenHash = hashTrackingToken(rawToken);

  const res = await dbQuery<
    BookingSummary & {
      vehicle_name_en: string;
      vehicle_name_bn: string;
      vehicle_slug: string;
      vehicle_category: string;
      vehicle_registration: string;
      vehicle_image: string | null;
      agreement_number: string | null;
      terms_snapshot_en: string | null;
      terms_snapshot_bn: string | null;
      snapshot_breakdown: Record<string, unknown> | null;
    }
  >(
    `SELECT b.*,
            v.name_en AS vehicle_name_en,
            v.name_bn AS vehicle_name_bn,
            v.slug AS vehicle_slug,
            v.category AS vehicle_category,
            v.registration_number AS vehicle_registration,
            (SELECT url FROM vehicle_images vi WHERE vi.vehicle_id = v.id ORDER BY vi.is_primary DESC, vi.sort_order ASC LIMIT 1) AS vehicle_image,
            ra.agreement_number,
            ra.terms_snapshot_en,
            ra.terms_snapshot_bn,
            bps.breakdown AS snapshot_breakdown
     FROM bookings b
     JOIN vehicles v ON v.id = b.vehicle_id
     LEFT JOIN rental_agreements ra ON ra.booking_id = b.id
     LEFT JOIN booking_price_snapshots bps ON bps.booking_id = b.id
     WHERE b.tracking_token_hash = $1
     LIMIT 1`,
    [tokenHash]
  );

  const row = res.rows[0];
  if (!row) return null;

  const historyRes = await dbQuery<{
    id: string;
    from_status: string | null;
    to_status: string;
    actor_type: string;
    reason: string | null;
    created_at: string;
  }>(
    `SELECT id, from_status, to_status, actor_type, reason, created_at
     FROM booking_status_history
     WHERE booking_id = $1
     ORDER BY created_at ASC`,
    [row.id]
  );

  const paymentsRes = await dbQuery<{
    id: string;
    payment_category: string;
    method: string;
    amount_bdt: number;
    status: string;
    receipt_number: string;
    reference_number: string | null;
    paid_at: string;
  }>(
    `SELECT id, payment_category, method, amount_bdt, status, receipt_number, reference_number, paid_at
     FROM payments
     WHERE booking_id = $1 AND status IN ('completed', 'pending')
     ORDER BY paid_at DESC`,
    [row.id]
  );

  // Redact sensitive internal admin notes before returning to guest
  return {
    booking: {
      id: row.id,
      booking_code: row.booking_code,
      status: row.status,
      pickup_datetime: row.pickup_datetime,
      return_datetime: row.return_datetime,
      pickup_location: row.pickup_location,
      dropoff_location: row.dropoff_location,
      delivery_preference: row.delivery_preference,
      drive_mode: row.drive_mode,
      customer_name: row.customer_name,
      customer_phone_masked: row.customer_phone.replace(/(\d{4})\d+(\d{2})/, '$1*****$2'),
      hold_active: row.hold_active,
      hold_expires_at: row.hold_expires_at,
      estimated_total_bdt: Number(row.estimated_total_bdt),
      final_total_bdt: Number(row.final_total_bdt),
      security_deposit_bdt: Number(row.security_deposit_bdt),
      paid_rental_bdt: Number(row.paid_rental_bdt),
      paid_deposit_bdt: Number(row.paid_deposit_bdt),
      late_fee_bdt: Number(row.late_fee_bdt),
      customer_notes: row.customer_notes ?? null,
      created_at: row.created_at,
    },
    vehicle: {
      id: row.vehicle_id,
      name_en: row.vehicle_name_en,
      name_bn: row.vehicle_name_bn,
      slug: row.vehicle_slug,
      category: row.vehicle_category,
      image: row.vehicle_image,
    },
    agreement: row.agreement_number
      ? {
          agreement_number: row.agreement_number,
          terms_en: row.terms_snapshot_en,
          terms_bn: row.terms_snapshot_bn,
        }
      : null,
    breakdown: row.snapshot_breakdown,
    history: historyRes.rows,
    payments: paymentsRes.rows.map((p) => ({ ...p, amount_bdt: Number(p.amount_bdt) })),
  };
}

export async function transitionBookingStatus(params: {
  bookingId: string;
  toStatus: BookingStatus;
  actorId: string;
  reason?: string;
  lateFeeBdt?: number;
  actualReturnDatetime?: Date;
}) {
  const settings = await getAvailabilitySettings();

  const res = await dbQuery<{
    result: { booking_id: string; from_status: BookingStatus; to_status: BookingStatus };
  }>(
    `SELECT transition_booking_status_atomic($1::uuid, $2::text, $3::uuid, $4::text, $5::integer, $6::numeric, $7::timestamptz) AS result`,
    [
      params.bookingId,
      params.toStatus,
      params.actorId,
      params.reason || null,
      settings.turnaroundBufferMinutes,
      params.lateFeeBdt ?? 0,
      params.actualReturnDatetime ? params.actualReturnDatetime.toISOString() : null,
    ]
  );

  const info = res.rows[0].result;

  const bRes = await dbQuery<{ booking_code: string; vehicle_id: string; customer_name: string }>(
    `SELECT booking_code, vehicle_id, customer_name FROM bookings WHERE id = $1`,
    [params.bookingId]
  );
  const b = bRes.rows[0];
  if (b && ['approved', 'confirmed', 'cancelled'].includes(params.toStatus)) {
    const eventMap: Record<string, 'booking_approved' | 'booking_confirmed' | 'booking_cancelled'> = {
      approved: 'booking_approved',
      confirmed: 'booking_confirmed',
      cancelled: 'booking_cancelled',
    };
    try {
      await dispatchAdminNotification({
        eventType: eventMap[params.toStatus],
        title: `Booking ${params.toStatus.toUpperCase()} — ${b.booking_code}`,
        body: `Booking ${b.booking_code} for ${b.customer_name} changed from ${info.from_status} to ${info.to_status}.`,
        deepLink: `/admin/bookings?bookingId=${params.bookingId}`,
        bookingId: params.bookingId,
        vehicleId: b.vehicle_id,
      });
    } catch (err) {
      console.error('Status notification warning:', err);
    }
  }

  return info;
}

export async function rescheduleBookingDates(params: {
  bookingId: string;
  newVehicleId?: string;
  pickupDatetime: Date;
  returnDatetime: Date;
  actorId: string;
  reason?: string;
}) {
  const settings = await getAvailabilitySettings();
  return dbTransaction(async (tx) => {
    const curRes = await tx.query<{
      id: string;
      vehicle_id: string;
      status: BookingStatus;
      delivery_preference: 'pickup_hub' | 'dhaka_delivery' | 'airport_pickup' | 'chauffeur_included';
      drive_mode: 'with_driver' | 'self_drive';
      coupon_code: string | null;
      pickup_datetime: string;
      return_datetime: string;
    }>(`SELECT * FROM bookings WHERE id = $1 FOR UPDATE`, [params.bookingId]);

    const current = curRes.rows[0];
    if (!current) throw new Error('Booking not found.');

    const targetVehicleId = params.newVehicleId || current.vehicle_id;
    await tx.query('SELECT id FROM vehicles WHERE id = $1 FOR UPDATE', [targetVehicleId]);

    const avail = await checkVehicleAvailability(
      {
        vehicleId: targetVehicleId,
        pickupDatetime: params.pickupDatetime,
        returnDatetime: params.returnDatetime,
        excludeBookingId: params.bookingId,
      },
      tx
    );
    if (!avail.available) {
      throw new Error(`SHRABON_UNAVAILABLE:${avail.reason || 'New schedule conflicts with another booking or block.'}`);
    }

    const price = await calculateServerSidePrice(
      {
        vehicleId: targetVehicleId,
        pickupDatetime: params.pickupDatetime,
        returnDatetime: params.returnDatetime,
        deliveryPreference: current.delivery_preference,
        driveMode: current.drive_mode,
        couponCode: current.coupon_code,
      },
      tx
    );

    const effectiveEnd = new Date(
      params.returnDatetime.getTime() + settings.turnaroundBufferMinutes * 60 * 1000
    );

    await tx.query(
      `UPDATE bookings
       SET vehicle_id = $2,
           pickup_datetime = $3,
           return_datetime = $4,
           effective_return_datetime = $5,
           estimated_total_bdt = $6,
           final_total_bdt = $6 + late_fee_bdt,
           security_deposit_bdt = $7
       WHERE id = $1`,
      [
        params.bookingId,
        targetVehicleId,
        params.pickupDatetime.toISOString(),
        params.returnDatetime.toISOString(),
        effectiveEnd.toISOString(),
        price.rental_total_bdt,
        price.security_deposit_bdt,
      ]
    );

    await tx.query(
      `UPDATE booking_price_snapshots
       SET pricing_tier = $2, duration_hours = $3, duration_days = $4, extra_days = $5, extra_hours = $6,
           base_rate_bdt = $7, base_subtotal_bdt = $8, seasonal_adjustment_bdt = $9,
           delivery_charge_bdt = $10, discount_bdt = $11, rental_total_bdt = $12,
           security_deposit_bdt = $13, breakdown = $14::jsonb
       WHERE booking_id = $1`,
      [
        params.bookingId,
        price.pricing_tier,
        price.duration_hours,
        price.duration_days,
        price.extra_days,
        price.extra_hours,
        price.base_rate_bdt,
        price.base_subtotal_bdt,
        price.seasonal_adjustment_bdt,
        price.delivery_charge_bdt,
        price.discount_bdt,
        price.rental_total_bdt,
        price.security_deposit_bdt,
        JSON.stringify(price),
      ]
    );

    await tx.query(
      `INSERT INTO booking_status_history (booking_id, from_status, to_status, changed_by, actor_type, reason, metadata)
       VALUES ($1, $2, $2, $3, 'admin', $4, $5::jsonb)`,
      [
        params.bookingId,
        current.status,
        params.actorId,
        params.reason || 'Booking schedule updated by admin',
        JSON.stringify({
          old_pickup: current.pickup_datetime,
          old_return: current.return_datetime,
          new_pickup: params.pickupDatetime.toISOString(),
          new_return: params.returnDatetime.toISOString(),
        }),
      ]
    );

    await tx.query(
      `INSERT INTO audit_logs (actor_id, actor_type, action, entity_type, entity_id, after_state)
       VALUES ($1, 'admin', 'booking.rescheduled', 'bookings', $2, $3::jsonb)`,
      [
        params.actorId,
        params.bookingId,
        JSON.stringify({
          vehicle_id: targetVehicleId,
          pickup_datetime: params.pickupDatetime.toISOString(),
          return_datetime: params.returnDatetime.toISOString(),
          final_total_bdt: price.rental_total_bdt,
        }),
      ]
    );

    return { ok: true, price };
  });
}

export async function extendPendingHold(bookingId: string, addMinutes: number, actorId: string) {
  const settings = await getAvailabilitySettings();
  if (!settings.allowHoldExtension) {
    throw new Error('Hold extension is disabled in system settings.');
  }
  const curRes = await dbQuery<{ hold_expires_at: string | null; hold_extended_count: number; status: string }>(
    `SELECT hold_expires_at, hold_extended_count, status FROM bookings WHERE id = $1 LIMIT 1`,
    [bookingId]
  );
  const cur = curRes.rows[0];
  if (!cur || !['pending', 'under_review'].includes(cur.status) || cur.hold_extended_count >= settings.maxHoldExtensions) {
    throw new Error('Cannot extend hold: booking not pending or maximum extension count reached.');
  }
  const baseMs = Math.max(Date.now(), cur.hold_expires_at ? new Date(cur.hold_expires_at).getTime() : 0);
  const nextExpiry = new Date(baseMs + addMinutes * 60_000).toISOString();

  const res = await dbQuery<{ hold_expires_at: string; hold_extended_count: number }>(
    `UPDATE bookings
     SET hold_active = true,
         hold_expires_at = $2::timestamptz,
         hold_extended_count = hold_extended_count + 1
     WHERE id = $1 AND status IN ('pending', 'under_review') AND hold_extended_count < $3
     RETURNING hold_expires_at, hold_extended_count`,
    [bookingId, nextExpiry, settings.maxHoldExtensions]
  );
  if (!res.rows[0]) {
    throw new Error('Cannot extend hold: booking not pending or maximum extension count reached.');
  }
  await dbQuery(
    `INSERT INTO audit_logs (actor_id, actor_type, action, entity_type, entity_id, after_state)
     VALUES ($1, 'admin', 'booking.hold_extended', 'bookings', $2, $3::jsonb)`,
    [actorId, bookingId, JSON.stringify(res.rows[0])]
  );
  return res.rows[0];
}

export async function listBookingsForAdmin(filters?: {
  status?: string;
  vehicleId?: string;
  search?: string;
}) {
  await releaseExpiredPendingHolds();
  const conds: string[] = [];
  const vals: unknown[] = [];

  if (filters?.status && filters.status !== 'all') {
    vals.push(filters.status);
    conds.push(`b.status = $${vals.length}`);
  }
  if (filters?.vehicleId && filters.vehicleId !== 'all') {
    vals.push(filters.vehicleId);
    conds.push(`b.vehicle_id = $${vals.length}`);
  }
  if (filters?.search?.trim()) {
    vals.push(`%${filters.search.trim()}%`);
    const i = vals.length;
    conds.push(`(b.booking_code ILIKE $${i} OR b.customer_name ILIKE $${i} OR b.customer_phone ILIKE $${i})`);
  }

  const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
  const res = await dbQuery(
    `SELECT b.*,
            v.name_en AS vehicle_name_en,
            v.name_bn AS vehicle_name_bn,
            v.registration_number AS vehicle_registration
     FROM bookings b
     JOIN vehicles v ON v.id = b.vehicle_id
     ${where}
     ORDER BY b.created_at DESC
     LIMIT 200`,
    vals
  );
  return res.rows;
}
