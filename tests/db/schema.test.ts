import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/** Needs TEST_DATABASE_URL (a local throw-away Postgres); skipped otherwise. */
const url = process.env.TEST_DATABASE_URL ? process.env.DATABASE_URL : undefined;
const suite = url ? describe : describe.skip;

suite('database lockdown', () => {
  let sql: postgres.Sql;
  beforeAll(() => {
    sql = postgres(url!, { max: 1, onnotice: () => {} });
  });
  afterAll(async () => {
    await sql?.end();
  });

  it('has the 73 clinic tables', async () => {
    const [row] = await sql`select count(*)::int as n from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE'`;
    expect(row?.n).toBe(73);
  });

  it('stamps created_at and updated_at on every row saved without them', async () => {
    const rows = await sql`
      select c.table_name, c.column_name from information_schema.columns c
      join information_schema.tables t on t.table_schema = c.table_schema and t.table_name = c.table_name and t.table_type = 'BASE TABLE'
      where c.table_schema = 'public' and c.column_name in ('created_at', 'updated_at') and c.data_type like 'timestamp%' and c.column_default is null`;
    expect(rows.map((r) => `${r.table_name}.${r.column_name}`)).toEqual([]);
  });

  it('has row level security on every table', async () => {
    const rows = await sql`select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`;
    expect(rows.map((r) => r.relname)).toEqual([]);
  });

  it('gives the anon and authenticated roles no access to any table', async () => {
    const rows = await sql`
      select distinct grantee, table_name from information_schema.role_table_grants
      where table_schema = 'public' and grantee in ('anon', 'authenticated')`;
    expect(rows).toEqual([]);
  });

  it('stores no password on the staff table (passwords live in Supabase Auth)', async () => {
    const rows = await sql`select column_name from information_schema.columns where table_schema = 'public' and table_name = 'users' and column_name ilike '%password%'`;
    expect(rows.map((r) => r.column_name).sort()).toEqual(['must_change_password', 'password_changed_at']);
  });

  it('refuses to change or delete audit trail rows', async () => {
    const [school] = await sql`insert into schools (name) values ('Audit test school') returning id`;
    const [log] = await sql`insert into audit_logs (school_id, event, description) values (${school!.id}, 'view', 'test') returning id`;
    await expect(sql`update audit_logs set description = 'changed' where id = ${log!.id}`).rejects.toThrow();
    await expect(sql`delete from audit_logs where id = ${log!.id}`).rejects.toThrow();
  });
});
