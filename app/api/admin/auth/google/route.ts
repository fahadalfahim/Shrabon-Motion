import { isIP } from 'node:net';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  ADMIN_SESSION_COOKIE,
  authenticateVerifiedAdminEmail,
} from '@/lib/auth/admin-session';
import { verifyGoogleOrFirebaseIdToken } from '@/lib/auth/google-token';
import { getCloudflareD1Binding } from '@/lib/db/d1-compat';
import { dbQuery } from '@/lib/db/postgres';
import { apiError } from '@/lib/http/api';
import { readLimitedBody } from '@/lib/http/body';
import { reserveLoginAttempt } from '@/lib/security/login-limit';
import { checkRateLimit } from '@/lib/security/tokens';

const googleLoginSchema = z.object({
  idToken: z.string().min(40).max(8192),
});

export async function POST(req: NextRequest) {
  try {
    const edgeIp = (await getCloudflareD1Binding()) ? req.headers.get('cf-connecting-ip') : null;
    const ip = edgeIp && isIP(edgeIp) ? edgeIp : null;
    const burst = checkRateLimit(
      ip ? `admin-google-login:${ip}` : 'admin-google-login:origin',
      ip ? 30 : 240,
      60_000
    );
    if (!burst.allowed) {
      return NextResponse.json(
        { error: 'Please wait before trying again.' },
        { status: 429, headers: { 'Retry-After': '60' } }
      );
    }

    const bytes = await readLimitedBody(req, 16384);
    const body: unknown = JSON.parse(new TextDecoder().decode(bytes));
    const parsed = googleLoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Valid Google ID token is required.' }, { status: 400 });
    }

    let verified;
    try {
      verified = await verifyGoogleOrFirebaseIdToken(parsed.data.idToken);
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : 'Google token verification failed.' },
        { status: 401 }
      );
    }

    const attempt = await reserveLoginAttempt(verified.email);
    if (!attempt.allowed) {
      return NextResponse.json(
        { error: 'Too many sign-in attempts. Please wait a minute.' },
        { status: 429, headers: { 'Retry-After': String(attempt.retryAfter) } }
      );
    }

    const authResult = await authenticateVerifiedAdminEmail(verified.email);
    if (!authResult) {
      return NextResponse.json(
        {
          error: `Gmail (${verified.email}) is not authorized as an active Ventures Travel Admin.`,
        },
        { status: 403 }
      );
    }

    await dbQuery(
      `INSERT INTO audit_logs (actor_id, actor_email, actor_type, action, entity_type, entity_id, ip_address)
       VALUES ($1::uuid, $2, 'admin', 'auth.login_google', 'profiles', $3, $4)`,
      [authResult.session.id, authResult.session.email, authResult.session.id, ip]
    );

    const res = NextResponse.json({ user: authResult.session });
    res.cookies.set(ADMIN_SESSION_COOKIE, authResult.cookieToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 12,
    });
    return res;
  } catch (err) {
    return apiError(err, 500);
  }
}
