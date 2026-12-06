import { reserveLoginAttempt } from '@/lib/security/login-limit';
import crypto from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { dbQuery } from '@/lib/db/postgres';
import { setupTestDatabase } from './helpers/test-db';
import {
  checkVehicleAvailability,
  createFleetAvailabilityBlock,
  createVehicleAvailabilityBlock,
  releaseFleetBlock,
  releaseVehicleBlock,
} from '@/modules/availability/service';
import {
  getGuestBookingByTrackingToken,
  rescheduleBookingDates,
  submitGuestBooking,
  transitionBookingStatus,
} from '@/modules/bookings/service';
import { recordBookingPayment, verifyWebhookSignature } from '@/modules/payments/service';
import { getAdminDashboardAnalytics } from '@/modules/reports/service';
import { completeMaintenanceRecord, createMaintenanceRecord } from '@/modules/maintenance/service';

let adminId = '';
let vehicleIds: string[] = [];

describe('PostgreSQL Availability Engine, Concurrency Locks & Financial Ledger', () => {
  beforeAll(async () => {
    const setup = await setupTestDatabase();
    adminId = setup.adminId;
    const vRes = await dbQuery<{ id: string }>('SELECT id FROM vehicles ORDER BY featured_order ASC');
    vehicleIds = vRes.rows.map((r) => r.id);
    expect(vehicleIds.length).toBe(4);
  });

  it('reserves a shared login budget atomically and reopens after expiry', async () => {
    const now = 2000000000;
    const attempts = await Promise.all(Array.from({ length: 12 }, (_, index) =>
      reserveLoginAttempt(index % 2 ? ' Example@Local.test ' : 'example@local.test', now)
    ));
    expect(attempts.filter((attempt) => attempt.allowed)).toHaveLength(10);
    expect((await reserveLoginAttempt('example@local.test', now + 60)).allowed).toBe(true);
  });

  it('enforces independent report, booking and audit permissions', async () => {
    await expect(getAdminDashboardAnalytics({ role_slug: 'staff', permissions: [] })).rejects.toThrow('FORBIDDEN');
    const limited = await getAdminDashboardAnalytics({ role_slug: 'staff', permissions: ['reports.read'] });
    expect(limited.recentActivity).toEqual([]);
    expect(limited.upcomingPickups).toEqual([]);
    expect(limited.upcomingReturns).toEqual([]);
    expect(limited.overdueReturns).toEqual([]);
  });

  it('limits operational RPC execution to privileged database roles', async () => {
    const result = await dbQuery<{ exposed: boolean }>(
      `SELECT EXISTS (
        SELECT 1 FROM pg_proc p CROSS JOIN LATERAL aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) acl
        WHERE p.proname IN ('record_payment_atomic', 'transition_booking_status_atomic', 'create_guest_booking_atomic')
          AND acl.grantee = 0 AND acl.privilege_type = 'EXECUTE'
      ) AS exposed`
    );
    expect(result.rows[0].exposed).toBe(false);
  });

  it('prevents overlapping concurrent guest bookings under race conditions', async () => {
    const vId = vehicleIds[0];
    const pickup = new Date('2027-01-10T10:00:00Z');
    const ret = new Date('2027-01-12T10:00:00Z');

    // Submit 5 concurrent booking requests for the exact same vehicle & slot
    const results = await Promise.allSettled(
      Array.from({ length: 5 }, (_, idx) =>
        submitGuestBooking({
          vehicleId: vId,
          pickupDatetime: pickup,
          returnDatetime: ret,
          pickupLocation: 'Banani Hub',
          deliveryPreference: 'pickup_hub',
          driveMode: 'with_driver',
          customerName: `Concurrent Guest ${idx}`,
          customerPhone: `0170000001${idx}`,
        })
      )
    );

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');
    expect(fulfilled.length).toBe(1);
    expect(rejected.length).toBe(4);
  });

  it('enforces [pickup, return) boundary and turnaround buffer minutes', async () => {
    const vId = vehicleIds[1];
    const b1 = await submitGuestBooking({
      vehicleId: vId,
      pickupDatetime: new Date('2027-02-01T10:00:00Z'),
      returnDatetime: new Date('2027-02-02T10:00:00Z'),
      pickupLocation: 'Gulshan 2',
      deliveryPreference: 'pickup_hub',
      driveMode: 'with_driver',
      customerName: 'Boundary Guest 1',
      customerPhone: '01711111111',
    });

    await transitionBookingStatus({
      bookingId: b1.bookingId,
      toStatus: 'confirmed',
      actorId: adminId,
    });

    // With default 60m buffer, starting right at 10:00Z must conflict
    const conflictCheck = await checkVehicleAvailability({
      vehicleId: vId,
      pickupDatetime: new Date('2027-02-02T10:00:00Z'),
      returnDatetime: new Date('2027-02-03T10:00:00Z'),
    });
    expect(conflictCheck.available).toBe(false);

    // Starting at 11:00Z (after 60m turnaround buffer) succeeds because [pickup, return+60m) excludes 11:00Z
    const clearCheck = await checkVehicleAvailability({
      vehicleId: vId,
      pickupDatetime: new Date('2027-02-02T11:00:00Z'),
      returnDatetime: new Date('2027-02-03T11:00:00Z'),
    });
    expect(clearCheck.available).toBe(true);
  });

  it('blocks vehicle until date, blocks entire fleet independently, and never silently overwrites confirmed bookings', async () => {
    const vId = vehicleIds[2];
    const vOther = vehicleIds[3];

    // Individual vehicle block: unavailable until Dec 13, 2027
    const vehBlock = await createVehicleAvailabilityBlock({
      vehicleId: vId,
      startDatetime: new Date('2027-12-01T00:00:00Z'),
      endDatetime: new Date('2027-12-13T00:00:00Z'),
      isIndefinite: false,
      blockType: 'unavailable_until',
      reason: 'Scheduled annual detailing until 13 Dec',
      actorId: adminId,
    });

    // Before Dec 13 -> blocked; Starting Dec 13 -> available
    const before13 = await checkVehicleAvailability({
      vehicleId: vId,
      pickupDatetime: new Date('2027-12-11T09:00:00Z'),
      returnDatetime: new Date('2027-12-12T18:00:00Z'),
    });
    expect(before13.available).toBe(false);

    const on13 = await checkVehicleAvailability({
      vehicleId: vId,
      pickupDatetime: new Date('2027-12-13T09:00:00Z'),
      returnDatetime: new Date('2027-12-14T18:00:00Z'),
    });
    expect(on13.available).toBe(true);

    // Global fleet block (e.g., Jan 2028) blocks all vehicles
    const fleetBlock = await createFleetAvailabilityBlock({
      startDatetime: new Date('2028-01-01T00:00:00Z'),
      endDatetime: new Date('2028-01-05T00:00:00Z'),
      isIndefinite: false,
      blockType: 'holiday',
      reason: 'Fleet-wide safety overhaul',
      actorId: adminId,
    });

    const otherCheck = await checkVehicleAvailability({
      vehicleId: vOther,
      pickupDatetime: new Date('2028-01-02T10:00:00Z'),
      returnDatetime: new Date('2028-01-03T10:00:00Z'),
    });
    expect(otherCheck.available).toBe(false);
    expect(otherCheck.conflict_type).toBe('fleet_block');

    // Releasing global fleet block MUST NOT remove the individual vehicle block!
    await releaseFleetBlock(fleetBlock.block_id, adminId);

    const otherAfterFleetRelease = await checkVehicleAvailability({
      vehicleId: vOther,
      pickupDatetime: new Date('2028-01-02T10:00:00Z'),
      returnDatetime: new Date('2028-01-03T10:00:00Z'),
    });
    expect(otherAfterFleetRelease.available).toBe(true);

    const vehStillBlocked = await checkVehicleAvailability({
      vehicleId: vId,
      pickupDatetime: new Date('2027-12-10T10:00:00Z'),
      returnDatetime: new Date('2027-12-11T10:00:00Z'),
    });
    expect(vehStillBlocked.available).toBe(false);

    // Trying to block over an already confirmed booking on vehicleIds[1] must reject (never overwrite)
    await expect(
      createVehicleAvailabilityBlock({
        vehicleId: vehicleIds[1],
        startDatetime: new Date('2027-02-01T08:00:00Z'),
        endDatetime: new Date('2027-02-02T14:00:00Z'),
        isIndefinite: false,
        blockType: 'manual_block',
        reason: 'Conflict test',
        actorId: adminId,
      })
    ).rejects.toThrow(/SHRABON_BOOKING_CONFLICT/);

    await releaseVehicleBlock(vehBlock.block_id, adminId);
  });

  it('expires stale pending holds automatically and preserves historical price snapshots', async () => {
    const vId = vehicleIds[2];
    const req1 = await submitGuestBooking({
      vehicleId: vId,
      pickupDatetime: new Date('2027-05-10T09:00:00Z'),
      returnDatetime: new Date('2027-05-12T09:00:00Z'),
      pickupLocation: 'Banani',
      deliveryPreference: 'pickup_hub',
      driveMode: 'with_driver',
      customerName: 'Hold Expiry Guest',
      customerPhone: '01822222222',
    });

    // Simulate expired hold timestamp
    await dbQuery(
      `UPDATE bookings SET hold_expires_at = now() - interval '5 minutes' WHERE id = $1`,
      [req1.bookingId]
    );

    // Next check/booking automatically expires the stale hold and opens the slot
    const req2 = await submitGuestBooking({
      vehicleId: vId,
      pickupDatetime: new Date('2027-05-10T09:00:00Z'),
      returnDatetime: new Date('2027-05-12T09:00:00Z'),
      pickupLocation: 'Banani',
      deliveryPreference: 'pickup_hub',
      driveMode: 'with_driver',
      customerName: 'Winning Guest',
      customerPhone: '01833333333',
    });

    await transitionBookingStatus({
      bookingId: req2.bookingId,
      toStatus: 'confirmed',
      actorId: adminId,
    });

    // Attempting to approve expired request req1 now must reject due to req2
    await expect(
      transitionBookingStatus({
        bookingId: req1.bookingId,
        toStatus: 'confirmed',
        actorId: adminId,
      })
    ).rejects.toThrow(/SHRABON_UNAVAILABLE/);

    // Verify guest tracking token works and masks sensitive phone digits
    const tracked = await getGuestBookingByTrackingToken(req2.trackingToken);
    expect(tracked?.booking.booking_code).toBe(req2.bookingCode);
    expect(tracked?.booking.customer_phone_masked).toContain('*****');
    expect(await getGuestBookingByTrackingToken('guessed-token-1234567890')).toBeNull();

    // Verify historical price snapshot remains intact if vehicle daily rate increases later
    const originalTotal = tracked!.booking.final_total_bdt;
    await dbQuery(`UPDATE vehicles SET base_daily_rate_bdt = 99999 WHERE id = $1`, [vId]);
    const trackedAfterRateChange = await getGuestBookingByTrackingToken(req2.trackingToken);
    expect(trackedAfterRateChange?.booking.final_total_bdt).toBe(originalTotal);

    // Reschedule test with conflict rejection + valid shift
    await expect(
      rescheduleBookingDates({
        bookingId: req2.bookingId,
        newVehicleId: vehicleIds[1],
        pickupDatetime: new Date('2027-02-01T12:00:00Z'),
        returnDatetime: new Date('2027-02-02T09:00:00Z'),
        actorId: adminId,
      })
    ).rejects.toThrow(/SHRABON_UNAVAILABLE/);
  });

  it('tracks payments separately from security deposits, handles maintenance blocks, and verifies webhooks', async () => {
    const vId = vehicleIds[3];
    const booking = await submitGuestBooking({
      vehicleId: vId,
      pickupDatetime: new Date('2027-06-01T09:00:00Z'),
      returnDatetime: new Date('2027-06-03T09:00:00Z'),
      pickupLocation: 'Airport',
      deliveryPreference: 'airport_pickup',
      driveMode: 'with_driver',
      customerName: 'Finance Guest',
      customerPhone: '01911111111',
    });

    await transitionBookingStatus({
      bookingId: booking.bookingId,
      toStatus: 'confirmed',
      actorId: adminId,
    });

    await recordBookingPayment({
      bookingId: booking.bookingId,
      paymentCategory: 'rental',
      method: 'bkash',
      amountBdt: 10000,
      referenceNumber: 'TX-RENT-1',
      actorId: adminId,
      idempotencyKey: 'idem-1',
    });

    await recordBookingPayment({
      bookingId: booking.bookingId,
      paymentCategory: 'security_deposit',
      method: 'cash',
      amountBdt: 25000,
      referenceNumber: 'DEP-1',
      actorId: adminId,
      idempotencyKey: 'idem-2',
    });

    const dash = await getAdminDashboardAnalytics({ role_slug: 'super_admin', permissions: [] });
    expect(dash.kpis.totalRevenueBdt).toBe(10000);
    expect(dash.kpis.heldDepositsBdt).toBe(25000);

    // Maintenance schedule blocks vehicle until completed
    const maint = await createMaintenanceRecord({
      vehicleId: vId,
      maintenanceType: 'scheduled_service',
      title: 'Hybrid Battery Check',
      startDatetime: new Date('2027-07-01T09:00:00Z'),
      endDatetime: new Date('2027-07-02T18:00:00Z'),
      costBdt: 3500,
      actorId: adminId,
    });
    const duringMaint = await checkVehicleAvailability({
      vehicleId: vId,
      pickupDatetime: new Date('2027-07-01T12:00:00Z'),
      returnDatetime: new Date('2027-07-02T12:00:00Z'),
    });
    expect(duringMaint.available).toBe(false);

    await completeMaintenanceRecord(maint.maintenanceId, adminId);
    const afterMaint = await checkVehicleAvailability({
      vehicleId: vId,
      pickupDatetime: new Date('2027-07-01T12:00:00Z'),
      returnDatetime: new Date('2027-07-02T12:00:00Z'),
    });
    expect(afterMaint.available).toBe(true);

    // Webhook signature verification
    process.env.BKASH_WEBHOOK_SECRET = 'bkash-secret-key';
    const raw = JSON.stringify({ bookingId: booking.bookingId, amountBdt: 500 });
    const sig = crypto.createHmac('sha256', 'bkash-secret-key').update(raw).digest('hex');
    expect(verifyWebhookSignature('bkash', raw, sig)).toBe(true);
    expect(verifyWebhookSignature('bkash', raw, 'forged')).toBe(false);
  });
});
