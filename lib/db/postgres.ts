import fs from 'node:fs';
import path from 'node:path';
import type { Pool, PoolClient, QueryResultRow } from 'pg';
import { d1Query, getCloudflareD1Binding, type D1DatabaseLike } from '@/lib/db/d1-compat';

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
      'DATABASE_URL is not configured and no Cloudflare D1 binding (env.DB) is present.'
    );
  }
  if (process.env.NODE_ENV === 'production' && url.startsWith('pglite://')) {
    throw new DatabaseConfigurationError(
      'pglite:// is strictly disallowed in production. Configure PostgreSQL or Cloudflare D1.'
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

export async function isDatabaseReady(): Promise<boolean> {
  if (isDatabaseConfigured()) return true;
  const d1 = await getCloudflareD1Binding();
  return Boolean(d1);
}

export function postgresConnectionString(value: string): string {
  const url = new URL(value);
  const hosts = url.searchParams.getAll('host').filter(Boolean);
  const host = (hosts.at(-1) || url.hostname).toLowerCase();
  if (['localhost', '127.0.0.1', '[::1]', '::1'].includes(host)) return value;
  url.searchParams.set('sslmode', 'verify-full');
  return url.toString();
}

async function getPgPool(): Promise<Pool> {
  const url = getDatabaseUrl();
  if (!globalForDb.__shrabonPgPool) {
    const pgModName = 'pg';
    const pgMod = (await import(/* @vite-ignore */ pgModName)) as { Pool: typeof Pool };
    globalForDb.__shrabonPgPool = new pgMod.Pool({
      connectionString: postgresConnectionString(url),
      max: 12,
      idleTimeoutMillis: 30000,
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
      const pgliteMod = '@electric-sql/pglite';
      const btreeMod = '@electric-sql/pglite/contrib/btree_gist';
      const pgcryptoMod = '@electric-sql/pglite/contrib/pgcrypto';
      const { PGlite } = await import(/* @vite-ignore */ pgliteMod);
      const { btree_gist } = await import(/* @vite-ignore */ btreeMod);
      const { pgcrypto } = await import(/* @vite-ignore */ pgcryptoMod);

      const instance = new PGlite({
        dataDir,
        extensions: { btree_gist, pgcrypto },
      }) as unknown as PGliteLike;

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

      // Older local databases already have vehicles and skip the initial migration pass.
      if (check.rows[0]?.exists) {
        for (const file of ['006_staff_login_limits.sql', '007_server_only_operations.sql']) {
          const migration = path.join(process.cwd(), 'supabase/migrations', file);
          await instance.exec(fs.readFileSync(migration, 'utf8'));
        }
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

async function resolveD1IfNeeded(): Promise<D1DatabaseLike | null> {
  if (isDatabaseConfigured()) return null;
  return getCloudflareD1Binding();
}

export async function dbQuery<T extends QueryResultRow = Record<string, unknown>>(
  text: string,
  params: unknown[] = []
): Promise<{ rows: T[]; rowCount: number }> {
  const d1 = await resolveD1IfNeeded();
  if (d1) {
    return d1Query<T>(d1, text, params);
  }
  if (isPgliteConfigured()) {
    const pglite = await initPglite();
    const res = await pglite.query<T>(text, params);
    return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
  }
  const pool = await getPgPool();
  const res = await pool.query<T>(text, params);
  return { rows: res.rows, rowCount: res.rowCount ?? res.rows.length };
}

export const defaultDb: DbQueryable = {
  query: dbQuery,
  exec: async (sql: string) => {
    const d1 = await resolveD1IfNeeded();
    if (d1) {
      await d1Query(d1, sql, []);
      return;
    }
    if (isPgliteConfigured()) {
      const pglite = await initPglite();
      await pglite.exec(sql);
      return;
    }
    const pool = await getPgPool();
    await pool.query(sql);
  },
};

export async function dbTransaction<T>(fn: (tx: DbQueryable) => Promise<T>): Promise<T> {
  const d1 = await resolveD1IfNeeded();
  if (d1) {
    const wrapped: DbQueryable = {
      query: async <R extends QueryResultRow = Record<string, unknown>>(text: string, params?: unknown[]) =>
        d1Query<R>(d1, text, params),
      exec: async (sql: string) => {
        await d1Query(d1, sql, []);
      },
    };
    return fn(wrapped);
  }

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

  const pool = await getPgPool();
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
