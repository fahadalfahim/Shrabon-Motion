import crypto from 'node:crypto';
import { dbQuery, dbTransaction } from '@/lib/db/postgres';
import { generateReceiptNumber } from '@/lib/security/tokens';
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

export function verifyWebhookSignature(provider: 'bkash' | 'nagad', rawBody: string, signature: string | null): boolean {
  const secret =
    provider === 'bkash' ? process.env.BKASH_WEBHOOK_SECRET : process.env.NAGAD_WEBHOOK_SECRET;
  if (!secret || !signature) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
