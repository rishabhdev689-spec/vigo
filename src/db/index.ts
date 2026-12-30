import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

const globalForDb = globalThis as typeof globalThis & {
  __lingomasterPool?: Pool;
};

/**
 * Lazily create the connection pool on first use.
 *
 * Importing this module must never throw: `next build` imports every route module
 * to collect page data, including during static analysis where no database is
 * configured. If DATABASE_URL is missing we return null and routes answer 503.
 */
export function getPool(): Pool | null {
  if (globalForDb.__lingomasterPool) return globalForDb.__lingomasterPool;

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) return null;

  const pool = new Pool({
    connectionString: databaseUrl,
    max: 10,
    idleTimeoutMillis: 30_000,
  });
  globalForDb.__lingomasterPool = pool;
  return pool;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

type DrizzleDb = ReturnType<typeof drizzle>;

/**
 * Returns a Drizzle instance for the current DATABASE_URL, or null when the
 * database is not configured. Callers should respond 503 in that case.
 */
export function getDb(): DrizzleDb | null {
  const pool = getPool();
  if (!pool) return null;
  return drizzle(pool);
}

/** Drop the cached pool. Used by tests and shutdown hooks. */
export async function closeDb(): Promise<void> {
  const pool = globalForDb.__lingomasterPool;
  globalForDb.__lingomasterPool = undefined;
  if (pool) {
    await pool.end();
  }
}
