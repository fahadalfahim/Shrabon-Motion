import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminSession } from '@/lib/auth/admin-session';
import { apiError } from '@/lib/http/api';
import { entityIdSchema } from '@/lib/validation/ids';
import {
  listPaymentLedger,
  processRefund,
  recordBookingPayment,
  verifyPendingPayment,
} from '@/modules/payments/service';

const paymentActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('record'),
    bookingId: entityIdSchema,
    paymentCategory: z.enum(['rental', 'security_deposit', 'late_fee', 'damage_charge']),
    method: z.enum(['cash', 'bkash', 'nagad', 'rocket', 'bank_transfer', 'sslcommerz', 'card']),
    amountBdt: z.coerce.number().positive(),
    referenceNumber: z.string().max(120).optional(),
    notes: z.string().max(500).optional(),
    idempotencyKey: z.string().max(120).optional(),
  }),
  z.object({
    action: z.literal('verify'),
    paymentId: entityIdSchema,
    approve: z.boolean(),
  }),
  z.object({
    action: z.literal('refund'),
    paymentId: entityIdSchema,
    amountBdt: z.coerce.number().positive(),
    refundType: z.enum(['security_deposit_return', 'booking_cancellation', 'overpayment', 'adjustment']),
    method: z.enum(['cash', 'bkash', 'nagad', 'rocket', 'bank_transfer', 'sslcommerz', 'card']),
    referenceNumber: z.string().max(120).optional(),
    reason: z.string().min(2).max(400),
  }),
]);

export async function GET() {
  try {
    await requireAdminSession('payments.read');
    const data = await listPaymentLedger();
    return NextResponse.json(data);
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAdminSession('payments.write');
    const body = await req.json();
    const parsed = paymentActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid payment payload' }, { status: 400 });
    }

    if (parsed.data.action === 'record') {
      const result = await recordBookingPayment({
        bookingId: parsed.data.bookingId,
        paymentCategory: parsed.data.paymentCategory,
        method: parsed.data.method,
        amountBdt: parsed.data.amountBdt,
        referenceNumber: parsed.data.referenceNumber,
        notes: parsed.data.notes,
        actorId: session.id,
        idempotencyKey: parsed.data.idempotencyKey,
      });
      return NextResponse.json(result, { status: 201 });
    }

    if (parsed.data.action === 'verify') {
      const result = await verifyPendingPayment({
        paymentId: parsed.data.paymentId,
        approve: parsed.data.approve,
        actorId: session.id,
      });
      return NextResponse.json(result);
    }

    const result = await processRefund({
      paymentId: parsed.data.paymentId,
      amountBdt: parsed.data.amountBdt,
      refundType: parsed.data.refundType,
      method: parsed.data.method,
      referenceNumber: parsed.data.referenceNumber,
      reason: parsed.data.reason,
      actorId: session.id,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}
