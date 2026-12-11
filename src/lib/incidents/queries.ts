import 'server-only';
import { and, count, desc, eq, ilike, isNull, or, type SQL } from 'drizzle-orm';
import { db } from '@/lib/db';
import { guardians, incidents, parentContacts, patients, users } from '@/lib/db/schema';
import { fullName, likePattern } from '@/lib/domain/patients/rules';
import type { parseContactFilters, parseIncidentFilters } from '@/lib/domain/incidents/rules';

export const INCIDENT_PAGE_SIZE = 25;
export const CONTACT_PAGE_SIZE = 30;

export async function listIncidents(schoolId: number, f: ReturnType<typeof parseIncidentFilters>) {
  const where: SQL[] = [eq(incidents.schoolId, schoolId), isNull(incidents.deletedAt)];
  if (f.type) where.push(eq(incidents.type, f.type));
  if (f.severity) where.push(eq(incidents.severity, f.severity));
  if (f.location) where.push(ilike(incidents.location, likePattern(f.location)));
  const [rows, total] = await Promise.all([
    db
      .select({ i: incidents, patient: patients, reporter: users.name })
      .from(incidents)
      .leftJoin(patients, eq(patients.id, incidents.patientId))
      .leftJoin(users, eq(users.id, incidents.reportedBy))
      .where(and(...where))
      .orderBy(desc(incidents.occurredAt), desc(incidents.id))
      .limit(INCIDENT_PAGE_SIZE)
      .offset((f.page - 1) * INCIDENT_PAGE_SIZE),
    db.select({ n: count() }).from(incidents).where(and(...where)),
  ]);
  const n = total[0]?.n ?? 0;
  return { rows: rows.map((r) => ({ ...r.i, patientName: r.patient ? fullName(r.patient) : null, clinicNo: r.patient?.clinicNo ?? null, reporter: r.reporter })), total: n, pageCount: Math.max(1, Math.ceil(n / INCIDENT_PAGE_SIZE)) };
}

export async function getIncident(schoolId: number, id: number) {
  const [row] = await db
    .select({ i: incidents, patient: patients, reporter: users.name })
    .from(incidents)
    .leftJoin(patients, eq(patients.id, incidents.patientId))
    .leftJoin(users, eq(users.id, incidents.reportedBy))
    .where(and(eq(incidents.id, id), eq(incidents.schoolId, schoolId), isNull(incidents.deletedAt)))
    .limit(1);
  return row ? { ...row.i, patient: row.patient, reporter: row.reporter } : null;
}

export async function listContacts(schoolId: number, f: ReturnType<typeof parseContactFilters>) {
  const where: SQL[] = [eq(parentContacts.schoolId, schoolId)];
  if (f.method) where.push(eq(parentContacts.method, f.method));
  for (const w of f.q.split(/\s+/).filter(Boolean).slice(0, 4)) {
    const like = likePattern(w);
    where.push(or(ilike(patients.firstName, like), ilike(patients.lastName, like), ilike(patients.clinicNo, like))!);
  }
  const [rows, total] = await Promise.all([
    db
      .select({ c: parentContacts, patient: patients, guardian: guardians.name, by: users.name })
      .from(parentContacts)
      .innerJoin(patients, eq(patients.id, parentContacts.patientId))
      .leftJoin(guardians, eq(guardians.id, parentContacts.guardianId))
      .leftJoin(users, eq(users.id, parentContacts.contactedBy))
      .where(and(...where))
      .orderBy(desc(parentContacts.contactedAt), desc(parentContacts.id))
      .limit(CONTACT_PAGE_SIZE)
      .offset((f.page - 1) * CONTACT_PAGE_SIZE),
    db.select({ n: count() }).from(parentContacts).innerJoin(patients, eq(patients.id, parentContacts.patientId)).where(and(...where)),
  ]);
  const n = total[0]?.n ?? 0;
  return { rows: rows.map((r) => ({ ...r.c, patientName: fullName(r.patient), clinicNo: r.patient.clinicNo, guardian: r.guardian, by: r.by })), total: n, pageCount: Math.max(1, Math.ceil(n / CONTACT_PAGE_SIZE)) };
}

/** The guardians of one patient, for the "who was reached" choice. */
export async function guardiansOf(patientId: number): Promise<{ id: number; name: string; relationship: string | null; phone: string | null }[]> {
  return db.select({ id: guardians.id, name: guardians.name, relationship: guardians.relationship, phone: guardians.phone }).from(guardians).where(and(eq(guardians.patientId, patientId), isNull(guardians.deletedAt))).orderBy(desc(guardians.isPreferred), guardians.id);
}
