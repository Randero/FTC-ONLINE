import 'server-only';
import { and, asc, count, desc, eq, isNull, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { arms, emergencies, emergencyProtocols, firstAidKitItems, firstAidKits, firstAidRestocks, guardians, patientAllergies, patientConditions, patientMedications, patients, schoolClasses, users, visits } from '@/lib/db/schema';
import { ageLabel, fullName, groupLabelFor } from '@/lib/domain/patients/rules';
import { dialNumber, expiring, shortages, type parseEmergencyFilters } from '@/lib/domain/emergency/rules';
import type { Terms } from '@/lib/domain/terminology';
import { todayIso } from '@/lib/time';

export const EMERGENCY_PAGE_SIZE = 25;

export const listProtocols = (schoolId: number) => db.select().from(emergencyProtocols).where(eq(emergencyProtocols.schoolId, schoolId)).orderBy(asc(emergencyProtocols.sortOrder), asc(emergencyProtocols.id));

export async function getProtocol(schoolId: number, id: number) {
  const [row] = await db.select().from(emergencyProtocols).where(and(eq(emergencyProtocols.id, id), eq(emergencyProtocols.schoolId, schoolId))).limit(1);
  return row ?? null;
}

export async function listEmergencies(schoolId: number, f: ReturnType<typeof parseEmergencyFilters>, terms: Terms) {
  const where = and(eq(emergencies.schoolId, schoolId), isNull(emergencies.deletedAt), f.type ? eq(emergencies.eventType, f.type) : undefined);
  const base = () =>
    db
      .select({ e: emergencies, recorder: users.name, firstName: patients.firstName, lastName: patients.lastName, otherNames: patients.otherNames, patientType: patients.type, className: schoolClasses.name, armName: arms.name })
      .from(emergencies)
      .leftJoin(patients, eq(patients.id, emergencies.patientId))
      .leftJoin(schoolClasses, eq(schoolClasses.id, patients.schoolClassId))
      .leftJoin(arms, eq(arms.id, patients.armId))
      .leftJoin(users, eq(users.id, emergencies.recordedBy));
  const [rows, [total]] = await Promise.all([
    base().where(where).orderBy(desc(emergencies.occurredAt), desc(emergencies.id)).limit(EMERGENCY_PAGE_SIZE).offset((f.page - 1) * EMERGENCY_PAGE_SIZE),
    db.select({ n: count() }).from(emergencies).where(where),
  ]);
  const n = total?.n ?? 0;
  return {
    rows: rows.map((r) => ({ ...r.e, recorder: r.recorder, name: r.firstName ? fullName({ firstName: r.firstName, lastName: r.lastName!, otherNames: r.otherNames }) : null, group: r.firstName ? groupLabelFor(terms, { type: r.patientType!, className: r.className, armName: r.armName }) : null })),
    total: n,
    pageCount: Math.max(1, Math.ceil(n / EMERGENCY_PAGE_SIZE)),
  };
}

export async function getEmergency(schoolId: number, id: number, terms: Terms) {
  const [row] = await db
    .select({ e: emergencies, recorder: users.name, visitNo: visits.visitNo, firstName: patients.firstName, lastName: patients.lastName, otherNames: patients.otherNames, clinicNo: patients.clinicNo, patientType: patients.type, className: schoolClasses.name, armName: arms.name })
    .from(emergencies)
    .leftJoin(patients, eq(patients.id, emergencies.patientId))
    .leftJoin(schoolClasses, eq(schoolClasses.id, patients.schoolClassId))
    .leftJoin(arms, eq(arms.id, patients.armId))
    .leftJoin(users, eq(users.id, emergencies.recordedBy))
    .leftJoin(visits, eq(visits.id, emergencies.visitId))
    .where(and(eq(emergencies.id, id), eq(emergencies.schoolId, schoolId), isNull(emergencies.deletedAt)))
    .limit(1);
  if (!row) return null;
  const patient = row.e.patientId && row.firstName ? { id: row.e.patientId, name: fullName({ firstName: row.firstName, lastName: row.lastName!, otherNames: row.otherNames }), clinicNo: row.clinicNo!, group: groupLabelFor(terms, { type: row.patientType!, className: row.className, armName: row.armName }) } : null;
  const contacts = patient ? await db.select().from(guardians).where(and(eq(guardians.patientId, patient.id), isNull(guardians.deletedAt))).orderBy(desc(guardians.isPreferred), asc(guardians.id)).limit(2) : [];
  return { ...row.e, recorder: row.recorder, visitNo: row.visitNo, patient, contacts: contacts.map((g) => ({ ...g, tel: dialNumber(g.phone) })) };
}

/** Everything staff need in the first seconds: allergies, conditions, medicines and who to call. */
export async function emergencyCard(schoolId: number, patientId: number, terms: Terms) {
  const [p] = await db
    .select({ p: patients, className: schoolClasses.name, armName: arms.name })
    .from(patients)
    .leftJoin(schoolClasses, eq(schoolClasses.id, patients.schoolClassId))
    .leftJoin(arms, eq(arms.id, patients.armId))
    .where(and(eq(patients.id, patientId), eq(patients.schoolId, schoolId), isNull(patients.deletedAt)))
    .limit(1);
  if (!p) return null;
  const [allergies, conditions, medications, contacts] = await Promise.all([
    db.select().from(patientAllergies).where(and(eq(patientAllergies.patientId, patientId), isNull(patientAllergies.deletedAt))).orderBy(desc(patientAllergies.severity)),
    db.select().from(patientConditions).where(and(eq(patientConditions.patientId, patientId), isNull(patientConditions.deletedAt), eq(patientConditions.isActive, true))),
    db.select().from(patientMedications).where(and(eq(patientMedications.patientId, patientId), isNull(patientMedications.deletedAt), eq(patientMedications.isActive, true))),
    db.select().from(guardians).where(and(eq(guardians.patientId, patientId), isNull(guardians.deletedAt))).orderBy(desc(guardians.isPreferred), asc(guardians.id)),
  ]);
  return {
    id: p.p.id,
    name: fullName(p.p),
    class: groupLabelFor(terms, { type: p.p.type, className: p.className, armName: p.armName }),
    age: ageLabel(p.p.dateOfBirth, todayIso()),
    gender: p.p.gender ? p.p.gender.charAt(0).toUpperCase() + p.p.gender.slice(1) : '',
    bloodGroup: p.p.bloodGroup,
    genotype: p.p.genotype,
    weight: p.p.weightKg,
    allergies: allergies.map((a) => ({ name: a.allergen, severity: a.severity, reaction: a.reaction })),
    conditions: conditions.map((c) => ({ name: c.name, serious: c.isSerious })),
    medications: medications.map((m) => m.drugName),
    contacts: contacts.map((g) => ({ name: g.name, relationship: g.relationship, phone: g.phone, tel: dialNumber(g.phone), preferred: g.isPreferred })),
  };
}

export type EmergencyCard = NonNullable<Awaited<ReturnType<typeof emergencyCard>>>;

export async function listKits(schoolId: number) {
  const kits = await db.select().from(firstAidKits).where(and(eq(firstAidKits.schoolId, schoolId), eq(firstAidKits.isActive, true))).orderBy(asc(firstAidKits.name));
  const items = kits.length ? await db.select().from(firstAidKitItems).where(sql`${firstAidKitItems.firstAidKitId} in (${sql.join(kits.map((k) => sql`${k.id}`), sql`, `)})`) : [];
  const today = todayIso();
  return kits.map((k) => {
    const mine = items.filter((i) => i.firstAidKitId === k.id);
    return { ...k, itemCount: mine.length, short: shortages(mine), expiring: expiring(mine, today) };
  });
}

export async function getKit(schoolId: number, id: number) {
  const [kit] = await db.select().from(firstAidKits).where(and(eq(firstAidKits.id, id), eq(firstAidKits.schoolId, schoolId), eq(firstAidKits.isActive, true))).limit(1);
  if (!kit) return null;
  const [items, restocks] = await Promise.all([
    db.select().from(firstAidKitItems).where(eq(firstAidKitItems.firstAidKitId, id)).orderBy(asc(firstAidKitItems.id)),
    db.select({ r: firstAidRestocks, by: users.name }).from(firstAidRestocks).leftJoin(users, eq(users.id, firstAidRestocks.restockedBy)).where(eq(firstAidRestocks.firstAidKitId, id)).orderBy(desc(firstAidRestocks.restockedOn), desc(firstAidRestocks.id)).limit(8),
  ]);
  return { ...kit, items, restocks: restocks.map((x) => ({ ...x.r, by: x.by })) };
}
