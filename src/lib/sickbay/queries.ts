import 'server-only';
import { and, asc, count, desc, eq, gte, ilike, isNull, lte, or, sql, type SQL } from 'drizzle-orm';
import { db } from '@/lib/db';
import { arms, beds, houses, patients, schoolClasses, shiftHandovers, sickbayAdmissions, sickbayObservations, users, vitals, wards } from '@/lib/db/schema';
import { fullName, groupLabelFor, likePattern, searchWords } from '@/lib/domain/patients/rules';
import type { Terms } from '@/lib/domain/terminology';
import { hoursAdmitted, isLongStay, nextObservationDue } from '@/lib/domain/sickbay/rules';
import type { parseAdmissionFilters } from '@/lib/domain/sickbay/rules';

export const ADMISSION_PAGE_SIZE = 25;

const person = {
  patientId: patients.id,
  firstName: patients.firstName,
  lastName: patients.lastName,
  otherNames: patients.otherNames,
  patientType: patients.type,
  gender: patients.gender,
  className: schoolClasses.name,
  armName: arms.name,
};
type PersonRow = { firstName: string; lastName: string; otherNames: string | null; patientType: string; className: string | null; armName: string | null };
const who = (r: PersonRow, terms: Terms) => ({ name: fullName(r), group: groupLabelFor(terms, { type: r.patientType, className: r.className, armName: r.armName }) });

/** Beds that are switched on and have nobody in them, with their ward, in ward and bed order. */
export async function freeBeds(schoolId: number): Promise<{ id: number; label: string; ward: string; wardGender: string }[]> {
  const [all, taken] = await Promise.all([
    db
      .select({ id: beds.id, label: beds.label, ward: wards.name, wardGender: wards.gender })
      .from(beds)
      .innerJoin(wards, eq(wards.id, beds.wardId))
      .where(and(eq(beds.schoolId, schoolId), eq(beds.isActive, true), eq(wards.isActive, true)))
      .orderBy(asc(wards.name), asc(beds.label)),
    db.select({ id: sickbayAdmissions.bedId }).from(sickbayAdmissions).where(and(eq(sickbayAdmissions.schoolId, schoolId), eq(sickbayAdmissions.status, 'admitted'), isNull(sickbayAdmissions.deletedAt))),
  ]);
  const used = new Set(taken.map((t) => t.id));
  return all.filter((b) => !used.has(b.id));
}

export async function bedBoard(schoolId: number, terms: Terms, alertHours: number, now: Date) {
  const [bedRows, admitted, lastObs] = await Promise.all([
    db
      .select({ id: beds.id, label: beds.label, wardId: wards.id, ward: wards.name, wardGender: wards.gender })
      .from(beds)
      .innerJoin(wards, eq(wards.id, beds.wardId))
      .where(and(eq(beds.schoolId, schoolId), eq(beds.isActive, true), eq(wards.isActive, true)))
      .orderBy(asc(wards.name), asc(beds.label)),
    db
      .select({ a: sickbayAdmissions, ...person })
      .from(sickbayAdmissions)
      .innerJoin(patients, eq(patients.id, sickbayAdmissions.patientId))
      .leftJoin(schoolClasses, eq(schoolClasses.id, patients.schoolClassId))
      .leftJoin(arms, eq(arms.id, patients.armId))
      .where(and(eq(sickbayAdmissions.schoolId, schoolId), eq(sickbayAdmissions.status, 'admitted'), isNull(sickbayAdmissions.deletedAt)))
      .orderBy(asc(sickbayAdmissions.admittedAt)),
    db
      .select({ admissionId: sickbayObservations.sickbayAdmissionId, last: sql<string>`max(${sickbayObservations.observedAt})` })
      .from(sickbayObservations)
      .innerJoin(sickbayAdmissions, eq(sickbayAdmissions.id, sickbayObservations.sickbayAdmissionId))
      .where(and(eq(sickbayAdmissions.schoolId, schoolId), eq(sickbayAdmissions.status, 'admitted')))
      .groupBy(sickbayObservations.sickbayAdmissionId),
  ]);
  const last = new Map(lastObs.map((o) => [o.admissionId, o.last]));
  const cards = admitted.map(({ a, ...p }) => {
    const hours = hoursAdmitted(a.admittedAt, null, now);
    const due = nextObservationDue(a.status, a.admittedAt, last.get(a.id) ?? null, a.obsIntervalMinutes);
    return { id: a.id, bedId: a.bedId, admissionNo: a.admissionNo, reason: a.reason, admittedAt: a.admittedAt, hours, longStay: isLongStay(a.status, a.admittedAt, alertHours, now), due, overdue: due !== null && new Date(due) < now, ...who(p, terms), patientId: p.patientId, gender: p.gender };
  });
  const byBed = new Map(cards.filter((c) => c.bedId !== null).map((c) => [c.bedId as number, c]));
  const wardsOut: { id: number; name: string; gender: string; beds: { id: number; label: string; occupant: (typeof cards)[number] | null }[] }[] = [];
  for (const b of bedRows) {
    let w = wardsOut.find((x) => x.id === b.wardId);
    if (!w) wardsOut.push((w = { id: b.wardId, name: b.ward, gender: b.wardGender, beds: [] }));
    w.beds.push({ id: b.id, label: b.label, occupant: byBed.get(b.id) ?? null });
  }
  return {
    wards: wardsOut,
    unbedded: cards.filter((c) => c.bedId === null),
    stats: { beds: bedRows.length, occupied: bedRows.filter((b) => byBed.has(b.id)).length, long: cards.filter((c) => c.longStay).length, unbedded: cards.filter((c) => c.bedId === null).length, overdue: cards.filter((c) => c.overdue).length },
  };
}

export async function listAdmissions(schoolId: number, f: ReturnType<typeof parseAdmissionFilters>, terms: Terms) {
  const where: SQL[] = [eq(sickbayAdmissions.schoolId, schoolId), isNull(sickbayAdmissions.deletedAt)];
  if (f.status) where.push(eq(sickbayAdmissions.status, f.status));
  if (f.from) where.push(gte(sql`(${sickbayAdmissions.admittedAt} at time zone ${process.env.CLINIC_TIMEZONE || 'Africa/Lagos'})::date`, sql`${f.from}::date`));
  if (f.to) where.push(lte(sql`(${sickbayAdmissions.admittedAt} at time zone ${process.env.CLINIC_TIMEZONE || 'Africa/Lagos'})::date`, sql`${f.to}::date`));
  for (const w of searchWords(f.q)) {
    const like = likePattern(w);
    where.push(or(ilike(patients.firstName, like), ilike(patients.lastName, like), ilike(patients.otherNames, like), ilike(patients.clinicNo, like), ilike(patients.admissionNo, like), ilike(sickbayAdmissions.admissionNo, like))!);
  }
  const base = () => db.select({ a: sickbayAdmissions, bed: beds.label, ward: wards.name, by: users.name, ...person }).from(sickbayAdmissions).innerJoin(patients, eq(patients.id, sickbayAdmissions.patientId)).leftJoin(schoolClasses, eq(schoolClasses.id, patients.schoolClassId)).leftJoin(arms, eq(arms.id, patients.armId)).leftJoin(beds, eq(beds.id, sickbayAdmissions.bedId)).leftJoin(wards, eq(wards.id, beds.wardId)).leftJoin(users, eq(users.id, sickbayAdmissions.admittedBy));
  const [rows, [total]] = await Promise.all([
    base().where(and(...where)).orderBy(desc(sickbayAdmissions.admittedAt), desc(sickbayAdmissions.id)).limit(ADMISSION_PAGE_SIZE).offset((f.page - 1) * ADMISSION_PAGE_SIZE),
    db.select({ n: count() }).from(sickbayAdmissions).innerJoin(patients, eq(patients.id, sickbayAdmissions.patientId)).where(and(...where)),
  ]);
  const n = total?.n ?? 0;
  return { rows: rows.map(({ a, ...r }) => ({ ...a, bed: r.bed, ward: r.ward, by: r.by, patientId: r.patientId, ...who(r, terms) })), total: n, pageCount: Math.max(1, Math.ceil(n / ADMISSION_PAGE_SIZE)) };
}

export async function getAdmission(schoolId: number, id: number, terms: Terms) {
  const [row] = await db
    .select({ a: sickbayAdmissions, bed: beds.label, ward: wards.name, admitter: users.name, ...person, dateOfBirth: patients.dateOfBirth, clinicNo: patients.clinicNo })
    .from(sickbayAdmissions)
    .innerJoin(patients, eq(patients.id, sickbayAdmissions.patientId))
    .leftJoin(schoolClasses, eq(schoolClasses.id, patients.schoolClassId))
    .leftJoin(arms, eq(arms.id, patients.armId))
    .leftJoin(beds, eq(beds.id, sickbayAdmissions.bedId))
    .leftJoin(wards, eq(wards.id, beds.wardId))
    .leftJoin(users, eq(users.id, sickbayAdmissions.admittedBy))
    .where(and(eq(sickbayAdmissions.id, id), eq(sickbayAdmissions.schoolId, schoolId), isNull(sickbayAdmissions.deletedAt)))
    .limit(1);
  if (!row) return null;
  const { a, ...r } = row;
  const [observations, discharger] = await Promise.all([
    db
      .select({ o: sickbayObservations, v: vitals, by: users.name })
      .from(sickbayObservations)
      .leftJoin(vitals, eq(vitals.id, sickbayObservations.vitalId))
      .leftJoin(users, eq(users.id, sickbayObservations.recordedBy))
      .where(eq(sickbayObservations.sickbayAdmissionId, id))
      .orderBy(desc(sickbayObservations.observedAt), desc(sickbayObservations.id)),
    a.dischargedBy ? db.select({ name: users.name }).from(users).where(eq(users.id, a.dischargedBy)).limit(1) : Promise.resolve([]),
  ]);
  const n = (x: string | null) => (x === null ? null : Number(x));
  return {
    ...a,
    bedLabel: r.bed,
    ward: r.ward,
    admitter: r.admitter,
    discharger: discharger[0]?.name ?? null,
    patient: { id: r.patientId, clinicNo: r.clinicNo, dateOfBirth: r.dateOfBirth, ...who(r, terms) },
    observations: observations.map(({ o, v, by }) => ({
      id: o.id,
      observedAt: o.observedAt,
      meal: o.meal,
      fluidIntakeMl: o.fluidIntakeMl,
      urineOutputMl: o.urineOutputMl,
      notes: o.notes,
      by,
      vital: v ? { temperatureC: n(v.temperatureC), systolic: v.systolic, diastolic: v.diastolic, pulse: v.pulse, respRate: v.respRate, spo2: v.spo2, glucoseMgdl: n(v.glucoseMgdl), painScore: v.painScore, flags: (v.flags ?? {}) as Record<string, { message: string; level?: string }> } : null,
    })),
  };
}

/** The limited list for class teachers and house masters: who is in, since when, and nothing clinical. */
export async function sickBayStatus(schoolId: number, scope: { classId: number | null; houseId: number | null }, terms: Terms) {
  const where: SQL[] = [eq(sickbayAdmissions.schoolId, schoolId), eq(sickbayAdmissions.status, 'admitted'), isNull(sickbayAdmissions.deletedAt)];
  if (scope.classId) where.push(eq(patients.schoolClassId, scope.classId));
  else if (scope.houseId) where.push(eq(patients.houseId, scope.houseId));
  const rows = await db
    .select({ a: sickbayAdmissions, bed: beds.label, ward: wards.name, house: houses.name, ...person })
    .from(sickbayAdmissions)
    .innerJoin(patients, eq(patients.id, sickbayAdmissions.patientId))
    .leftJoin(schoolClasses, eq(schoolClasses.id, patients.schoolClassId))
    .leftJoin(arms, eq(arms.id, patients.armId))
    .leftJoin(houses, eq(houses.id, patients.houseId))
    .leftJoin(beds, eq(beds.id, sickbayAdmissions.bedId))
    .leftJoin(wards, eq(wards.id, beds.wardId))
    .where(and(...where))
    .orderBy(asc(sickbayAdmissions.admittedAt));
  return rows.map(({ a, ...r }) => ({ id: a.id, admittedAt: a.admittedAt, bed: r.bed, ward: r.ward, house: r.house, ...who(r, terms) }));
}

export async function handoverBoard(schoolId: number) {
  const [notes, admitted] = await Promise.all([
    db
      .select({ h: shiftHandovers, author: users.name })
      .from(shiftHandovers)
      .leftJoin(users, eq(users.id, shiftHandovers.fromUserId))
      .where(eq(shiftHandovers.schoolId, schoolId))
      .orderBy(desc(shiftHandovers.handoverAt))
      .limit(30),
    db
      .select({ a: sickbayAdmissions, bed: beds.label, ...person })
      .from(sickbayAdmissions)
      .innerJoin(patients, eq(patients.id, sickbayAdmissions.patientId))
      .leftJoin(schoolClasses, eq(schoolClasses.id, patients.schoolClassId))
      .leftJoin(arms, eq(arms.id, patients.armId))
      .leftJoin(beds, eq(beds.id, sickbayAdmissions.bedId))
      .where(and(eq(sickbayAdmissions.schoolId, schoolId), eq(sickbayAdmissions.status, 'admitted'), isNull(sickbayAdmissions.deletedAt)))
      .orderBy(asc(sickbayAdmissions.admittedAt)),
  ]);
  const acknowledgers = notes.map((n) => n.h.acknowledgedBy).filter((x): x is number => x !== null);
  const names = acknowledgers.length ? await db.select({ id: users.id, name: users.name }).from(users).where(or(...acknowledgers.map((id) => eq(users.id, id)))) : [];
  const nameOf = new Map(names.map((u) => [u.id, u.name]));
  return {
    handovers: notes.map(({ h, author }) => ({ ...h, author, acknowledger: h.acknowledgedBy ? (nameOf.get(h.acknowledgedBy) ?? null) : null })),
    admitted: admitted.map(({ a, ...r }) => ({ id: a.id, reason: a.reason, bed: r.bed, name: fullName(r) })),
  };
}
