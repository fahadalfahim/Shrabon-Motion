import crypto from 'node:crypto';
import { getRuntimeEnvVar } from '@/lib/config/runtime-env';
import { dbQuery, dbTransaction } from '@/lib/db/postgres';
import { generateReceiptNumber, hashTrackingToken } from '@/lib/security/tokens';
import { dispatchAdminNotification } from '@/modules/notifications/dispatcher';
import type { PaymentCategory, PaymentMethod } from '@/types';

export async function recordBookingPayment(input: {
  bookingId: string;
  paymentCategory: PaymentCategory;
  method: PaymentMethod;
  amountBdt: number;
  referenceNumber?: string;
  notes?: string;
  actorId: string;
  idempotencyKey?: string;
}) {
  if (!Number.isFinite(input.amountBdt) || input.amountBdt <= 0) {
    throw new Error('Payment amount must be greater than 0 BDT.');
  }
  const receiptNumber = generateReceiptNumber();

  const res = await dbQuery<{ result: { payment_id: string; deduplicated: boolean } }>(
    `SELECT record_payment_atomic($1::uuid, $2::text, $3::text, $4::numeric, $5::text, $6::text, $7::text, $8::uuid, $9::text) AS result`,
    [
      input.bookingId,
      input.paymentCategory,
      input.method,
      input.amountBdt,
      receiptNumber,
      input.referenceNumber || '',
      input.notes || '',
      input.actorId,
      input.idempotencyKey || null,
    ]
  );

  const out = res.rows[0].result;

  if (!out.deduplicated) {
    const bRes = await dbQuery<{ booking_code: string; vehicle_id: string }>(
      `SELECT booking_code, vehicle_id FROM bookings WHERE id = $1`,
      [input.bookingId]
    );
    const b = bRes.rows[0];
    if (b) {
      try {
        await dispatchAdminNotification({
          eventType: 'payment_received',
          title: `Payment Recorded — ${b.booking_code}`,
          body: `৳${input.amountBdt.toLocaleString()} (${input.paymentCategory.replace('_', ' ')}) via ${input.method.toUpperCase()}`,
          deepLink: `/admin/payments?bookingId=${input.bookingId}`,
          bookingId: input.bookingId,
          vehicleId: b.vehicle_id,
        });
      } catch (err) {
        console.error('Payment notification warning:', err);
      }
    }
  }

  return out;
}

export async function processRefund(input: {
  paymentId: string;
  amountBdt: number;
  refundType: 'security_deposit_return' | 'booking_cancellation' | 'overpayment' | 'adjustment';
  method: PaymentMethod;
  referenceNumber?: string;
  reason: string;
  actorId: string;
}) {
  return dbTransaction(async (tx) => {
    const pRes = await tx.query<{
      id: string;
      booking_id: string;
      payment_category: PaymentCategory;
      amount_bdt: number;
    }>(`SELECT id, booking_id, payment_category, amount_bdt FROM payments WHERE id = $1 FOR UPDATE`, [
      input.paymentId,
    ]);
    const payment = pRes.rows[0];
    if (!payment) throw new Error('Payment not found.');

    const existingRefunds = await tx.query<{ total_refunded: string }>(
      `SELECT COALESCE(SUM(amount_bdt), 0)::text AS total_refunded FROM refunds WHERE payment_id = $1`,
      [input.paymentId]
    );
    const alreadyRefunded = Number(existingRefunds.rows[0]?.total_refunded || 0);
    if (alreadyRefunded + input.amountBdt > Number(payment.amount_bdt)) {
      throw new Error('Refund amount exceeds original payment total.');
    }

    const refRes = await tx.query<{ id: string }>(
      `INSERT INTO refunds (payment_id, booking_id, amount_bdt, refund_type, method, reference_number, reason, status, processed_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'completed', $8)
       RETURNING id`,
      [
        input.paymentId,
        payment.booking_id,
        input.amountBdt,
        input.refundType,
        input.method,
        input.referenceNumber || null,
        input.reason,
        input.actorId,
      ]
    );

    const newStatus =
      alreadyRefunded + input.amountBdt >= Number(payment.amount_bdt) ? 'refunded' : 'partially_refunded';
    await tx.query(`UPDATE payments SET status = $2 WHERE id = $1`, [input.paymentId, newStatus]);

    if (payment.payment_category === 'security_deposit') {
      await tx.query(
        `UPDATE bookings SET paid_deposit_bdt = GREATEST(0, paid_deposit_bdt - $2) WHERE id = $1`,
        [payment.booking_id, input.amountBdt]
      );
    } else {
      await tx.query(
        `UPDATE bookings SET paid_rental_bdt = GREATEST(0, paid_rental_bdt - $2) WHERE id = $1`,
        [payment.booking_id, input.amountBdt]
      );
    }

    await tx.query(
      `INSERT INTO audit_logs (actor_id, actor_type, action, entity_type, entity_id, after_state)
       VALUES ($1, 'admin', 'payment.refunded', 'refunds', $2, $3::jsonb)`,
      [
        input.actorId,
        refRes.rows[0].id,
        JSON.stringify({ payment_id: input.paymentId, amount_bdt: input.amountBdt, reason: input.reason }),
      ]
    );

    return { refundId: refRes.rows[0].id };
  });
}

export async function listPaymentLedger() {
  const [payments, refunds] = await Promise.all([
    dbQuery(
      `SELECT p.*, b.booking_code, c.full_name AS customer_name, c.phone AS customer_phone
       FROM payments p
       JOIN bookings b ON b.id = p.booking_id
       JOIN customers c ON c.id = p.customer_id
       ORDER BY p.paid_at DESC
       LIMIT 200`
    ),
    dbQuery(
      `SELECT r.*, b.booking_code, p.receipt_number
       FROM refunds r
       JOIN bookings b ON b.id = r.booking_id
       JOIN payments p ON p.id = r.payment_id
       ORDER BY r.processed_at DESC
       LIMIT 100`
    ),
  ]);
  return { payments: payments.rows, refunds: refunds.rows };
}

export async function submitGuestMfsPayment(input: {
  trackingToken?: string;
  bookingId?: string;
  method: 'bkash' | 'nagad' | 'rocket';
  paymentCategory: 'rental' | 'security_deposit';
  amountBdt: number;
  senderPhone: string;
  transactionId: string;
  notes?: string;
}) {
  if (!Number.isFinite(input.amountBdt) || input.amountBdt <= 0) {
    throw new Error('Payment amount must be greater than 0 BDT.');
  }
  const cleanTx = input.transactionId.trim().toUpperCase();
  if (cleanTx.length < 4 || cleanTx.length > 64) {
    throw new Error('Please enter a valid MFS Transaction ID (TrxID).');
  }
  const cleanSender = input.senderPhone.trim();
  if (cleanSender.length < 8) {
    throw new Error('Please enter a valid sender mobile number.');
  }

  const bookingQuery = input.trackingToken
    ? `SELECT id, booking_code, customer_id, vehicle_id FROM bookings WHERE tracking_token_hash = $1 LIMIT 1`
    : `SELECT id, booking_code, customer_id, vehicle_id FROM bookings WHERE id = $1 LIMIT 1`;
  const bookingParam = input.trackingToken
    ? hashTrackingToken(input.trackingToken)
    : input.bookingId || '';

  const result = await dbTransaction(async (tx) => {
    const bRes = await tx.query<{
      id: string;
      booking_code: string;
      customer_id: string;
      vehicle_id: string;
    }>(bookingQuery, [bookingParam]);
    const booking = bRes.rows[0];
    if (!booking) {
      throw new Error('Booking not found for this payment reference.');
    }

    const dupCheck = await tx.query<{ id: string }>(
      `SELECT id FROM payment_transactions WHERE external_tx_id = $1 LIMIT 1`,
      [cleanTx]
    );
    if (dupCheck.rows[0]) {
      throw new Error('This Transaction ID (TrxID) has already been submitted.');
    }

    const receiptNumber = generateReceiptNumber();
    const noteText = `Sender: ${cleanSender}${input.notes?.trim() ? ` | ${input.notes.trim()}` : ''}`;

    const payInsert = await tx.query<{ id: string }>(
      `INSERT INTO payments (
        booking_id, customer_id, payment_category, method, amount_bdt, status,
        receipt_number, reference_number, notes
      ) VALUES ($1, $2, $3, $4, $5, 'pending', $6, $7, $8)
      RETURNING id`,
      [
        booking.id,
        booking.customer_id,
        input.paymentCategory,
        input.method,
        input.amountBdt,
        receiptNumber,
        cleanTx,
        noteText,
      ]
    );
    const paymentId = payInsert.rows[0].id;

    await tx.query(
      `INSERT INTO payment_transactions (
        payment_id, booking_id, provider, external_tx_id, idempotency_key,
        amount_bdt, currency, status, webhook_verified, raw_payload
      ) VALUES ($1, $2, $3, $4, $5, $6, 'BDT', 'pending', false, $7::jsonb)`,
      [
        paymentId,
        booking.id,
        input.method,
        cleanTx,
        `guest-mfs:${input.method}:${cleanTx}`,
        input.amountBdt,
        JSON.stringify({ senderPhone: cleanSender, transactionId: cleanTx, method: input.method }),
      ]
    );

    await tx.query(
      `INSERT INTO audit_logs (actor_type, action, entity_type, entity_id, after_state)
       VALUES ('guest', 'payment.mfs_submitted', 'payments', $1, $2::jsonb)`,
      [
        paymentId,
        JSON.stringify({
          booking_id: booking.id,
          booking_code: booking.booking_code,
          method: input.method,
          transaction_id: cleanTx,
          amount_bdt: input.amountBdt,
        }),
      ]
    );

    return {
      paymentId,
      receiptNumber,
      bookingId: booking.id,
      bookingCode: booking.booking_code,
      vehicleId: booking.vehicle_id,
    };
  });

  try {
    await dispatchAdminNotification({
      eventType: 'payment_due',
      title: `${input.method.toUpperCase()} Payment Submitted — ${result.bookingCode}`,
      body: `৳${input.amountBdt.toLocaleString()} • TrxID: ${cleanTx} • Sender: ${cleanSender}. Verify in Admin Payments.`,
      deepLink: `/admin/payments?bookingId=${result.bookingId}`,
      bookingId: result.bookingId,
      vehicleId: result.vehicleId,
    });
  } catch (err) {
    console.error('Guest MFS notification warning:', err);
  }

  return result;
}

export async function verifyPendingPayment(input: {
  paymentId: string;
  approve: boolean;
  actorId: string;
}) {
  return dbTransaction(async (tx) => {
    const pRes = await tx.query<{
      id: string;
      booking_id: string;
      payment_category: PaymentCategory;
      amount_bdt: number;
      status: string;
      method: string;
      reference_number: string | null;
    }>(
      `SELECT id, booking_id, payment_category, amount_bdt, status, method, reference_number
       FROM payments WHERE id = $1 FOR UPDATE`,
      [input.paymentId]
    );
    const payment = pRes.rows[0];
    if (!payment) throw new Error('Payment record not found.');
    if (payment.status !== 'pending') {
      throw new Error(`Payment is already ${payment.status}.`);
    }

    const nextStatus = input.approve ? 'completed' : 'failed';
    await tx.query(
      `UPDATE payments SET status = $2, recorded_by = $3, updated_at = now() WHERE id = $1`,
      [input.paymentId, nextStatus, input.actorId]
    );
    await tx.query(
      `UPDATE payment_transactions SET status = $2, webhook_verified = $3 WHERE payment_id = $1`,
      [input.paymentId, nextStatus, input.approve]
    );

    if (input.approve) {
      const amt = Number(payment.amount_bdt);
      if (payment.payment_category === 'security_deposit') {
        await tx.query(`UPDATE bookings SET paid_deposit_bdt = paid_deposit_bdt + $2 WHERE id = $1`, [
          payment.booking_id,
          amt,
        ]);
      } else {
        await tx.query(`UPDATE bookings SET paid_rental_bdt = paid_rental_bdt + $2 WHERE id = $1`, [
          payment.booking_id,
          amt,
        ]);
      }
    }

    await tx.query(
      `INSERT INTO audit_logs (actor_id, actor_type, action, entity_type, entity_id, after_state)
       VALUES ($1, 'admin', $2, 'payments', $3, $4::jsonb)`,
      [
        input.actorId,
        input.approve ? 'payment.mfs_verified' : 'payment.mfs_rejected',
        input.paymentId,
        JSON.stringify({
          booking_id: payment.booking_id,
          method: payment.method,
          reference_number: payment.reference_number,
          amount_bdt: payment.amount_bdt,
          status: nextStatus,
        }),
      ]
    );

    return { paymentId: input.paymentId, status: nextStatus };
  });
}

export function verifyWebhookSignature(
  provider: 'bkash' | 'nagad' | 'rocket',
  rawBody: string,
  signature: string | null
): boolean {
  const secret =
    provider === 'bkash'
      ? getRuntimeEnvVar('BKASH_WEBHOOK_SECRET')
      : provider === 'nagad'
        ? getRuntimeEnvVar('NAGAD_WEBHOOK_SECRET')
        : getRuntimeEnvVar('ROCKET_WEBHOOK_SECRET');
  if (!secret || !signature) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
