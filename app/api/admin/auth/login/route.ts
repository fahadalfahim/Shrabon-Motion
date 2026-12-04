import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  ADMIN_SESSION_COOKIE,
  authenticateStaffCredentials,
} from '@/lib/auth/admin-session';
import { dbQuery } from '@/lib/db/postgres';
import { apiError } from '@/lib/http/api';
import { checkRateLimit } from '@/lib/security/tokens';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
    const rl = checkRateLimit(`admin-login:${ip}`, 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Too many login attempts. Please wait a minute.' }, { status: 429 });
    }

    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Valid email and password are required.' }, { status: 400 });
    }

    const authResult = await authenticateStaffCredentials(parsed.data.email, parsed.data.password);
    if (!authResult) {
      return NextResponse.json({ error: 'Invalid credentials or inactive staff account.' }, { status: 401 });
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
