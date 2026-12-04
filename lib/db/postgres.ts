import fs from 'node:fs';
import path from 'node:path';
import { Pool, type PoolClient, type QueryResultRow } from 'pg';

export interface DbQueryable {
  query<T extends QueryResultRow = Record<string, unknown>>(
    text: string,
    params?: unknown[]
  ): Promise<{ rows: T[]; rowCount: number }>;
  exec(sql: string): Promise<void>;
}

export class DatabaseConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DatabaseConfigurationError';
  }
}

type PGliteLike = {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<{ rows: T[]; affectedRows?: number }>;
  exec(sql: string): Promise<unknown>;
  transaction<T>(fn: (tx: PGliteLike) => Promise<T>): Promise<T>;
};

const globalForDb = globalThis as unknown as {
  __shrabonPgPool?: Pool;
  __shrabonPglitePromise?: Promise<PGliteLike>;
};

function getDatabaseUrl(): string {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new DatabaseConfigurationError(
      'DATABASE_URL is not configured. Set DATABASE_URL to your PostgreSQL / Supabase connection string (or pglite://.shrabon-dev/pg for local development).'
    );
  }
  if (process.env.NODE_ENV === 'production' && url.startsWith('pglite://')) {
    throw new DatabaseConfigurationError(
      'pglite:// is strictly disallowed in production. Configure a real PostgreSQL / Supabase DATABASE_URL.'
    );
  }
  return url;
}

export function isPgliteConfigured(): boolean {
  const url = process.env.DATABASE_URL?.trim() || '';
  return url.startsWith('pglite://') && process.env.NODE_ENV !== 'production';
}

export function isDatabaseConfigured(): boolean {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) return false;
  if (process.env.NODE_ENV === 'production' && url.startsWith('pglite://')) return false;
  return true;
}

function getPgPool(): Pool {
  const url = getDatabaseUrl();
  if (!globalForDb.__shrabonPgPool) {
    globalForDb.__shrabonPgPool = new Pool({
      connectionString: url,
      max: 12,
      idleTimeoutMillis: 30000,
      ssl: url.includes('localhost') || url.includes('127.0.0.1') ? undefined : { rejectUnauthorized: false },
    });
  }
  return globalForDb.__shrabonPgPool;
}

async function initPglite(): Promise<PGliteLike> {
  if (!globalForDb.__shrabonPglitePromise) {
    globalForDb.__shrabonPglitePromise = (async () => {
      const url = getDatabaseUrl();
      const dataDirRaw = url.replace(/^pglite:\/\//, '');
      const dataDir =
        dataDirRaw === ':memory:'
          ? undefined
          : path.join(/*turbopackIgnore: true*/ process.cwd(), '.shrabon-dev', path.basename(dataDirRaw));
      if (dataDir) {
        fs.mkdirSync(dataDir, { recursive: true });
      }
      const { PGlite } = await import('@electric-sql/pglite');
      const { btree_gist } = await import('@electric-sql/pglite/contrib/btree_gist');
      const { pgcrypto } = await import('@electric-sql/pglite/contrib/pgcrypto');

      const instance = new PGlite({
        dataDir,
        extensions: { btree_gist, pgcrypto },
      }) as unknown as PGliteLike;

      // Bootstrap migrations automatically if schema is fresh
      const check = await instance.query<{ exists: string | null }>(
        "SELECT to_regclass('public.vehicles')::text AS exists;"
      );
      if (!check.rows[0]?.exists) {
        await applyMigrationsToQueryable({
          query: async <T extends QueryResultRow = Record<string, unknown>>(text: string, params?: unknown[]) => {
            const res = await instance.query<T>(text, params);
            return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
          },
          exec: async (sql: string) => {
            await instance.exec(sql);
          },
        });
      }

      return instance;
    })();
  }
  return globalForDb.__shrabonPglitePromise;
}

export async function applyMigrationsToQueryable(db: DbQueryable, includeSeed = true): Promise<void> {
  const migrationsDir = path.resolve(process.cwd(), 'supabase/migrations');
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  for (const file of files) {
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    await db.exec(sql);
  }

  if (includeSeed) {
    const seedPath = path.resolve(process.cwd(), 'supabase/seed.sql');
    if (fs.existsSync(seedPath)) {
      await db.exec(fs.readFileSync(seedPath, 'utf8'));
    }
  }
}

export async function dbQuery<T extends QueryResultRow = Record<string, unknown>>(
  text: string,
  params: unknown[] = []
): Promise<{ rows: T[]; rowCount: number }> {
  if (isPgliteConfigured()) {
    const pglite = await initPglite();
    const res = await pglite.query<T>(text, params);
    return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
  }
  const pool = getPgPool();
  const res = await pool.query<T>(text, params);
  return { rows: res.rows, rowCount: res.rowCount ?? res.rows.length };
}

export const defaultDb: DbQueryable = {
  query: dbQuery,
  exec: async (sql: string) => {
    if (isPgliteConfigured()) {
      const pglite = await initPglite();
      await pglite.exec(sql);
      return;
    }
    const pool = getPgPool();
    await pool.query(sql);
  },
};

export async function dbTransaction<T>(fn: (tx: DbQueryable) => Promise<T>): Promise<T> {
  if (isPgliteConfigured()) {
    const pglite = await initPglite();
    return pglite.transaction(async (tx) => {
      const wrapped: DbQueryable = {
        query: async <R extends QueryResultRow = Record<string, unknown>>(text: string, params?: unknown[]) => {
          const res = await tx.query<R>(text, params);
          return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
        },
        exec: async (sql: string) => {
          await tx.exec(sql);
        },
      };
      return fn(wrapped);
    });
  }

  const pool = getPgPool();
  const client: PoolClient = await pool.connect();
  try {
    await client.query('BEGIN');
    const wrapped: DbQueryable = {
      query: async <R extends QueryResultRow = Record<string, unknown>>(text: string, params?: unknown[]) => {
        const res = await client.query<R>(text, params);
        return { rows: res.rows, rowCount: res.rowCount ?? res.rows.length };
      },
      exec: async (sql: string) => {
        await client.query(sql);
      },
    };
    const result = await fn(wrapped);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
