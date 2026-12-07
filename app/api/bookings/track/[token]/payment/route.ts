import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { apiError } from '@/lib/http/api';
import { checkRateLimit } from '@/lib/security/tokens';
import { submitGuestMfsPayment } from '@/modules/payments/service';

const submitMfsSchema = z.object({
  method: z.enum(['bkash', 'nagad', 'rocket']),
  paymentCategory: z.enum(['rental', 'security_deposit']).default('rental'),
  amountBdt: z.coerce.number().positive(),
  senderPhone: z.string().min(8).max(30),
  transactionId: z.string().min(4).max(64),
  notes: z.string().max(300).optional(),
  companyWebsite: z.string().max(200).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
    const rl = checkRateLimit(`guest-mfs:${ip}`, 12, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Too many payment attempts. Please wait a minute.' }, { status: 429 });
    }

    const { token } = await context.params;
    const body = await req.json();
    const parsed = submitMfsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid MFS payment details.' },
        { status: 400 }
      );
    }
    if (parsed.data.companyWebsite && parsed.data.companyWebsite.trim().length > 0) {
      return NextResponse.json({ error: 'Invalid submission.' }, { status: 400 });
    }

    const res = await submitGuestMfsPayment({
      trackingToken: token,
      method: parsed.data.method,
      paymentCategory: parsed.data.paymentCategory,
      amountBdt: parsed.data.amountBdt,
      senderPhone: parsed.data.senderPhone,
      transactionId: parsed.data.transactionId,
      notes: parsed.data.notes,
    });

    return NextResponse.json(res, { status: 201 });
  } catch (err) {
    return apiError(err, 400);
  }
}
