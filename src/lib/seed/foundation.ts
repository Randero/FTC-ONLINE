import { and, asc, eq, inArray } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DEFAULT_ROLES, PERMISSION_GROUPS } from '@/lib/auth/permissions.generated';
import * as schema from '@/lib/db/schema';
import { DEFAULT_PRESET, diffFromPreset, resolveVocabulary, type Preset } from '@/lib/domain/terminology';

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
  /** 'school' (classes, houses, hostels, terms) or 'clinic' (departments). Used only on a brand-new install; the administrator can change it later. */
  preset?: Preset;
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
  const preset = options.preset ?? DEFAULT_PRESET;
  let [school] = await db.select().from(schema.schools).orderBy(asc(schema.schools.id)).limit(1);
  const brandNew = !school;
  if (!school) {
    [school] = await db
      .insert(schema.schools)
      .values(
        preset === 'school'
          ? {
              name: options.schoolName ?? 'Sample Secondary School',
              shortName: options.shortName ?? 'SSS',
              motto: options.motto ?? 'Knowledge, Character, Service',
              letterheadNote: 'School Health Clinic',
            }
          : {
              name: options.schoolName ?? 'Sample Clinic',
              shortName: options.shortName ?? 'Clinic',
              motto: options.motto ?? null,
              letterheadNote: 'Health Clinic',
            },
      )
      .returning();
  }
  const schoolId = school!.id;

  // the wording and switches: chosen once, on a brand-new install; after that they belong to the administrator
  const now = new Date();
  const stamp = now.toISOString();
  await db
    .insert(schema.settings)
    .values({ schoolId, key: 'vocabulary', value: JSON.stringify(diffFromPreset(resolveVocabulary({ preset }))), createdAt: stamp, updatedAt: stamp })
    .onConflictDoNothing();
  if (brandNew) {
    await db
      .insert(schema.settings)
      .values({ schoolId, key: 'system_name', value: preset === 'school' ? 'School Clinic' : 'Clinic Management', createdAt: stamp, updatedAt: stamp })
      .onConflictDoNothing();
  }
  const [vocabularyRow] = await db.select({ value: schema.settings.value }).from(schema.settings).where(and(eq(schema.settings.schoolId, schoolId), eq(schema.settings.key, 'vocabulary'))).limit(1);
  const activePreset = resolveVocabulary(vocabularyRow?.value ? JSON.parse(vocabularyRow.value) : null).preset;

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

  // reporting periods: terms of a school year, or quarters of a calendar year for a clinic
  const startYear = activePreset === 'school' ? (now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1) : now.getFullYear();
  const sessionName = activePreset === 'school' ? `${startYear}/${startYear + 1}` : String(startYear);
  let [session] = await db
    .select()
    .from(schema.academicSessions)
    .where(and(eq(schema.academicSessions.schoolId, schoolId), eq(schema.academicSessions.name, sessionName)))
    .limit(1);
  const [anySession] = session ? [session] : await db.select().from(schema.academicSessions).where(eq(schema.academicSessions.schoolId, schoolId)).limit(1);
  if (!session && !anySession) {
    const periods: [string, string, string][] =
      activePreset === 'school'
        ? [
            ['First Term', `${startYear}-09-08`, `${startYear}-12-18`],
            ['Second Term', `${startYear + 1}-01-12`, `${startYear + 1}-04-03`],
            ['Third Term', `${startYear + 1}-04-27`, `${startYear + 1}-07-25`],
          ]
        : [
            ['Quarter 1', `${startYear}-01-01`, `${startYear}-03-31`],
            ['Quarter 2', `${startYear}-04-01`, `${startYear}-06-30`],
            ['Quarter 3', `${startYear}-07-01`, `${startYear}-09-30`],
            ['Quarter 4', `${startYear}-10-01`, `${startYear}-12-31`],
          ];
    [session] = await db
      .insert(schema.academicSessions)
      .values({ schoolId, name: sessionName, startsOn: periods[0]![1], endsOn: periods[periods.length - 1]![2], isCurrent: true })
      .returning();
    const today = now.toISOString().slice(0, 10);
    await db.insert(schema.terms).values(
      periods.map(([name, startsOn, endsOn]) => ({ schoolId, academicSessionId: session!.id, name, startsOn, endsOn, isCurrent: today >= startsOn && today <= endsOn })),
    );
  }

  // classes and arms (a school's structure): created once on a brand-new install, after that they belong to the school.
  // A general clinic starts with none; the administrator adds departments under Master lists.
  const seedStructure = activePreset === 'school';
  const [anyClass] = await db.select({ id: schema.schoolClasses.id }).from(schema.schoolClasses).where(eq(schema.schoolClasses.schoolId, schoolId)).limit(1);
  if (!anyClass && seedStructure) {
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
  if (!anyArm && seedStructure) {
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
  const [anyLabTest] = await db.select({ id: schema.labTests.id }).from(schema.labTests).where(eq(schema.labTests.schoolId, schoolId)).limit(1);
  if (!anyLabTest) {
    const list = readSeed<{ name: string; category: string; specimen: string | null; result_type: string; unit: string | null; ref_low: number | null; ref_high: number | null; options: string | null; ref_text: string | null }[]>('lab_tests.json');
    await db.insert(schema.labTests).values(
      list.map((t) => ({ schoolId, name: t.name, category: t.category, specimen: t.specimen, resultType: t.result_type, unit: t.unit, options: t.options, refLow: t.ref_low === null ? null : String(t.ref_low), refHigh: t.ref_high === null ? null : String(t.ref_high), refText: t.ref_text })),
    );
  }
  // the starter pharmacy catalogue (drugs, consumables) and the standard dosing templates; the seed file points at items by position
  const [anyItem] = await db.select({ id: schema.items.id }).from(schema.items).where(eq(schema.items.schoolId, schoolId)).limit(1);
  if (!anyItem) {
    type ItemSeed = { type: string; generic_name: string; brand_name: string | null; form: string | null; strength: string | null; unit: string; category: string | null; drug_class: string | null; strength_mg: number | null; max_single_mg_per_kg: number | null; max_daily_mg_per_kg: number | null; reorder_level: number; track_expiry: number; unit_cost: number; shelf_location: string | null; is_active: number };
    const list = readSeed<ItemSeed[]>('items.json');
    const dec = (n: number | null) => (n === null ? null : String(n));
    const inserted = await db
      .insert(schema.items)
      .values(list.map((i) => ({ schoolId, type: i.type, genericName: i.generic_name, brandName: i.brand_name, form: i.form, strength: i.strength, unit: i.unit, category: i.category, drugClass: i.drug_class, strengthMg: dec(i.strength_mg), maxSingleMgPerKg: dec(i.max_single_mg_per_kg), maxDailyMgPerKg: dec(i.max_daily_mg_per_kg), reorderLevel: String(i.reorder_level), trackExpiry: !!i.track_expiry, unitCost: String(i.unit_cost), shelfLocation: i.shelf_location, isActive: !!i.is_active })))
      .returning({ id: schema.items.id });
    const templates = readSeed<{ name: string; condition_name: string | null; item_id: number; weight_min_kg: number | null; weight_max_kg: number | null; dose_qty: number; frequency: string; doses_per_day: number; route: string; duration_days: number; instructions: string | null; is_active: number }[]>('dosing_templates.json');
    const rows = templates.flatMap((t) => {
      const itemId = inserted[t.item_id - 1]?.id;
      return itemId ? [{ schoolId, name: t.name, conditionName: t.condition_name, itemId, weightMinKg: dec(t.weight_min_kg), weightMaxKg: dec(t.weight_max_kg), doseQty: String(t.dose_qty), frequency: t.frequency, dosesPerDay: t.doses_per_day, route: t.route, durationDays: t.duration_days, instructions: t.instructions, isActive: !!t.is_active }] : [];
    });
    if (rows.length) await db.insert(schema.dosingTemplates).values(rows);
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

  // emergency protocols, vaccines, first-aid kits and the sick bay's wards: starting content a clinic can edit afterwards
  const [anyProtocol] = await db.select({ id: schema.emergencyProtocols.id }).from(schema.emergencyProtocols).where(eq(schema.emergencyProtocols.schoolId, schoolId)).limit(1);
  if (!anyProtocol) {
    const list = readSeed<{ slug: string; title: string; icon: string | null; summary: string | null; steps: string; warning_signs: string | null; do_not: string | null; sort_order: number }[]>('emergency_protocols.json');
    const parse = (v: string | null) => (v ? (JSON.parse(v) as string[]) : null);
    await db.insert(schema.emergencyProtocols).values(list.map((p) => ({ schoolId, slug: p.slug, title: p.title, icon: p.icon, summary: p.summary, steps: parse(p.steps) ?? [], warningSigns: parse(p.warning_signs), doNot: parse(p.do_not), sortOrder: p.sort_order })));
  }
  const [anyVaccine] = await db.select({ id: schema.vaccines.id }).from(schema.vaccines).where(eq(schema.vaccines.schoolId, schoolId)).limit(1);
  if (!anyVaccine) {
    const list = readSeed<{ name: string; disease: string | null; doses_required: number; interval_days: number | null; is_routine: number; is_active: number }[]>('vaccines.json');
    await db.insert(schema.vaccines).values(list.map((v) => ({ schoolId, name: v.name, disease: v.disease, dosesRequired: v.doses_required, intervalDays: v.interval_days, isRoutine: !!v.is_routine, isActive: !!v.is_active })));
  }
  const [anyKit] = await db.select({ id: schema.firstAidKits.id }).from(schema.firstAidKits).where(eq(schema.firstAidKits.schoolId, schoolId)).limit(1);
  if (!anyKit) {
    const kits = readSeed<{ name: string; location: string; custodian: string | null; is_active: number }[]>('first_aid_kits.json');
    const contents = readSeed<{ first_aid_kit_id: number; name: string; expected_qty: number; current_qty: number }[]>('first_aid_kit_items.json');
    // never checked yet: the seed file's check dates belong to the demo data
    const inserted = await db.insert(schema.firstAidKits).values(kits.map((k) => ({ schoolId, name: k.name, location: k.location, custodian: k.custodian, status: 'ok', isActive: !!k.is_active }))).returning();
    const rows = contents.flatMap((c) => (inserted[c.first_aid_kit_id - 1] ? [{ firstAidKitId: inserted[c.first_aid_kit_id - 1]!.id, name: c.name, expectedQty: c.expected_qty, currentQty: c.expected_qty }] : []));
    if (rows.length) await db.insert(schema.firstAidKitItems).values(rows);
  }
  const [anyWard] = await db.select({ id: schema.wards.id }).from(schema.wards).where(eq(schema.wards.schoolId, schoolId)).limit(1);
  if (!anyWard) {
    const wards = readSeed<{ name: string; gender: string; is_active: number }[]>('wards.json');
    const beds = readSeed<{ ward_id: number; label: string; is_active: number }[]>('beds.json');
    const inserted = await db.insert(schema.wards).values(wards.map((w) => ({ schoolId, name: w.name, gender: w.gender, isActive: !!w.is_active }))).returning();
    const rows = beds.flatMap((b) => (inserted[b.ward_id - 1] ? [{ schoolId, wardId: inserted[b.ward_id - 1]!.id, label: b.label, isActive: !!b.is_active }] : []));
    if (rows.length) await db.insert(schema.beds).values(rows);
  }

  return { schoolId };
}

/** Counts used by tests and the seed script's summary. */
export async function countRoles(db: Db, schoolId: number): Promise<number> {
  const rows = await db.select({ id: schema.roles.id }).from(schema.roles).where(and(eq(schema.roles.schoolId, schoolId), inArray(schema.roles.slug, DEFAULT_ROLES.map((r) => r.slug))));
  return rows.length;
}
