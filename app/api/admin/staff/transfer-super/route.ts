import { isIP } from 'node:net';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { ADMIN_SESSION_COOKIE, requireAdminSession } from '@/lib/auth/admin-session';
import { getCloudflareD1Binding } from '@/lib/db/d1-compat';
import { apiError } from '@/lib/http/api';
import { readLimitedBody } from '@/lib/http/body';
import { checkRateLimit } from '@/lib/security/tokens';
import { transferSuperAdminControl } from '@/modules/staff/service';

const transferSchema = z
  .object({
    targetEmail: z.string().trim().email('Enter a valid Gmail / Google email address.').max(254),
    confirmTargetEmail: z.string().trim().email('Re-enter the exact Gmail address to confirm.').max(254),
    targetFullName: z.string().trim().max(120).optional(),
    targetPhone: z.string().trim().max(30).optional(),
    mode: z.enum(['transfer_and_revoke', 'delegate_co_admin']),
    confirmed: z.literal(true),
  })
  .strict();

export async function POST(req: NextRequest) {
  try {
    const session = await requireAdminSession('staff.manage');
    if (session.role_slug !== 'super_admin') {
      return NextResponse.json(
        { error: 'Only an active Super Admin can transfer or delegate Super Admin control.' },
        { status: 403 }
      );
    }

    const burst = checkRateLimit(`super-transfer:${session.id}`, 10, 60_000);
    if (!burst.allowed) {
      return NextResponse.json(
        { error: 'Too many transfer attempts. Wait a minute before retrying.' },
        { status: 429, headers: { 'Retry-After': '60' } }
      );
    }

    const bytes = await readLimitedBody(req, 16 * 1024);
    const body: unknown = JSON.parse(new TextDecoder().decode(bytes));
    const parsed = transferSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Check all Super Admin transfer fields.' },
        { status: 400 }
      );
    }

    const edgeIp = (await getCloudflareD1Binding()) ? req.headers.get('cf-connecting-ip') : null;
    const ipAddress = edgeIp && isIP(edgeIp) ? edgeIp : null;

    const result = await transferSuperAdminControl({
      actor: session,
      targetEmail: parsed.data.targetEmail,
      confirmTargetEmail: parsed.data.confirmTargetEmail,
      targetFullName: parsed.data.targetFullName,
      targetPhone: parsed.data.targetPhone,
      mode: parsed.data.mode,
      ipAddress,
    });

    const res = NextResponse.json(result, {
      status: 200,
      headers: {
        'Cache-Control': 'private, no-store, no-cache, must-revalidate',
        'X-Robots-Tag': 'noindex, nofollow, noarchive',
      },
    });

    if (result.revokedActor) {
      res.cookies.set(ADMIN_SESSION_COOKIE, '', {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 0,
      });
    }

    return res;
  } catch (err) {
    return apiError(err);
  }
}
