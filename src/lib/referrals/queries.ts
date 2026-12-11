import 'server-only';
import { and, asc, count, desc, eq, ilike, inArray, isNull, or, sql, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { db } from '@/lib/db';
import { arms, clinicalNotes, diagnoses, dispensings, guardians, hospitals, items, patientAllergies, patientConditions, patients, referrals, schoolClasses, treatments, users, visitDiagnoses, visits, vitals } from '@/lib/db/schema';
import { fullName, groupLabelFor, likePattern, searchWords } from '@/lib/domain/patients/rules';
import { draftFindings, draftTreatment, OPEN_STATUSES, type parseHospitalFilters, type parseReferralFilters } from '@/lib/domain/referrals/rules';
import type { Terms } from '@/lib/domain/terminology';
import { displayName } from '@/lib/pharmacy/queries';

export const REFERRAL_PAGE_SIZE = 25;

const person = {
  patientId: patients.id,
  firstName: patients.firstName,
  lastName: patients.lastName,
  otherNames: patients.otherNames,
  patientType: patients.type,
  className: schoolClasses.name,
  armName: arms.name,
};
type PersonRow = { firstName: string; lastName: string; otherNames: string | null; patientType: string; className: string | null; armName: string | null };
const who = (r: PersonRow, terms: Terms) => ({ name: fullName(r), group: groupLabelFor(terms, { type: r.patientType, className: r.className, armName: r.armName }) });
const alive = (schoolId: number) => and(eq(referrals.schoolId, schoolId), isNull(referrals.deletedAt));

export async function listReferrals(schoolId: number, f: ReturnType<typeof parseReferralFilters>, terms: Terms) {
  const where: SQL[] = [eq(referrals.schoolId, schoolId), isNull(referrals.deletedAt)];
  if (f.status) where.push(eq(referrals.status, f.status));
  if (f.urgency) where.push(eq(referrals.urgency, f.urgency));
  if (f.hospital) where.push(eq(referrals.hospitalId, f.hospital));
  for (const w of searchWords(f.q)) {
    const like = likePattern(w);
    where.push(or(ilike(patients.firstName, like), ilike(patients.lastName, like), ilike(patients.otherNames, like), ilike(patients.clinicNo, like), ilike(patients.admissionNo, like), ilike(referrals.referralNo, like))!);
  }
  const [rows, [total], [open], hospitalOptions] = await Promise.all([
    db
      .select({ r: referrals, hospital: hospitals.name, ...person })
      .from(referrals)
      .innerJoin(patients, eq(patients.id, referrals.patientId))
      .innerJoin(hospitals, eq(hospitals.id, referrals.hospitalId))
      .leftJoin(schoolClasses, eq(schoolClasses.id, patients.schoolClassId))
      .leftJoin(arms, eq(arms.id, patients.armId))
      .where(and(...where))
      .orderBy(desc(referrals.referredAt), desc(referrals.id))
      .limit(REFERRAL_PAGE_SIZE)
      .offset((f.page - 1) * REFERRAL_PAGE_SIZE),
    db.select({ n: count() }).from(referrals).innerJoin(patients, eq(patients.id, referrals.patientId)).where(and(...where)),
    db.select({ n: count() }).from(referrals).where(and(alive(schoolId), inArray(referrals.status, [...OPEN_STATUSES]))),
    db.select({ id: hospitals.id, name: hospitals.name }).from(hospitals).where(eq(hospitals.schoolId, schoolId)).orderBy(asc(hospitals.name)),
  ]);
  const n = total?.n ?? 0;
  return {
    rows: rows.map(({ r, hospital, ...p }) => ({ ...r, hospital, patientId: p.patientId, ...who(p, terms) })),
    total: n,
    open: open?.n ?? 0,
    hospitalOptions,
    pageCount: Math.max(1, Math.ceil(n / REFERRAL_PAGE_SIZE)),
  };
}

export async function getReferral(schoolId: number, id: number, terms: Terms) {
  const escort = alias(users, 'escort');
  const referrer = alias(users, 'referrer');
  const notifier = alias(users, 'notifier');
  const [row] = await db
    .select({
      r: referrals,
      hospital: hospitals,
      referrer: referrer.name,
      escort: escort.name,
      notifier: notifier.name,
      ...person,
      dateOfBirth: patients.dateOfBirth,
      gender: patients.gender,
      clinicNo: patients.clinicNo,
      bloodGroup: patients.bloodGroup,
      genotype: patients.genotype,
      weightKg: patients.weightKg,
      visitNo: visits.visitNo,
    })
    .from(referrals)
    .innerJoin(patients, eq(patients.id, referrals.patientId))
    .innerJoin(hospitals, eq(hospitals.id, referrals.hospitalId))
    .leftJoin(schoolClasses, eq(schoolClasses.id, patients.schoolClassId))
    .leftJoin(arms, eq(arms.id, patients.armId))
    .leftJoin(referrer, eq(referrer.id, referrals.referredBy))
    .leftJoin(escort, eq(escort.id, referrals.escortUserId))
    .leftJoin(notifier, eq(notifier.id, referrals.parentNotifiedBy))
    .leftJoin(visits, eq(visits.id, referrals.visitId))
    .where(and(eq(referrals.id, id), alive(schoolId)))
    .limit(1);
  if (!row) return null;
  const [contacts, allergies, conditions] = await Promise.all([
    db.select().from(guardians).where(and(eq(guardians.patientId, row.patientId), isNull(guardians.deletedAt))).orderBy(desc(guardians.isPreferred), asc(guardians.id)).limit(2),
    db.select().from(patientAllergies).where(and(eq(patientAllergies.patientId, row.patientId), isNull(patientAllergies.deletedAt))).orderBy(desc(patientAllergies.severity)),
    db.select().from(patientConditions).where(and(eq(patientConditions.patientId, row.patientId), isNull(patientConditions.deletedAt), eq(patientConditions.isActive, true))),
  ]);
  return {
    ...row.r,
    hospital: row.hospital,
    referrer: row.referrer,
    escort: row.escort,
    notifier: row.notifier,
    visitNo: row.visitNo,
    patient: {
      id: row.patientId,
      ...who(row, terms),
      clinicNo: row.clinicNo,
      dateOfBirth: row.dateOfBirth,
      gender: row.gender,
      bloodGroup: row.bloodGroup,
      genotype: row.genotype,
      weightKg: row.weightKg,
    },
    guardians: contacts,
    allergies,
    conditions,
  };
}

/** What a new referral from a visit starts with: the reason, the findings and the treatment already given. */
export async function referralPrefill(schoolId: number, visitId: number) {
  const [primary, [note], [vital], given, drugs, [visit]] = await Promise.all([
    db
      .select({ name: diagnoses.name })
      .from(visitDiagnoses)
      .innerJoin(diagnoses, eq(diagnoses.id, visitDiagnoses.diagnosisId))
      .where(and(eq(visitDiagnoses.visitId, visitId), eq(visitDiagnoses.type, 'primary')))
      .limit(1),
    db.select().from(clinicalNotes).where(and(eq(clinicalNotes.visitId, visitId), isNull(clinicalNotes.supersededAt))).orderBy(desc(clinicalNotes.id)).limit(1),
    db.select().from(vitals).where(eq(vitals.visitId, visitId)).orderBy(desc(vitals.recordedAt), desc(vitals.id)).limit(1),
    db.select({ description: treatments.description }).from(treatments).where(eq(treatments.visitId, visitId)).orderBy(asc(treatments.id)),
    db
      .select({ genericName: items.genericName, brandName: items.brandName, form: items.form, strength: items.strength })
      .from(dispensings)
      .innerJoin(items, eq(items.id, dispensings.itemId))
      .where(and(eq(dispensings.visitId, visitId), eq(dispensings.schoolId, schoolId))),
    db.select({ complaint: visits.complaint }).from(visits).where(eq(visits.id, visitId)).limit(1),
  ]);
  const diagnosis = primary[0]?.name;
  const complaint = visit?.complaint ?? '';
  return {
    reason: diagnosis ? `${diagnosis} (${complaint})`.trim() : complaint,
    findings: draftFindings(vital ?? null, note ?? null),
    given: draftTreatment(given.map((g) => g.description), drugs.map((d) => displayName(d))),
  };
}

export async function listHospitals(schoolId: number, f: ReturnType<typeof parseHospitalFilters>) {
  const where: SQL[] = [eq(hospitals.schoolId, schoolId)];
  if (f.type) where.push(eq(hospitals.type, f.type));
  if (f.q) where.push(or(ilike(hospitals.name, likePattern(f.q)), ilike(hospitals.specialties, likePattern(f.q)))!);
  return db
    .select({ h: hospitals, referrals: sql<number>`(select count(*)::int from referrals r where r.hospital_id = ${hospitals.id} and r.deleted_at is null)` })
    .from(hospitals)
    .where(and(...where))
    .orderBy(sql`${hospitals.distanceKm} asc nulls last`, asc(hospitals.name))
    .then((rows) => rows.map((r) => ({ ...r.h, referrals: r.referrals })));
}

export async function activeHospitals(schoolId: number) {
  return db.select().from(hospitals).where(and(eq(hospitals.schoolId, schoolId), eq(hospitals.isActive, true))).orderBy(sql`${hospitals.distanceKm} asc nulls last`, asc(hospitals.name));
}

export async function activeStaff(schoolId: number) {
  return db.select({ id: users.id, name: users.name }).from(users).where(and(eq(users.schoolId, schoolId), eq(users.status, 'active'))).orderBy(asc(users.name));
}
