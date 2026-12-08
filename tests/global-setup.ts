/**
 * Builds a throw-away PostgreSQL database from supabase/migrations for the integration tests, and removes it afterwards.
 *
 *   TEST_DATABASE_URL=postgresql://postgres@127.0.0.1:5433/postgres npm test
 *
 * The URL must point at a server where creating databases is allowed (a local Postgres, never the Supabase project).
 * Without it, only the pure unit tests run and database tests skip themselves.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import postgres from 'postgres';

const root = join(__dirname, '..');
let adminUrl: string | undefined;
let dbName: string | undefined;

export async function setup() {
  adminUrl = process.env.TEST_DATABASE_URL;
  if (!adminUrl) return;

  if (/supabase\.(co|com)/.test(adminUrl)) {
    throw new Error('TEST_DATABASE_URL points at Supabase. Tests must only run against a local throw-away Postgres.');
  }

  dbName = `clinic_test_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
  const admin = postgres(adminUrl, { max: 1, onnotice: () => {} });
  await admin.unsafe(`create database "${dbName}"`);
  await admin.end();

  const url = new URL(adminUrl);
  url.pathname = `/${dbName}`;
  const sql = postgres(url.toString(), { max: 1, onnotice: () => {} });

  // what Supabase provides and the migrations rely on
  await sql.unsafe(`
    do $$ begin
      if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
      if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
    end $$;
    create schema if not exists auth;
    create table if not exists auth.users (id uuid primary key default gen_random_uuid(), email text);
    grant usage on schema public to anon, authenticated;
  `);

  const dir = join(root, 'supabase', 'migrations');
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    await sql.unsafe(readFileSync(join(dir, file), 'utf8'));
  }
  await sql.end();

  process.env.DATABASE_URL = url.toString();
}

export async function teardown() {
  if (!adminUrl || !dbName) return;
  const admin = postgres(adminUrl, { max: 1, onnotice: () => {} });
  await admin.unsafe(`drop database if exists "${dbName}" with (force)`);
  await admin.end();
}
