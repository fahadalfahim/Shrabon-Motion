import fs from 'node:fs';
import path from 'node:path';
import { dbQuery } from '@/lib/db/postgres';
import { hashPassword } from '@/lib/security/tokens';

export async function setupTestDatabase() {
  process.env.DATABASE_URL = 'pglite://:memory:';
  process.env.AUTH_SESSION_SECRET = 'test-session-secret-0123456789abcdef';
  process.env.TRACKING_TOKEN_PEPPER = 'test-pepper-0123456789abcdef';

  // Trigger PGlite boot + migrations + seed
  await dbQuery('SELECT 1');

  // Ensure an admin profile exists for actor attribution
  const roleRes = await dbQuery<{ id: string }>(
    "SELECT id FROM staff_roles WHERE slug = 'super_admin' LIMIT 1"
  );
  const roleId = roleRes.rows[0].id;
  const adminRes = await dbQuery<{ id: string }>(
    `INSERT INTO profiles (email, full_name, role_id, password_hash, is_active)
     VALUES ('admin@test.shrabon', 'Test Admin', $1, $2, true)
     ON CONFLICT (email) DO UPDATE SET is_active = true
     RETURNING id`,
    [roleId, hashPassword('StrongPass#2026')]
  );

  return { adminId: adminRes.rows[0].id };
}
