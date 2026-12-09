import 'server-only';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as relations from './relations';
import * as schema from './schema';

const full = { ...schema, ...relations };
export type Database = PostgresJsDatabase<typeof full>;

const globalForDb = globalThis as unknown as { __clinicDb?: Database };

function create(): Database {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  const local = /(^|[@/])(localhost|127\.0\.0\.1)(:|\/)/.test(url);
  const sql = postgres(url, {
    // Supabase's transaction pooler (port 6543) does not support prepared statements
    prepare: false,
    // One query at a time per connection. The pooler hangs (never answers) when the driver
    // pipelines several queries down one connection, which happens whenever a page runs more
    // queries in parallel than the pool has connections.
    max_pipeline: 1,
    // serverless: keep few connections per instance, the pooler multiplies them
    max: Number(process.env.DB_POOL_MAX ?? 3),
    // keep connections for a minute so quiet moments do not force a slow reconnect (the first
    // connection to a distant pooler can take several seconds), and allow a slow first connect
    idle_timeout: 60,
    connect_timeout: 30,
    ssl: local ? false : 'require',
    onnotice: () => {},
  });
  return drizzle(sql, { schema: full });
}

/** The database. Created on first use, so importing this file never needs the settings (build, tests). */
export function getDb(): Database {
  return (globalForDb.__clinicDb ??= create());
}

export const db: Database = new Proxy({} as Database, {
  get: (_target, prop) => Reflect.get(getDb() as object, prop),
});

export { schema };
