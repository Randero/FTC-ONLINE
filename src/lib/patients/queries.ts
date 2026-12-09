import 'server-only';
import { and, asc, count, desc, eq, ilike, isNull, ne, or, type SQL } from 'drizzle-orm';
import { db } from '@/lib/db';
import { academicSessions, arms, guardians, hostels, houses, patients, schoolClasses } from '@/lib/db/schema';
import { likePattern, searchWords } from '@/lib/domain/patients/rules';

export const PAGE_SIZE = 25;

export interface PatientFilters {
  q?: string;
  class?: number;
  arm?: number;
  house?: number;
  hostel?: number;
  gender?: string;
  residence?: string;
  type?: string;
  status: 'active' | 'archived' | 'all';
  alert?: boolean;
  page: number;
}

const num = (v: string | undefined) => (v && /^\d+$/.test(v) ? Number(v) : undefined);
const oneOf = <T extends string>(v: string | undefined, allowed: readonly T[]): T | undefined => allowed.find((a) => a === v);

/** Reads the address-bar filters, ignoring anything that is not a valid value. */
export function parseFilters(raw: Record<string, string | string[] | undefined>): PatientFilters {
  const get = (k: string) => (Array.isArray(raw[k]) ? raw[k]![0] : (raw[k] as string | undefined));
  return {
    q: get('q')?.trim() || undefined,
    class: num(get('class')),
    arm: num(get('arm')),
    house: num(get('house')),
    hostel: num(get('hostel')),
    gender: oneOf(get('gender'), ['male', 'female'] as const),
    residence: oneOf(get('residence'), ['boarding', 'day'] as const),
    type: oneOf(get('type'), ['student', 'staff'] as const),
    status: oneOf(get('status'), ['active', 'archived', 'all'] as const) ?? 'active',
    alert: get('alert') === '1',
    page: Math.max(1, num(get('page')) ?? 1),
  };
}

function whereFor(schoolId: number, f: PatientFilters): SQL | undefined {
  const conditions: (SQL | undefined)[] = [eq(patients.schoolId, schoolId), isNull(patients.deletedAt)];
  // every typed word must match the name, clinic number or admission/staff number
  for (const word of searchWords(f.q)) {
    const like = likePattern(word);
    conditions.push(
      or(
        ilike(patients.firstName, like),
        ilike(patients.lastName, like),
        ilike(patients.otherNames, like),
        ilike(patients.clinicNo, like),
        ilike(patients.admissionNo, like),
        ilike(patients.staffNo, like),
      ),
    );
  }
  if (f.class) conditions.push(eq(patients.schoolClassId, f.class));
  if (f.arm) conditions.push(eq(patients.armId, f.arm));
  if (f.house) conditions.push(eq(patients.houseId, f.house));
  if (f.hostel) conditions.push(eq(patients.hostelId, f.hostel));
  if (f.gender) conditions.push(eq(patients.gender, f.gender));
  if (f.residence) conditions.push(eq(patients.residence, f.residence));
  if (f.type) conditions.push(eq(patients.type, f.type));
  if (f.status === 'active') conditions.push(eq(patients.status, 'active'));
  if (f.status === 'archived') conditions.push(ne(patients.status, 'active'));
  if (f.alert) conditions.push(eq(patients.hasAlert, true));
  return and(...conditions);
}

export async function listPatients(schoolId: number, filters: PatientFilters) {
  const where = whereFor(schoolId, filters);
  const [rows, [total]] = await Promise.all([
    db
      .select({
        id: patients.id,
        clinicNo: patients.clinicNo,
        type: patients.type,
        admissionNo: patients.admissionNo,
        staffNo: patients.staffNo,
        firstName: patients.firstName,
        lastName: patients.lastName,
        otherNames: patients.otherNames,
        gender: patients.gender,
        dateOfBirth: patients.dateOfBirth,
        residence: patients.residence,
        hasAlert: patients.hasAlert,
        status: patients.status,
        className: schoolClasses.name,
        armName: arms.name,
        houseName: houses.name,
        hostelName: hostels.name,
      })
      .from(patients)
      .leftJoin(schoolClasses, eq(schoolClasses.id, patients.schoolClassId))
      .leftJoin(arms, eq(arms.id, patients.armId))
      .leftJoin(houses, eq(houses.id, patients.houseId))
      .leftJoin(hostels, eq(hostels.id, patients.hostelId))
      .where(where)
      .orderBy(asc(patients.lastName), asc(patients.firstName), asc(patients.id))
      .limit(PAGE_SIZE)
      .offset((filters.page - 1) * PAGE_SIZE),
    db.select({ n: count() }).from(patients).where(where),
  ]);
  return { rows, total: total?.n ?? 0, pageCount: Math.max(1, Math.ceil((total?.n ?? 0) / PAGE_SIZE)) };
}

/** Register totals shown above the list. */
export async function patientTotals(schoolId: number) {
  const base = and(eq(patients.schoolId, schoolId), isNull(patients.deletedAt));
  const [[active], [archived], [alerts]] = await Promise.all([
    db.select({ n: count() }).from(patients).where(and(base, eq(patients.status, 'active'))),
    db.select({ n: count() }).from(patients).where(and(base, ne(patients.status, 'active'))),
    db.select({ n: count() }).from(patients).where(and(base, eq(patients.status, 'active'), eq(patients.hasAlert, true))),
  ]);
  return { active: active?.n ?? 0, archived: archived?.n ?? 0, alerts: alerts?.n ?? 0 };
}

/** One patient of this school with the names of their class, arm, house and hostel; null when not found. */
export async function getPatient(schoolId: number, id: number) {
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  const [row] = await db
    .select({
      patient: patients,
      className: schoolClasses.name,
      armName: arms.name,
      houseName: houses.name,
      hostelName: hostels.name,
      admissionSession: academicSessions.name,
    })
    .from(patients)
    .leftJoin(schoolClasses, eq(schoolClasses.id, patients.schoolClassId))
    .leftJoin(arms, eq(arms.id, patients.armId))
    .leftJoin(houses, eq(houses.id, patients.houseId))
    .leftJoin(hostels, eq(hostels.id, patients.hostelId))
    .leftJoin(academicSessions, eq(academicSessions.id, patients.admissionSessionId))
    .where(and(eq(patients.id, id), eq(patients.schoolId, schoolId), isNull(patients.deletedAt)))
    .limit(1);
  if (!row) return null;
  const guardianRows = await db
    .select()
    .from(guardians)
    .where(and(eq(guardians.patientId, id), isNull(guardians.deletedAt)))
    .orderBy(desc(guardians.isPreferred), asc(guardians.id));
  return { ...row, guardians: guardianRows };
}

/** The choices on the register and filter forms. */
export async function getPatientLookups(schoolId: number) {
  const [classes, armList, houseList, hostelList, sessions] = await Promise.all([
    db.select({ id: schoolClasses.id, name: schoolClasses.name, isActive: schoolClasses.isActive }).from(schoolClasses).where(eq(schoolClasses.schoolId, schoolId)).orderBy(asc(schoolClasses.level), asc(schoolClasses.name)),
    db.select({ id: arms.id, name: arms.name, isActive: arms.isActive }).from(arms).where(eq(arms.schoolId, schoolId)).orderBy(asc(arms.name)),
    db.select({ id: houses.id, name: houses.name, isActive: houses.isActive }).from(houses).where(eq(houses.schoolId, schoolId)).orderBy(asc(houses.name)),
    db.select({ id: hostels.id, name: hostels.name, isActive: hostels.isActive }).from(hostels).where(eq(hostels.schoolId, schoolId)).orderBy(asc(hostels.name)),
    db.select({ id: academicSessions.id, name: academicSessions.name }).from(academicSessions).where(eq(academicSessions.schoolId, schoolId)).orderBy(desc(academicSessions.name)),
  ]);
  return { classes, arms: armList, houses: houseList, hostels: hostelList, sessions };
}
