import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  ADMIN_SESSION_COOKIE,
  authenticateStaffCredentials,
} from '@/lib/auth/admin-session';
import { dbQuery } from '@/lib/db/postgres';
import { apiError } from '@/lib/http/api';
import { reserveLoginAttempt } from '@/lib/security/login-limit';
import { getCloudflareD1Binding } from '@/lib/db/d1-compat';
import { isIP } from 'node:net';
import { readLimitedBody } from '@/lib/http/body';
import { checkRateLimit } from '@/lib/security/tokens';

const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(6).max(1024),
});

export async function POST(req: NextRequest) {
  try {
    const edgeIp = (await getCloudflareD1Binding()) ? req.headers.get('cf-connecting-ip') : null;
    const ip = edgeIp && isIP(edgeIp) ? edgeIp : null;
    const burst = checkRateLimit(ip ? `admin-login:${ip}` : 'admin-login:origin', ip ? 30 : 240, 60_000);
    if (!burst.allowed) {
      return NextResponse.json({ error: 'Please wait before trying again.' }, { status: 429, headers: { 'Retry-After': '60' } });
    }

    const bytes = await readLimitedBody(req, 8192);
    const body: unknown = JSON.parse(new TextDecoder().decode(bytes));
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Valid email and password are required.' }, { status: 400 });
    }

    const attempt = await reserveLoginAttempt(parsed.data.email);
    if (!attempt.allowed) {
      return NextResponse.json({ error: 'Please wait before trying again.' }, {
        status: 429, headers: { 'Retry-After': String(attempt.retryAfter) },
      });
    }
    const authResult = await authenticateStaffCredentials(parsed.data.email, parsed.data.password);
    if (!authResult) {
      return NextResponse.json({ error: 'Invalid credentials or inactive admin account.' }, { status: 401 });
    }

    await dbQuery(
      `INSERT INTO audit_logs (actor_id, actor_email, actor_type, action, entity_type, entity_id, ip_address)
       VALUES ($1::uuid, $2, 'admin', 'auth.login', 'profiles', $3, $4)`,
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
