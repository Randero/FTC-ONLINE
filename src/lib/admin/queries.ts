import 'server-only';
import { and, asc, count, eq, isNotNull } from 'drizzle-orm';
import { db } from '@/lib/db';
import { arms, hostels, houses, patients, schools, schoolClasses } from '@/lib/db/schema';
import type { ListName } from '@/lib/domain/organisation/rules';

export async function getProfile(schoolId: number) {
  const [row] = await db.select().from(schools).where(eq(schools.id, schoolId)).limit(1);
  return row ?? null;
}

export interface ListEntry {
  id: number;
  name: string;
  isActive: boolean;
  /** how many records use this entry (an entry in use is retired, never deleted) */
  inUse: number;
  extra: { level?: number; colour?: string | null; gender?: string; capacity?: number | null };
}

/** How many people of this school use each entry of a list, by entry id. */
async function usage(schoolId: number, column: typeof patients.schoolClassId | typeof patients.armId | typeof patients.houseId | typeof patients.hostelId) {
  const rows = await db
    .select({ id: column, n: count() })
    .from(patients)
    .where(and(eq(patients.schoolId, schoolId), isNotNull(column)))
    .groupBy(column);
  return new Map(rows.map((r) => [r.id as number, r.n]));
}

/** One list of the organisation (groups, subgroups, houses or hostels) with how much each entry is used. */
export async function getList(schoolId: number, list: ListName): Promise<ListEntry[]> {
  switch (list) {
    case 'groups': {
      const [rows, used] = await Promise.all([
        db.select().from(schoolClasses).where(eq(schoolClasses.schoolId, schoolId)).orderBy(asc(schoolClasses.level), asc(schoolClasses.name)),
        usage(schoolId, patients.schoolClassId),
      ]);
      return rows.map((r) => ({ id: r.id, name: r.name, isActive: r.isActive, inUse: used.get(r.id) ?? 0, extra: { level: r.level } }));
    }
    case 'subgroups': {
      const [rows, used] = await Promise.all([db.select().from(arms).where(eq(arms.schoolId, schoolId)).orderBy(asc(arms.name)), usage(schoolId, patients.armId)]);
      return rows.map((r) => ({ id: r.id, name: r.name, isActive: r.isActive, inUse: used.get(r.id) ?? 0, extra: {} }));
    }
    case 'houses': {
      const [rows, used] = await Promise.all([db.select().from(houses).where(eq(houses.schoolId, schoolId)).orderBy(asc(houses.name)), usage(schoolId, patients.houseId)]);
      return rows.map((r) => ({ id: r.id, name: r.name, isActive: r.isActive, inUse: used.get(r.id) ?? 0, extra: { colour: r.colour } }));
    }
    case 'hostels': {
      const [rows, used] = await Promise.all([db.select().from(hostels).where(eq(hostels.schoolId, schoolId)).orderBy(asc(hostels.name)), usage(schoolId, patients.hostelId)]);
      return rows.map((r) => ({ id: r.id, name: r.name, isActive: r.isActive, inUse: used.get(r.id) ?? 0, extra: { gender: r.gender, capacity: r.capacity } }));
    }
  }
}
