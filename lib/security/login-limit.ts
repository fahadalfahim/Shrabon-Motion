import { createHash } from 'node:crypto';
import { dbQuery } from '@/lib/db/postgres';

const WINDOW_SECONDS = 60;
const MAX_ATTEMPTS = 10;

export async function reserveLoginAttempt(
  email: string,
  now = Math.floor(Date.now() / 1000),
) {
  const key = createHash('sha256')
    .update(email.trim().toLowerCase())
    .digest('hex');
  await dbQuery('DELETE FROM staff_login_limits WHERE window_end <= $1', [now]);
  const result = await dbQuery<{
    attempts: number;
    window_end: number | string;
  }>(
    `INSERT INTO staff_login_limits (account_key, window_end, attempts)
     VALUES ($1, $2, 1)
     ON CONFLICT (account_key) DO UPDATE SET attempts = staff_login_limits.attempts + 1
     RETURNING attempts, window_end`,
    [key, now + WINDOW_SECONDS],
  );
  const row = result.rows[0];
  return {
    allowed: row.attempts <= MAX_ATTEMPTS,
    retryAfter: Math.max(1, Number(row.window_end) - now),
  };
}
