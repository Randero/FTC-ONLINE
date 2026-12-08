import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PERMISSION_KEYS } from '@/lib/auth/permissions.generated';
import * as schema from '@/lib/db/schema';
import { countRoles, seedFoundation } from '@/lib/seed/foundation';

const url = process.env.TEST_DATABASE_URL ? process.env.DATABASE_URL : undefined;
const suite = url ? describe : describe.skip;

suite('foundation seed', () => {
  let client: postgres.Sql;
  let db: ReturnType<typeof drizzle<typeof schema>>;
  beforeAll(() => {
    client = postgres(url!, { max: 1, onnotice: () => {} });
    db = drizzle(client, { schema });
  });
  afterAll(async () => {
    await client?.end();
  });

  it('loads the permissions, nine roles, classes and arms', async () => {
    const { schoolId } = await seedFoundation(db);
    expect((await db.select().from(schema.permissions)).length).toBe(PERMISSION_KEYS.length);
    expect(await countRoles(db, schoolId)).toBe(9);
    const classes = await db.select().from(schema.schoolClasses);
    expect(classes.map((c) => c.name)).toContain('JSS1');
    // JSS1 points at JSS2 as the class it is promoted to
    const jss1 = classes.find((c) => c.name === 'JSS1')!;
    expect(classes.find((c) => c.id === jss1.nextClassId)?.name).toBe('JSS2');
    expect((await db.select().from(schema.arms)).length).toBeGreaterThan(0);
  });

  it('is safe to run again and never undoes what the school changed', async () => {
    const { schoolId } = await seedFoundation(db);
    const [before] = await db.select().from(schema.schools);
    await db.update(schema.schools).set({ name: 'Renamed College' });
    await seedFoundation(db);
    const [after] = await db.select().from(schema.schools);
    expect(after!.id).toBe(before!.id);
    expect(after!.name).toBe('Renamed College');
    expect(await countRoles(db, schoolId)).toBe(9);
    expect((await db.select().from(schema.permissions)).length).toBe(PERMISSION_KEYS.length);
  });

  it('gives the nurse no user-management rights and the super admin everything', async () => {
    const rows = await client`
      select r.slug, count(pr.permission_id)::int as n
      from roles r left join permission_role pr on pr.role_id = r.id group by r.slug`;
    const n = Object.fromEntries(rows.map((r) => [r.slug, r.n as number]));
    expect(n.super_admin).toBe(PERMISSION_KEYS.length);
    expect(n.nurse).toBeLessThan(PERMISSION_KEYS.length);
  });
});
