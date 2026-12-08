import { and, asc, eq, inArray } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DEFAULT_ROLES, PERMISSION_GROUPS } from '@/lib/auth/permissions.generated';
import * as schema from '@/lib/db/schema';

type Db = PostgresJsDatabase<typeof schema>;

interface ClassSeed {
  name: string;
  level: number;
  next_class_id: number | null;
  is_final: number;
  is_active: number;
}

function readSeed<T>(file: string): T {
  return JSON.parse(readFileSync(join(process.cwd(), 'supabase', 'seed', file), 'utf8')) as T;
}

export interface FoundationOptions {
  schoolName?: string;
  shortName?: string;
  motto?: string;
}

/**
 * School profile, permissions, the nine roles and the academic structure. Safe to run again:
 * it adds what is missing and never resets what the school has since changed
 * (the same rule as the PHP FoundationSeeder).
 */
export async function seedFoundation(db: Db, options: FoundationOptions = {}): Promise<{ schoolId: number }> {
  let [school] = await db.select().from(schema.schools).orderBy(asc(schema.schools.id)).limit(1);
  if (!school) {
    [school] = await db
      .insert(schema.schools)
      .values({
        name: options.schoolName ?? 'Sample Secondary School',
        shortName: options.shortName ?? 'SSS',
        motto: options.motto ?? 'Knowledge, Character, Service',
        letterheadNote: 'School Health Clinic',
      })
      .returning();
  }
  const schoolId = school!.id;

  // permissions: remember the existing ones so an upgrade only adds the new ones to existing roles
  const known = new Set((await db.select({ key: schema.permissions.key }).from(schema.permissions)).map((p) => p.key));
  const wanted = Object.entries(PERMISSION_GROUPS).flatMap(([group, items]) => Object.entries(items).map(([key, label]) => ({ key, group, label })));
  for (const p of wanted) {
    await db
      .insert(schema.permissions)
      .values(p)
      .onConflictDoUpdate({ target: schema.permissions.key, set: { group: p.group, label: p.label } });
  }
  const permRows = await db.select().from(schema.permissions);
  const idByKey = new Map(permRows.map((p) => [p.key, p.id]));

  for (const def of DEFAULT_ROLES) {
    const keys = def.permissions ?? [...idByKey.keys()];
    const [existing] = await db
      .select()
      .from(schema.roles)
      .where(and(eq(schema.roles.schoolId, schoolId), eq(schema.roles.slug, def.slug)))
      .limit(1);
    if (!existing) {
      const [created] = await db
        .insert(schema.roles)
        .values({ schoolId, slug: def.slug, name: def.name, description: def.description, isSystem: true })
        .returning();
      const rows = keys.map((k) => idByKey.get(k)).filter((id): id is number => id !== undefined).map((permissionId) => ({ roleId: created!.id, permissionId }));
      if (rows.length) await db.insert(schema.permissionRole).values(rows).onConflictDoNothing();
    } else {
      // existing role: only add permissions introduced since it was created
      const added = keys.filter((k) => !known.has(k)).map((k) => idByKey.get(k)).filter((id): id is number => id !== undefined);
      if (added.length) await db.insert(schema.permissionRole).values(added.map((permissionId) => ({ roleId: existing.id, permissionId }))).onConflictDoNothing();
    }
  }

  // academic year and terms
  const now = new Date();
  const startYear = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  const sessionName = `${startYear}/${startYear + 1}`;
  let [session] = await db
    .select()
    .from(schema.academicSessions)
    .where(and(eq(schema.academicSessions.schoolId, schoolId), eq(schema.academicSessions.name, sessionName)))
    .limit(1);
  if (!session) {
    [session] = await db
      .insert(schema.academicSessions)
      .values({ schoolId, name: sessionName, startsOn: `${startYear}-09-08`, endsOn: `${startYear + 1}-07-25`, isCurrent: true })
      .returning();
    const today = now.toISOString().slice(0, 10);
    const terms: [string, string, string][] = [
      ['First Term', `${startYear}-09-08`, `${startYear}-12-18`],
      ['Second Term', `${startYear + 1}-01-12`, `${startYear + 1}-04-03`],
      ['Third Term', `${startYear + 1}-04-27`, `${startYear + 1}-07-25`],
    ];
    await db.insert(schema.terms).values(
      terms.map(([name, startsOn, endsOn]) => ({ schoolId, academicSessionId: session!.id, name, startsOn, endsOn, isCurrent: today >= startsOn && today <= endsOn })),
    );
  }

  // classes and arms: created once on a brand-new install, after that they belong to the school
  const [anyClass] = await db.select({ id: schema.schoolClasses.id }).from(schema.schoolClasses).where(eq(schema.schoolClasses.schoolId, schoolId)).limit(1);
  if (!anyClass) {
    const classes = readSeed<ClassSeed[]>('school_classes.json');
    const inserted = await db
      .insert(schema.schoolClasses)
      .values(classes.map((c) => ({ schoolId, name: c.name, level: c.level, isFinal: !!c.is_final, isActive: !!c.is_active })))
      .returning();
    // the seed file points at the next class by its position in the list
    for (const [i, c] of classes.entries()) {
      if (c.next_class_id) await db.update(schema.schoolClasses).set({ nextClassId: inserted[c.next_class_id - 1]?.id ?? null }).where(eq(schema.schoolClasses.id, inserted[i]!.id));
    }
  }
  const [anyArm] = await db.select({ id: schema.arms.id }).from(schema.arms).where(eq(schema.arms.schoolId, schoolId)).limit(1);
  if (!anyArm) {
    const arms = readSeed<{ name: string; is_active: number }[]>('arms.json');
    await db.insert(schema.arms).values(arms.map((a) => ({ schoolId, name: a.name, isActive: !!a.is_active })));
  }

  // reference lists the clinic starts with: common complaints and the age-based normal ranges for vital signs
  const [anyComplaint] = await db.select({ id: schema.complaints.id }).from(schema.complaints).where(eq(schema.complaints.schoolId, schoolId)).limit(1);
  if (!anyComplaint) {
    const list = readSeed<{ name: string; is_active: number }[]>('complaints.json');
    await db.insert(schema.complaints).values(list.map((c) => ({ schoolId, name: c.name, isActive: !!c.is_active })));
  }
  const [anyDiagnosis] = await db.select({ id: schema.diagnoses.id }).from(schema.diagnoses).where(eq(schema.diagnoses.schoolId, schoolId)).limit(1);
  if (!anyDiagnosis) {
    const list = readSeed<{ code: string | null; name: string; category: string | null; is_common: number; is_active: number }[]>('diagnoses.json');
    await db.insert(schema.diagnoses).values(list.map((d) => ({ schoolId, code: d.code, name: d.name, category: d.category, isCommon: !!d.is_common, isActive: !!d.is_active })));
  }
  const [anyRange] = await db.select({ id: schema.normalRanges.id }).from(schema.normalRanges).where(eq(schema.normalRanges.schoolId, schoolId)).limit(1);
  if (!anyRange) {
    const list = readSeed<{ parameter: string; age_min: number; age_max: number; min_value: number | null; max_value: number | null }[]>('normal_ranges.json');
    await db.insert(schema.normalRanges).values(
      list.map((r) => ({
        schoolId,
        parameter: r.parameter,
        ageMin: String(r.age_min),
        ageMax: String(r.age_max),
        minValue: r.min_value === null ? null : String(r.min_value),
        maxValue: r.max_value === null ? null : String(r.max_value),
      })),
    );
  }

  return { schoolId };
}

/** Counts used by tests and the seed script's summary. */
export async function countRoles(db: Db, schoolId: number): Promise<number> {
  const rows = await db.select({ id: schema.roles.id }).from(schema.roles).where(and(eq(schema.roles.schoolId, schoolId), inArray(schema.roles.slug, DEFAULT_ROLES.map((r) => r.slug))));
  return rows.length;
}
