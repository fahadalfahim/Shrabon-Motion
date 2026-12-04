import { loadLocalEnv } from './load-env';
loadLocalEnv();
import fs from 'node:fs';
import path from 'node:path';
import { dbQuery, defaultDb } from '../lib/db/postgres';
import { hashPassword } from '../lib/security/tokens';
import { createSupabaseAdminClient } from '../lib/supabase/server';

async function main() {
  const seedSql = fs.readFileSync(path.resolve(process.cwd(), 'supabase/seed.sql'), 'utf8');
  // Execute seed statements idempotently
  const statements = seedSql.trim();
  if (statements) {
    await defaultDb.exec(statements);
  }
  console.log('Fleet, roles, pricing rules, and CMS seed applied.');

  const adminEmail = process.env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_BOOTSTRAP_PASSWORD?.trim();
  const adminName = process.env.ADMIN_BOOTSTRAP_NAME?.trim() || 'Shrabon Super Admin';

  if (!adminEmail || !adminPassword) {
    console.log('Skipping admin bootstrap: ADMIN_BOOTSTRAP_EMAIL / ADMIN_BOOTSTRAP_PASSWORD not set.');
    return;
  }

  if (adminPassword.length < 10) {
    throw new Error('ADMIN_BOOTSTRAP_PASSWORD must be at least 10 characters.');
  }

  const roleRes = await dbQuery<{ id: string }>(
    "SELECT id FROM staff_roles WHERE slug = 'super_admin' LIMIT 1"
  );
  const roleId = roleRes.rows[0]?.id;
  if (!roleId) {
    throw new Error('super_admin role missing; ensure migrations ran first.');
  }

  let profileId: string | undefined;

  // If Supabase Admin SDK is configured, create or fetch the Auth user so auth.uid() matches profiles.id
  const supabaseAdmin = createSupabaseAdminClient();
  if (supabaseAdmin) {
    const existingList = await supabaseAdmin.auth.admin.listUsers();
    const existing = existingList.data?.users?.find((u) => u.email?.toLowerCase() === adminEmail);
    if (existing) {
      profileId = existing.id;
    } else {
      const created = await supabaseAdmin.auth.admin.createUser({
        email: adminEmail,
        password: adminPassword,
        email_confirm: true,
        user_metadata: { full_name: adminName },
      });
      if (created.error) throw created.error;
      profileId = created.data.user.id;
    }
  }

  const passwordHash = hashPassword(adminPassword);

  if (profileId) {
    await dbQuery(
      `INSERT INTO profiles (id, email, full_name, role_id, password_hash, is_active)
       VALUES ($1, $2, $3, $4, $5, true)
       ON CONFLICT (email) DO UPDATE
         SET full_name = EXCLUDED.full_name,
             role_id = EXCLUDED.role_id,
             password_hash = EXCLUDED.password_hash,
             is_active = true`,
      [profileId, adminEmail, adminName, roleId, passwordHash]
    );
  } else {
    await dbQuery(
      `INSERT INTO profiles (email, full_name, role_id, password_hash, is_active)
       VALUES ($1, $2, $3, $4, true)
       ON CONFLICT (email) DO UPDATE
         SET full_name = EXCLUDED.full_name,
             role_id = EXCLUDED.role_id,
             password_hash = EXCLUDED.password_hash,
             is_active = true`,
      [adminEmail, adminName, roleId, passwordHash]
    );
  }

  // Ensure notification preferences exist for the admin
  await dbQuery(
    `INSERT INTO notification_preferences (profile_id)
     SELECT id FROM profiles WHERE lower(email) = $1
     ON CONFLICT (profile_id) DO NOTHING`,
    [adminEmail]
  );

  console.log(`Super Admin profile ensured for ${adminEmail}`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  });
