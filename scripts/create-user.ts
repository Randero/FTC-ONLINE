/**
 * Creates one staff account (a Supabase sign-in plus the clinic profile) until the Staff accounts screen exists.
 *
 *   $env:USER_EMAIL='nurse@clinic.test'; $env:USER_NAME='Nurse'; $env:USER_ROLE='nurse'; $env:USER_PASSWORD='...'; npm run create-user
 *
 * The password is read from the environment only. The person must choose their own at first sign-in
 * unless USER_KEEP_PASSWORD=1 (practice systems only).
 */
import { createClient } from '@supabase/supabase-js';
import { and, asc, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from '../src/lib/db/schema';
import { loadEnv } from './load-env';

loadEnv();

async function main() {
  const { DATABASE_URL, NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, USER_EMAIL, USER_NAME, USER_ROLE, USER_PASSWORD } = process.env;
  if (!DATABASE_URL || !NEXT_PUBLIC_SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) throw new Error('DATABASE_URL, NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set.');
  if (!USER_EMAIL || !USER_NAME || !USER_ROLE || !USER_PASSWORD) throw new Error('USER_EMAIL, USER_NAME, USER_ROLE and USER_PASSWORD are needed.');
  const email = USER_EMAIL.trim().toLowerCase();

  const client = postgres(DATABASE_URL, { max: 1, prepare: false, onnotice: () => {} });
  const db = drizzle(client, { schema });
  try {
    const [school] = await db.select().from(schema.schools).orderBy(asc(schema.schools.id)).limit(1);
    if (!school) throw new Error('Run npm run seed first.');
    const [role] = await db.select().from(schema.roles).where(and(eq(schema.roles.schoolId, school.id), eq(schema.roles.slug, USER_ROLE))).limit(1);
    if (!role) throw new Error(`No role "${USER_ROLE}".`);
    const [existing] = await db.select().from(schema.users).where(eq(schema.users.email, email)).limit(1);
    if (existing) {
      console.log(`${email} already exists; nothing changed.`);
      return;
    }
    const admin = createClient(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    const created = await admin.auth.admin.createUser({ email, password: USER_PASSWORD, email_confirm: true });
    if (created.error || !created.data.user) throw new Error(`Could not create the sign-in: ${created.error?.message}`);
    await db.insert(schema.users).values({
      schoolId: school.id,
      roleId: role.id,
      name: USER_NAME.trim(),
      email,
      status: 'active',
      mustChangePassword: process.env.USER_KEEP_PASSWORD !== '1',
      authUserId: created.data.user.id,
    });
    console.log(`${USER_ROLE} account ${email} created.`);
  } finally {
    await client.end();
  }
}

main().catch((e) => {
  console.error(`\nFailed: ${e instanceof Error ? e.message : e}`);
  process.exit(1);
});
