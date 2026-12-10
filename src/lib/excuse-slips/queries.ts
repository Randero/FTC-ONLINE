import 'server-only';
import { and, count, desc, eq, ilike, isNull, lte, gte, or, type SQL } from 'drizzle-orm';

import { db } from '@/lib/db';
import { arms, excuseSlips, houses, patients, roles, schoolClasses, users } from '@/lib/db/schema';
import { fullName, groupLabelFor, likePattern, searchWords } from '@/lib/domain/patients/rules';
import type { Terms } from '@/lib/domain/terminology';

export const SLIP_PAGE_SIZE = 30;

const base = () =>
  db
    .select({
      id: excuseSlips.id,
      slipNo: excuseSlips.slipNo,
      visitId: excuseSlips.visitId,
      type: excuseSlips.type,
      fromDate: excuseSlips.fromDate,
      toDate: excuseSlips.toDate,
      reason: excuseSlips.reason,
      createdAt: excuseSlips.createdAt,
      patientId: patients.id,
      firstName: patients.firstName,
      lastName: patients.lastName,
      otherNames: patients.otherNames,
      patientType: patients.type,
      admissionNo: patients.admissionNo,
      className: schoolClasses.name,
      armName: arms.name,
      houseName: houses.name,
      issuer: users.name,
      issuerRole: roles.name,
    })
    .from(excuseSlips)
    .innerJoin(patients, eq(patients.id, excuseSlips.patientId))
    .leftJoin(schoolClasses, eq(schoolClasses.id, patients.schoolClassId))
    .leftJoin(arms, eq(arms.id, patients.armId))
    .leftJoin(houses, eq(houses.id, patients.houseId))
    .leftJoin(users, eq(users.id, excuseSlips.issuedBy))
    .leftJoin(roles, eq(roles.id, users.roleId));

export async function listExcuseSlips(schoolId: number, opts: { current: boolean; q: string; page: number; today: string }, terms: Terms) {
  const conditions: SQL[] = [eq(excuseSlips.schoolId, schoolId), isNull(excuseSlips.deletedAt)];
  if (opts.current) conditions.push(lte(excuseSlips.fromDate, opts.today), gte(excuseSlips.toDate, opts.today));
  for (const word of searchWords(opts.q)) {
    const like = likePattern(word);
    conditions.push(or(ilike(patients.firstName, like), ilike(patients.lastName, like), ilike(patients.otherNames, like), ilike(patients.clinicNo, like), ilike(patients.admissionNo, like), ilike(excuseSlips.slipNo, like))!);
  }
  const where = and(...conditions);
  const [rows, [total]] = await Promise.all([
    base().where(where).orderBy(desc(excuseSlips.fromDate), desc(excuseSlips.id)).limit(SLIP_PAGE_SIZE).offset((opts.page - 1) * SLIP_PAGE_SIZE),
    db.select({ n: count() }).from(excuseSlips).innerJoin(patients, eq(patients.id, excuseSlips.patientId)).where(where),
  ]);
  const n = total?.n ?? 0;
  return {
    rows: rows.map((r) => ({ ...r, patientName: fullName(r), groupLabel: groupLabelFor(terms, { type: r.patientType, className: r.className, armName: r.armName }) })),
    total: n,
    pageCount: Math.max(1, Math.ceil(n / SLIP_PAGE_SIZE)),
  };
}

export async function getExcuseSlip(schoolId: number, id: number, terms: Terms) {
  const [r] = await base().where(and(eq(excuseSlips.id, id), eq(excuseSlips.schoolId, schoolId), isNull(excuseSlips.deletedAt))).limit(1);
  return r ? { ...r, patientName: fullName(r), groupLabel: groupLabelFor(terms, { type: r.patientType, className: r.className, armName: r.armName }) } : null;
}

/** Slips already issued for one visit, newest first (shown on the visit page). */
export async function slipsForVisit(schoolId: number, visitId: number) {
  return db
    .select({ id: excuseSlips.id, slipNo: excuseSlips.slipNo, type: excuseSlips.type, fromDate: excuseSlips.fromDate, toDate: excuseSlips.toDate })
    .from(excuseSlips)
    .where(and(eq(excuseSlips.schoolId, schoolId), eq(excuseSlips.visitId, visitId), isNull(excuseSlips.deletedAt)))
    .orderBy(desc(excuseSlips.id));
}

