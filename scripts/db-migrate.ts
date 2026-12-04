import { loadLocalEnv } from './load-env';
loadLocalEnv();
import { applyMigrationsToQueryable, dbQuery, isPgliteConfigured } from '../lib/db/postgres';
import { Pool } from 'pg';

async function main() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    console.error('Missing DATABASE_URL in environment.');
    process.exit(1);
  }

  if (isPgliteConfigured()) {
    // initPglite automatically applies migrations on first query
    await dbQuery('SELECT 1');
    console.log('PGlite migrations & seed verified.');
    return;
  }

  const pool = new Pool({
    connectionString: url,
    ssl: url.includes('localhost') || url.includes('127.0.0.1') ? undefined : { rejectUnauthorized: false },
  });

  try {
    await applyMigrationsToQueryable(
      {
        query: async (text, params) => {
          const res = await pool.query(text, params);
          return { rows: res.rows, rowCount: res.rowCount ?? res.rows.length };
        },
        exec: async (sql) => {
          await pool.query(sql);
        },
      },
      false
    );
    console.log('PostgreSQL migrations applied successfully.');
  } finally {
    await pool.end();
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Migration failed:', err);
    process.exit(1);
  });
