/**
 * Loads the organisation profile, permissions, roles and starting lists into the database in DATABASE_URL, then creates the
 * first super admin in Supabase Auth if ADMIN_EMAIL and ADMIN_PASSWORD are set. Safe to run again.
 *
 *   npm run seed
 *
 * CLINIC_PRESET=clinic starts a general clinic (departments, no boarding); the default is a school clinic.
 * It only decides the starting wording and lists; the administrator can change them at any time.
 *
 * ADMIN_PASSWORD is read from the environment only. It is never written to a file or printed.
 */
import { createClient } from '@supabase/supabase-js';
import { and, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { passwordProblem } from '../src/lib/domain/auth/policy';
import * as schema from '../src/lib/db/schema';
import { seedFoundation } from '../src/lib/seed/foundation';
import { loadEnv } from './load-env';

loadEnv();

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set.');
  const client = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
  const db = drizzle(client, { schema });

  const preset = process.env.CLINIC_PRESET === 'clinic' ? 'clinic' : 'school';
  const { schoolId } = await seedFoundation(db, {
    preset,
    schoolName: process.env.SCHOOL_NAME,
    shortName: process.env.SCHOOL_SHORT_NAME,
    motto: process.env.SCHOOL_MOTTO,
  });
  console.log(`Profile, permissions, roles and starting lists are in place (school ${schoolId}).`);

  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (email && password) {
    const problem = passwordProblem(password);
    if (problem) throw new Error(`ADMIN_PASSWORD is too weak: ${problem}`);
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !serviceKey) throw new Error('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are needed to create the admin.');
    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

    const [existing] = await db.select().from(schema.users).where(eq(schema.users.email, email)).limit(1);
    if (existing) {
      console.log(`${email} already exists; nothing changed.`);
    } else {
      const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
      if (created.error || !created.data.user) throw new Error(`Could not create the sign-in: ${created.error?.message}`);
      const [role] = await db.select().from(schema.roles).where(and(eq(schema.roles.schoolId, schoolId), eq(schema.roles.slug, 'super_admin'))).limit(1);
      await db.insert(schema.users).values({
        schoolId,
        roleId: role!.id,
        name: process.env.ADMIN_NAME?.trim() || 'System Administrator',
        email,
        status: 'active',
        mustChangePassword: true,
        authUserId: created.data.user.id,
      });
      console.log(`Super admin ${email} created. They must choose their own password at first sign-in.`);
    }
  }
  await client.end();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
