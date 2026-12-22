import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

import { env } from '../config/env.js';
import * as schema from './schema/index.js';

const isProduction = env.NODE_ENV === 'production';

// postgres.js does not support libpq-specific URL parameters like sslrootcert
// or sslmode — it passes unknown query params as PostgreSQL startup parameters
// which the server rejects. We strip them from the URL and translate them into
// the postgres.js ssl option instead.
function buildConnectionConfig(): { url: string; ssl: 'require' | 'prefer' | false | { rejectUnauthorized: boolean } } {
  let sslmode: string | null = null;
  let cleanUrl = env.DATABASE_URL;

  try {
    const parsed = new URL(env.DATABASE_URL);
    sslmode = parsed.searchParams.get('sslmode');

    // Remove libpq-only params that postgres.js doesn't understand
    parsed.searchParams.delete('sslmode');
    parsed.searchParams.delete('sslrootcert');
    parsed.searchParams.delete('sslcert');
    parsed.searchParams.delete('sslkey');
    cleanUrl = parsed.toString();
  } catch {
    // Malformed URL — use as-is
  }

  let ssl: 'require' | 'prefer' | false | { rejectUnauthorized: boolean };
  if (sslmode === 'disable') {
    ssl = false;
  } else if (sslmode === 'verify-full' || sslmode === 'verify-ca') {
    // Full certificate verification — use system CA bundle
    ssl = { rejectUnauthorized: true };
  } else if (sslmode === 'require') {
    ssl = 'require';
  } else {
    // No sslmode in URL — fall back to environment-based default
    ssl = isProduction ? 'require' : 'prefer';
  }

  return { url: cleanUrl, ssl };
}

const { url: dbUrl, ssl: dbSsl } = buildConnectionConfig();

export const sql = postgres(dbUrl, {
  // Pool sizing is overridable so it can be tuned to the DB's max_connections
  // divided by the number of replicas (avoids exhausting Postgres at scale).
  max: env.DB_POOL_MAX,
  // Recycle idle connections so a shrinking workload releases DB slots.
  idle_timeout: env.DB_IDLE_TIMEOUT,
  // Fail fast if a new connection can't be established.
  connect_timeout: env.DB_CONNECT_TIMEOUT,
  // Cap how long any single statement may run so a hung query cannot hold a pool
  // slot indefinitely (defence against slow-query pool exhaustion).
  connection: {
    statement_timeout: env.DB_STATEMENT_TIMEOUT * 1000,
  },
  ssl: dbSsl
});

export const db = drizzle(sql, { schema });
