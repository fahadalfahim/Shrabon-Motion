import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminSession } from '@/lib/auth/admin-session';
import { dbQuery } from '@/lib/db/postgres';
import { apiError } from '@/lib/http/api';
import { entityIdSchema } from '@/lib/validation/ids';
import { hashPassword } from '@/lib/security/tokens';

const staffSchema = z.object({
  email: z.string().email(),
  fullName: z.string().min(2).max(120),
  phone: z.string().max(30).optional(),
  roleId: entityIdSchema,
  password: z.string().min(10).max(1024),
});

export async function GET() {
  try {
    await requireAdminSession('staff.manage');
    const [staff, roles] = await Promise.all([
      dbQuery(
        `SELECT p.id, p.email, p.full_name, p.phone, p.is_active, p.last_login_at, p.created_at,
                sr.id AS role_id, sr.slug AS role_slug, sr.name AS role_name
         FROM profiles p
         JOIN staff_roles sr ON sr.id = p.role_id
         ORDER BY p.created_at ASC`
      ),
      dbQuery(`SELECT id, slug, name, description FROM staff_roles ORDER BY name ASC`),
    ]);
    return NextResponse.json({ staff: staff.rows, roles: roles.rows });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAdminSession('staff.manage');
    const body = await req.json();
    const parsed = staffSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid staff input' }, { status: 400 });
    }

    const hash = hashPassword(parsed.data.password);
    const res = await dbQuery<{ id: string }>(
      `INSERT INTO profiles (email, full_name, phone, role_id, password_hash, is_active)
       VALUES ($1, $2, $3, $4, $5, true)
       RETURNING id`,
      [
        parsed.data.email.trim().toLowerCase(),
        parsed.data.fullName.trim(),
        parsed.data.phone?.trim() || null,
        parsed.data.roleId,
        hash,
      ]
    );
    await dbQuery(`INSERT INTO notification_preferences (profile_id) VALUES ($1) ON CONFLICT DO NOTHING`, [
      res.rows[0].id,
    ]);
    await dbQuery(
      `INSERT INTO audit_logs (actor_id, actor_type, action, entity_type, entity_id, after_state)
       VALUES ($1, 'admin', 'staff.created', 'profiles', $2, $3::jsonb)`,
      [session.id, res.rows[0].id, JSON.stringify({ email: parsed.data.email, roleId: parsed.data.roleId })]
    );
    return NextResponse.json({ id: res.rows[0].id }, { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAdminSession('staff.manage');
    const parsed = z.object({
      id: entityIdSchema, is_active: z.boolean().optional(), role_id: entityIdSchema.optional(),
    }).strict().safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: 'Staff ID required.' }, { status: 400 });
    }
    const body = parsed.data;
    if (body.id === session.id && body.is_active === false) {
      return NextResponse.json({ error: 'You cannot deactivate your own active admin account.' }, { status: 400 });
    }
    await dbQuery(
      `UPDATE profiles
       SET is_active = COALESCE($2, is_active),
           role_id = COALESCE($3, role_id)
       WHERE id = $1`,
      [body.id, body.is_active ?? null, body.role_id ?? null]
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiError(err);
  }
}
