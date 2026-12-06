import { dbQuery, dbTransaction, type DbQueryable } from '@/lib/db/postgres';
import { hashPassword } from '@/lib/security/tokens';
import type { AdminUserSession } from '@/types';

export type SuperTransferMode = 'transfer_and_revoke' | 'delegate_co_admin';

export interface StaffMemberSummary {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  is_active: boolean;
  has_password: boolean;
  role_id: string;
  role_slug: string;
  role_name: string;
  last_login_at: string | null;
  created_at: string;
}

export interface StaffRoleSummary {
  id: string;
  slug: string;
  name: string;
  description: string | null;
}

async function ensureNotificationPreferences(db: DbQueryable, profileId: string): Promise<void> {
  await db.query(
    `INSERT INTO notification_preferences (profile_id) VALUES ($1) ON CONFLICT DO NOTHING`,
    [profileId]
  );
}

async function countOtherActiveSuperAdmins(db: DbQueryable, excludeProfileId: string): Promise<number> {
  const res = await db.query<{ cnt: number | string }>(
    `SELECT COUNT(*)::integer AS cnt
     FROM profiles p
     JOIN staff_roles sr ON sr.id = p.role_id
     WHERE sr.slug = 'super_admin'
       AND p.is_active = true
       AND p.id <> $1`,
    [excludeProfileId]
  );
  return Number(res.rows[0]?.cnt ?? 0);
}

export async function listStaffAndRoles(): Promise<{
  staff: StaffMemberSummary[];
  roles: StaffRoleSummary[];
}> {
  const [staffRes, rolesRes] = await Promise.all([
    dbQuery<{
      id: string;
      email: string;
      full_name: string;
      phone: string | null;
      is_active: boolean | number;
      password_present: boolean | number;
      role_id: string;
      role_slug: string;
      role_name: string;
      last_login_at: string | null;
      created_at: string;
    }>(
      `SELECT p.id, p.email, p.full_name, p.phone, p.is_active,
              (p.password_hash IS NOT NULL) AS password_present,
              p.last_login_at, p.created_at,
              sr.id AS role_id, sr.slug AS role_slug, sr.name AS role_name
       FROM profiles p
       JOIN staff_roles sr ON sr.id = p.role_id
       ORDER BY p.created_at ASC`
    ),
    dbQuery<StaffRoleSummary>(
      `SELECT id, slug, name, description FROM staff_roles ORDER BY name ASC`
    ),
  ]);

  return {
    staff: staffRes.rows.map((row) => ({
      id: row.id,
      email: row.email,
      full_name: row.full_name,
      phone: row.phone,
      is_active: Boolean(row.is_active),
      has_password: Boolean(row.password_present),
      role_id: row.role_id,
      role_slug: row.role_slug,
      role_name: row.role_name,
      last_login_at: row.last_login_at,
      created_at: row.created_at,
    })),
    roles: rolesRes.rows,
  };
}

export async function createStaffAccount(input: {
  actor: AdminUserSession;
  email: string;
  fullName: string;
  phone?: string;
  roleId: string;
  password?: string;
  ipAddress?: string | null;
}): Promise<{ id: string }> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const cleanName = input.fullName.trim();
  const cleanPassword = input.password?.trim() || '';

  if (cleanPassword && cleanPassword.length < 10) {
    throw new Error('SHRABON_BAD_REQUEST:Backup password must be at least 10 characters.');
  }

  return dbTransaction(async (tx) => {
    const roleRes = await tx.query<{ id: string; slug: string }>(
      `SELECT id, slug FROM staff_roles WHERE id = $1 LIMIT 1`,
      [input.roleId]
    );
    const targetRole = roleRes.rows[0];
    if (!targetRole) {
      throw new Error('SHRABON_NOT_FOUND:Selected staff role was not found.');
    }

    if (targetRole.slug === 'super_admin' && input.actor.role_slug !== 'super_admin') {
      throw new Error('FORBIDDEN');
    }

    const existing = await tx.query<{ id: string }>(
      `SELECT id FROM profiles WHERE lower(email) = $1 LIMIT 1`,
      [normalizedEmail]
    );
    if (existing.rows[0]) {
      throw new Error('SHRABON_CONFLICT:An account with this Gmail/email already exists.');
    }

    const passwordHash = cleanPassword ? hashPassword(cleanPassword) : null;
    const insertRes = await tx.query<{ id: string }>(
      `INSERT INTO profiles (email, full_name, phone, role_id, password_hash, is_active)
       VALUES ($1, $2, $3, $4, $5, true)
       RETURNING id`,
      [normalizedEmail, cleanName, input.phone?.trim() || null, targetRole.id, passwordHash]
    );
    const createdId = insertRes.rows[0].id;
    await ensureNotificationPreferences(tx, createdId);

    await tx.query(
      `INSERT INTO audit_logs (actor_id, actor_email, actor_type, action, entity_type, entity_id, ip_address, after_state)
       VALUES ($1::uuid, $2, 'admin', 'staff.created', 'profiles', $3, $4, $5::jsonb)`,
      [
        input.actor.id,
        input.actor.email,
        createdId,
        input.ipAddress ?? null,
        JSON.stringify({ email: normalizedEmail, roleSlug: targetRole.slug, gmailOnly: !passwordHash }),
      ]
    );

    return { id: createdId };
  });
}

export async function updateStaffAccount(input: {
  actor: AdminUserSession;
  targetId: string;
  isActive?: boolean;
  roleId?: string;
  ipAddress?: string | null;
}): Promise<{ ok: true }> {
  return dbTransaction(async (tx) => {
    const targetRes = await tx.query<{
      id: string;
      email: string;
      is_active: boolean | number;
      role_id: string;
      role_slug: string;
    }>(
      `SELECT p.id, p.email, p.is_active, p.role_id, sr.slug AS role_slug
       FROM profiles p
       JOIN staff_roles sr ON sr.id = p.role_id
       WHERE p.id = $1
       LIMIT 1`,
      [input.targetId]
    );
    const target = targetRes.rows[0];
    if (!target) {
      throw new Error('SHRABON_NOT_FOUND:Staff profile not found.');
    }

    if (target.id === input.actor.id && input.isActive === false) {
      throw new Error('SHRABON_BAD_REQUEST:You cannot deactivate your own active admin account.');
    }

    let nextRoleSlug = target.role_slug;
    if (input.roleId && input.roleId !== target.role_id) {
      const nextRoleRes = await tx.query<{ id: string; slug: string }>(
        `SELECT id, slug FROM staff_roles WHERE id = $1 LIMIT 1`,
        [input.roleId]
      );
      const nextRole = nextRoleRes.rows[0];
      if (!nextRole) {
        throw new Error('SHRABON_NOT_FOUND:Selected role does not exist.');
      }
      nextRoleSlug = nextRole.slug;
    }

    // Only an existing Super Admin can modify a Super Admin or promote anyone to Super Admin
    if (
      (target.role_slug === 'super_admin' || nextRoleSlug === 'super_admin') &&
      input.actor.role_slug !== 'super_admin'
    ) {
      throw new Error('FORBIDDEN');
    }

    const willLeaveSuperAdmin =
      target.role_slug === 'super_admin' &&
      Boolean(target.is_active) &&
      (input.isActive === false || nextRoleSlug !== 'super_admin');
    if (willLeaveSuperAdmin) {
      const remaining = await countOtherActiveSuperAdmins(tx, target.id);
      if (remaining < 1) {
        throw new Error('SHRABON_BAD_REQUEST:At least one active Super Admin Gmail must remain enabled.');
      }
    }

    await tx.query(
      `UPDATE profiles
       SET is_active = COALESCE($2, is_active),
           role_id = COALESCE($3, role_id),
           updated_at = now()
       WHERE id = $1`,
      [target.id, input.isActive ?? null, input.roleId ?? null]
    );

    await tx.query(
      `INSERT INTO audit_logs (actor_id, actor_email, actor_type, action, entity_type, entity_id, ip_address, before_state, after_state)
       VALUES ($1::uuid, $2, 'admin', 'staff.updated', 'profiles', $3, $4, $5::jsonb, $6::jsonb)`,
      [
        input.actor.id,
        input.actor.email,
        target.id,
        input.ipAddress ?? null,
        JSON.stringify({ is_active: Boolean(target.is_active), role_slug: target.role_slug }),
        JSON.stringify({ is_active: input.isActive ?? Boolean(target.is_active), role_slug: nextRoleSlug }),
      ]
    );

    return { ok: true };
  });
}

/**
 * Transfers or delegates full Super Admin panel control to another verified Gmail address.
 * - `transfer_and_revoke`: Promotes/creates the target Gmail as Super Admin (`password_hash = NULL` for new/promoted)
 *   and immediately revokes the transferring owner's active profile.
 * - `delegate_co_admin`: Grants the target Gmail full Super Admin access while keeping the owner active.
 */
export async function transferSuperAdminControl(input: {
  actor: AdminUserSession;
  targetEmail: string;
  confirmTargetEmail: string;
  targetFullName?: string;
  targetPhone?: string;
  mode: SuperTransferMode;
  ipAddress?: string | null;
}): Promise<{
  transferredTo: string;
  targetProfileId: string;
  mode: SuperTransferMode;
  revokedActor: boolean;
}> {
  if (input.actor.role_slug !== 'super_admin') {
    throw new Error('FORBIDDEN');
  }

  const normalizedTarget = input.targetEmail.trim().toLowerCase();
  const normalizedConfirm = input.confirmTargetEmail.trim().toLowerCase();

  if (!normalizedTarget || normalizedTarget !== normalizedConfirm) {
    throw new Error('SHRABON_BAD_REQUEST:Gmail confirmation does not match. Please enter the exact same Gmail twice.');
  }
  if (normalizedTarget === input.actor.email.trim().toLowerCase()) {
    throw new Error('SHRABON_BAD_REQUEST:Enter a different Gmail address from your currently signed-in account.');
  }

  const cleanName = input.targetFullName?.trim() || '';
  const cleanPhone = input.targetPhone?.trim() || null;

  return dbTransaction(async (tx) => {
    const roleRes = await tx.query<{ id: string }>(
      `SELECT id FROM staff_roles WHERE slug = 'super_admin' LIMIT 1`
    );
    const superRole = roleRes.rows[0];
    if (!superRole) {
      throw new Error('SHRABON_NOT_FOUND:Super Admin system role not configured.');
    }

    const existingRes = await tx.query<{
      id: string;
      full_name: string;
      phone: string | null;
      role_slug: string;
    }>(
      `SELECT p.id, p.full_name, p.phone, sr.slug AS role_slug
       FROM profiles p
       JOIN staff_roles sr ON sr.id = p.role_id
       WHERE lower(p.email) = $1
       LIMIT 1`,
      [normalizedTarget]
    );
    const existing = existingRes.rows[0];

    let targetProfileId: string;
    if (existing) {
      targetProfileId = existing.id;
      const nextName = cleanName || existing.full_name;
      const nextPhone = cleanPhone ?? existing.phone;
      const clearPreviousLowerRolePassword = existing.role_slug !== 'super_admin';

      if (clearPreviousLowerRolePassword) {
        await tx.query(
          `UPDATE profiles
           SET role_id = $2,
               is_active = true,
               full_name = $3,
               phone = $4,
               password_hash = NULL,
               updated_at = now()
           WHERE id = $1`,
          [targetProfileId, superRole.id, nextName, nextPhone]
        );
      } else {
        await tx.query(
          `UPDATE profiles
           SET role_id = $2,
               is_active = true,
               full_name = $3,
               phone = $4,
               updated_at = now()
           WHERE id = $1`,
          [targetProfileId, superRole.id, nextName, nextPhone]
        );
      }
    } else {
      const derivedName = cleanName || normalizedTarget.split('@')[0].replace(/[._-]+/g, ' ').trim() || 'Super Admin';
      const insertRes = await tx.query<{ id: string }>(
        `INSERT INTO profiles (email, full_name, phone, role_id, password_hash, is_active)
         VALUES ($1, $2, $3, $4, NULL, true)
         RETURNING id`,
        [normalizedTarget, derivedName, cleanPhone, superRole.id]
      );
      targetProfileId = insertRes.rows[0].id;
    }

    await ensureNotificationPreferences(tx, targetProfileId);

    // Verify recipient is strictly active as super_admin BEFORE potentially revoking current actor
    const verifyTarget = await tx.query<{ id: string; is_active: boolean | number; role_slug: string }>(
      `SELECT p.id, p.is_active, sr.slug AS role_slug
       FROM profiles p
       JOIN staff_roles sr ON sr.id = p.role_id
       WHERE p.id = $1
       LIMIT 1`,
      [targetProfileId]
    );
    const verified = verifyTarget.rows[0];
    if (!verified || !Boolean(verified.is_active) || verified.role_slug !== 'super_admin') {
      throw new Error('Failed to activate target Super Admin profile.');
    }

    const revokedActor = input.mode === 'transfer_and_revoke';
    if (revokedActor) {
      await tx.query(
        `UPDATE profiles
         SET is_active = false,
             updated_at = now()
         WHERE id = $1`,
        [input.actor.id]
      );
    }

    await tx.query(
      `INSERT INTO audit_logs (actor_id, actor_email, actor_type, action, entity_type, entity_id, ip_address, before_state, after_state)
       VALUES ($1::uuid, $2, 'admin', $3, 'profiles', $4, $5, $6::jsonb, $7::jsonb)`,
      [
        input.actor.id,
        input.actor.email,
        revokedActor ? 'staff.super_admin_transferred' : 'staff.super_admin_delegated',
        targetProfileId,
        input.ipAddress ?? null,
        JSON.stringify({ fromEmail: input.actor.email, fromProfileId: input.actor.id }),
        JSON.stringify({ toEmail: normalizedTarget, toProfileId: targetProfileId, mode: input.mode, revokedPrevious: revokedActor }),
      ]
    );

    return {
      transferredTo: normalizedTarget,
      targetProfileId,
      mode: input.mode,
      revokedActor,
    };
  });
}
