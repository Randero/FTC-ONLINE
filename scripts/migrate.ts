/**
 * Applies the SQL files in supabase/migrations to the database in DATABASE_URL, in name order, once each.
 * Each file runs in its own transaction, so a failure leaves the database as it was. Safe to run again.
 *
 *   npm run migrate
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import postgres from 'postgres';
import { loadEnv } from './load-env';

loadEnv();

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set.');
  const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
  try {
    await sql`
      create table if not exists public.app_migrations (
        name text primary key,
        applied_at timestamptz not null default now()
      )`;
    await sql`alter table public.app_migrations enable row level security`;
    await sql`revoke all on public.app_migrations from anon, authenticated`;

    const dir = join(process.cwd(), 'supabase', 'migrations');
    const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
    const done = new Set((await sql<{ name: string }[]>`select name from public.app_migrations`).map((r) => r.name));

    let applied = 0;
    for (const file of files) {
      if (done.has(file)) continue;
      const text = readFileSync(join(dir, file), 'utf8');
      process.stdout.write(`Applying ${file} ... `);
      await sql.begin(async (tx) => {
        await tx.unsafe(text);
        await tx`insert into public.app_migrations (name) values (${file})`;
      });
      console.log('done');
      applied += 1;
    }
    console.log(applied === 0 ? 'Database is up to date.' : `${applied} migration(s) applied.`);
  } finally {
    await sql.end();
  }
}

main().catch((e) => {
  console.error(`\nMigration failed: ${e instanceof Error ? e.message : e}`);
  process.exit(1);
});
