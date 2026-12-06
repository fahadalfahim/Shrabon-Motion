import { hasPermission } from '@/lib/security/permissions';
import { cookies } from 'next/headers';
import { dbQuery } from '@/lib/db/postgres';
import { createSupabaseServerClient, isSupabaseConfigured } from '@/lib/supabase/server';
import {
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from '@/lib/security/tokens';
import type { AdminUserSession } from '@/types';

export const ADMIN_SESSION_COOKIE = 'shrabon_admin_session';

interface ProfileRow {
  id: string;
  email: string;
  full_name: string;
  password_hash: string | null;
  is_active: boolean;
  role_slug: string;
  role_name: string;
}

async function fetchProfileWithPermissionsById(
  userId: string,
  expected?: { email?: string; roleSlug?: string }
): Promise<AdminUserSession | null> {
  const res = await dbQuery<ProfileRow>(
    `SELECT p.id, p.email, p.full_name, p.is_active, sr.slug AS role_slug, sr.name AS role_name
     FROM profiles p
     JOIN staff_roles sr ON sr.id = p.role_id
     WHERE p.id = $1 AND p.is_active = true
     LIMIT 1`,
    [userId]
  );
  const profile = res.rows[0];
  if (!profile) return null;
  if (expected?.email && profile.email.toLowerCase() !== expected.email.toLowerCase()) {
    return null;
  }
  if (expected?.roleSlug && profile.role_slug !== expected.roleSlug) {
    return null;
  }

  const permRes = await dbQuery<{ permission: string }>(
    `SELECT rp.permission
     FROM role_permissions rp
     JOIN profiles p ON p.role_id = rp.role_id
     WHERE p.id = $1`,
    [userId]
  );

  return {
    id: profile.id,
    email: profile.email,
    full_name: profile.full_name,
    role_slug: profile.role_slug,
    role_name: profile.role_name,
    permissions: permRes.rows.map((r) => r.permission),
  };
}

export async function getAdminSession(): Promise<AdminUserSession | null> {
  try {
    // 1. Check Supabase Auth session if configured
    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      if (supabase) {
        const { data } = await supabase.auth.getUser();
        if (data?.user?.id) {
          const session = await fetchProfileWithPermissionsById(data.user.id, {
            email: data.user.email ?? undefined,
          });
          if (session) return session;
        }
      }
    }

    // 2. Check signed HTTP-only PostgreSQL/D1 staff session cookie (enforces active status, email & role match)
    const cookieStore = await cookies();
    const rawCookie = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
    if (!rawCookie) return null;
    const payload = verifySessionToken(rawCookie);
    if (!payload) return null;
    return await fetchProfileWithPermissionsById(payload.sub, {
      email: payload.email,
      roleSlug: payload.role,
    });
  } catch {
    return null;
  }
}

export async function requireAdminSession(requiredPermission?: string): Promise<AdminUserSession> {
  const session = await getAdminSession();
  if (!session) {
    throw new Error('UNAUTHORIZED');
  }
  if (requiredPermission && !hasPermission(session, requiredPermission)) {
    throw new Error('FORBIDDEN');
  }
  return session;
}

export async function authenticateStaffCredentials(
  email: string,
  password: string
): Promise<{ session: AdminUserSession; cookieToken: string } | null> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || !password) return null;

  // 1. If Supabase Auth is configured, try Supabase password sign-in first
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });
      if (!error && data.user) {
        const session = await fetchProfileWithPermissionsById(data.user.id);
        if (session) {
          await dbQuery('UPDATE profiles SET last_login_at = now() WHERE id = $1', [session.id]);
          const cookieToken = signSessionToken({
            sub: session.id,
            email: session.email,
            role: session.role_slug,
          });
          return { session, cookieToken };
        }
      }
    }
  }

  // 2. Direct PostgreSQL scrypt verification
  const res = await dbQuery<ProfileRow>(
    `SELECT p.id, p.email, p.full_name, p.password_hash, p.is_active, sr.slug AS role_slug, sr.name AS role_name
     FROM profiles p
     JOIN staff_roles sr ON sr.id = p.role_id
     WHERE lower(p.email) = $1 AND p.is_active = true
     LIMIT 1`,
    [normalizedEmail]
  );

  const row = res.rows[0];
  if (!row || !row.password_hash) return null;
  if (!verifyPassword(password, row.password_hash)) return null;

  await dbQuery('UPDATE profiles SET last_login_at = now() WHERE id = $1', [row.id]);
  const session = await fetchProfileWithPermissionsById(row.id);
  if (!session) return null;

  const cookieToken = signSessionToken({
    sub: session.id,
    email: session.email,
    role: session.role_slug,
  });

  return { session, cookieToken };
}

/**
 * Authenticates an admin session by verified email ONLY after cryptographic
 * verification (e.g., Google / Firebase RS256 ID token proof).
 */
export async function authenticateVerifiedAdminEmail(
  verifiedEmail: string
): Promise<{ session: AdminUserSession; cookieToken: string } | null> {
  const normalizedEmail = verifiedEmail.trim().toLowerCase();
  if (!normalizedEmail) return null;

  const res = await dbQuery<ProfileRow>(
    `SELECT p.id, p.email, p.full_name, p.is_active, sr.slug AS role_slug, sr.name AS role_name
     FROM profiles p
     JOIN staff_roles sr ON sr.id = p.role_id
     WHERE lower(p.email) = $1 AND p.is_active = true
     LIMIT 1`,
    [normalizedEmail]
  );

  const row = res.rows[0];
  if (!row) return null;

  await dbQuery('UPDATE profiles SET last_login_at = now() WHERE id = $1', [row.id]);
  const session = await fetchProfileWithPermissionsById(row.id);
  if (!session) return null;

  const cookieToken = signSessionToken({
    sub: session.id,
    email: session.email,
    role: session.role_slug,
  });

  return { session, cookieToken };
}
