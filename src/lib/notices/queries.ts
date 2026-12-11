import 'server-only';
import { and, asc, desc, eq, gte, isNull, lte, sql, type SQL } from 'drizzle-orm';
import { db } from '@/lib/db';
import { arms, beds, excuseSlips, houses, patients, schoolClasses, sickbayAdmissions, visits, wards } from '@/lib/db/schema';
import { groupLabelFor, fullName } from '@/lib/domain/patients/rules';
import type { Terms } from '@/lib/domain/terminology';

interface Scope { classId: number | null; houseId: number | null }

function scopeWhere(scope: Scope): SQL | undefined {
  if (scope.classId) return eq(patients.schoolClassId, scope.classId);
  if (scope.houseId) return eq(patients.houseId, scope.houseId);
  return undefined;
}

/**
 * Who in this teacher's list was seen at the clinic in the period, and how it ended. Counselling and reproductive-health
 * visits are never listed, and neither is anything clinical: only the outcome and any excuse slip in force today.
 */
export async function noticesFor(schoolId: number, scope: Scope, fromDate: string, today: string, terms: Terms) {
  const rows = await db
    .select({
      id: visits.id,
      arrivedAt: visits.arrivedAt,
      outcome: visits.outcome,
      patientId: patients.id,
      firstName: patients.firstName,
      lastName: patients.lastName,
      otherNames: patients.otherNames,
      type: patients.type,
      className: schoolClasses.name,
      armName: arms.name,
    })
    .from(visits)
    .innerJoin(patients, eq(patients.id, visits.patientId))
    .leftJoin(schoolClasses, eq(schoolClasses.id, patients.schoolClassId))
    .leftJoin(arms, eq(arms.id, patients.armId))
    .where(and(eq(visits.schoolId, schoolId), isNull(visits.deletedAt), isNull(visits.restrictedCategory), eq(visits.status, 'completed'), gte(sql`(${visits.arrivedAt} at time zone ${process.env.CLINIC_TIMEZONE || 'Africa/Lagos'})::date`, sql`${fromDate}::date`), scopeWhere(scope)))
    .orderBy(desc(visits.arrivedAt));
  if (rows.length === 0) return [];
  const slips = await db
    .select({ patientId: excuseSlips.patientId, type: excuseSlips.type, toDate: excuseSlips.toDate })
    .from(excuseSlips)
    .where(and(eq(excuseSlips.schoolId, schoolId), isNull(excuseSlips.deletedAt), lte(excuseSlips.fromDate, today), gte(excuseSlips.toDate, today)))
    .orderBy(asc(excuseSlips.toDate));
  const byPatient = new Map<number, { type: string; toDate: string }>();
  for (const s of slips) if (!byPatient.has(s.patientId)) byPatient.set(s.patientId, s);
  return rows.map((r) => ({ id: r.id, arrivedAt: r.arrivedAt, outcome: r.outcome, patientId: r.patientId, name: fullName(r), group: groupLabelFor(terms, { type: r.type, className: r.className, armName: r.armName }), slip: byPatient.get(r.patientId) ?? null }));
}

/** Who from this list is in the sick bay right now. */
export async function inSickBay(schoolId: number, scope: Scope, terms: Terms) {
  const rows = await db
    .select({ id: sickbayAdmissions.id, admittedAt: sickbayAdmissions.admittedAt, patientId: patients.id, firstName: patients.firstName, lastName: patients.lastName, otherNames: patients.otherNames, type: patients.type, className: schoolClasses.name, armName: arms.name, bed: beds.label, ward: wards.name })
    .from(sickbayAdmissions)
    .innerJoin(patients, eq(patients.id, sickbayAdmissions.patientId))
    .leftJoin(schoolClasses, eq(schoolClasses.id, patients.schoolClassId))
    .leftJoin(arms, eq(arms.id, patients.armId))
    .leftJoin(beds, eq(beds.id, sickbayAdmissions.bedId))
    .leftJoin(wards, eq(wards.id, beds.wardId))
    .where(and(eq(sickbayAdmissions.schoolId, schoolId), eq(sickbayAdmissions.status, 'admitted'), isNull(sickbayAdmissions.deletedAt), scopeWhere(scope)))
    .orderBy(asc(sickbayAdmissions.admittedAt));
  return rows.map((r) => ({ id: r.id, admittedAt: r.admittedAt, name: fullName(r), group: groupLabelFor(terms, { type: r.type, className: r.className, armName: r.armName }), bed: r.bed, ward: r.ward }));
}

/** The name of what a teacher's list covers, for the page heading. */
export async function scopeName(scope: Scope): Promise<string | null> {
  if (scope.classId) return (await db.select({ n: schoolClasses.name }).from(schoolClasses).where(eq(schoolClasses.id, scope.classId)).limit(1))[0]?.n ?? null;
  if (scope.houseId) return (await db.select({ n: houses.name }).from(houses).where(eq(houses.id, scope.houseId)).limit(1))[0]?.n ?? null;
  return null;
}
