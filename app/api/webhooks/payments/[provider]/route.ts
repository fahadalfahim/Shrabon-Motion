import { NextRequest, NextResponse } from 'next/server';
import { dbQuery } from '@/lib/db/postgres';
import { apiError } from '@/lib/http/api';
import { recordBookingPayment, verifyWebhookSignature } from '@/modules/payments/service';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ provider: string }> }
) {
  try {
    const { provider } = await context.params;
    if (provider !== 'bkash' && provider !== 'nagad' && provider !== 'rocket') {
      return NextResponse.json({ error: 'Unsupported webhook provider.' }, { status: 400 });
    }

    const rawBody = await req.text();
    const signature = req.headers.get('x-shrabon-signature') || req.headers.get('x-webhook-signature');

    if (!verifyWebhookSignature(provider, rawBody, signature)) {
      await dbQuery(
        `INSERT INTO audit_logs (actor_type, action, entity_type, after_state)
         VALUES ('webhook', 'webhook.signature_rejected', 'payment_transactions', $1::jsonb)`,
        [JSON.stringify({ provider })]
      );
      return NextResponse.json({ error: 'Webhook signature verification failed.' }, { status: 401 });
    }

    const payload = JSON.parse(rawBody) as {
      bookingId: string;
      transactionId: string;
      amountBdt: number;
      category?: 'rental' | 'security_deposit';
    };

    const sysRes = await dbQuery<{ id: string }>(
      "SELECT id FROM profiles WHERE is_active = true ORDER BY created_at ASC LIMIT 1"
    );
    const actorId = sysRes.rows[0]?.id;
    if (!actorId) {
      return NextResponse.json({ error: 'No active admin profile found for ledger attribution.' }, { status: 500 });
    }

    const res = await recordBookingPayment({
      bookingId: payload.bookingId,
      paymentCategory: payload.category || 'rental',
      method: provider,
      amountBdt: Number(payload.amountBdt),
      referenceNumber: payload.transactionId,
      notes: `Verified ${provider.toUpperCase()} webhook`,
      actorId,
      idempotencyKey: `${provider}:${payload.transactionId}`,
    });

    return NextResponse.json({ verified: true, ...res });
  } catch (err) {
    return apiError(err, 400);
  }
}
