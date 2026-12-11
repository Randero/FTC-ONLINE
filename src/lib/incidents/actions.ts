'use server';

import { and, eq, isNull } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { recordAudit } from '@/lib/audit';
import { requirePermission } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { guardians, incidents, parentContacts, patients, visits } from '@/lib/db/schema';
import { contactInputSchema, incidentInputSchema, notInFuture } from '@/lib/domain/incidents/rules';
import { fullName } from '@/lib/domain/patients/rules';
import { nextSequence } from '@/lib/patients/sequence';
import { clinicLocalToDate } from '@/lib/time';
import { getTerms } from '@/lib/terminology';
import { notFound } from 'next/navigation';

export interface IncidentFormState {
  errors?: Record<string, string>;
  message?: string;
  saved?: string;
}

const firstIssues = (issues: { path: PropertyKey[]; message: string }[]) => {
  const errors: Record<string, string> = {};
  for (const issue of issues) errors[String(issue.path[0])] ??= issue.message;
  return errors;
};
const formObject = (form: FormData) => Object.fromEntries([...form.entries()].filter(([k, v]) => typeof v === 'string' && !k.startsWith('$ACTION'))) as Record<string, string>;

async function requireFeature(feature: 'incidents' | 'contactLog', schoolId: number) {
  if (!(await getTerms(schoolId)).features[feature]) notFound();
}

export async function reportIncident(_prev: IncidentFormState, form: FormData): Promise<IncidentFormState> {
  const session = await requirePermission('incidents.manage');
  const schoolId = session.user.schoolId;
  await requireFeature('incidents', schoolId);
  const parsed = incidentInputSchema().safeParse(formObject(form));
  if (!parsed.success) return { errors: firstIssues(parsed.error.issues) };
  const d = parsed.data;
  const occurred = clinicLocalToDate(d.occurredAt);
  if (!occurred) return { errors: { occurredAt: 'Enter a valid date and time.' } };
  if (!notInFuture(occurred, new Date())) return { errors: { occurredAt: 'That time has not happened yet.' } };

  let patient = null;
  if (d.patientId) {
    [patient] = await db.select().from(patients).where(and(eq(patients.id, d.patientId), eq(patients.schoolId, schoolId), isNull(patients.deletedAt))).limit(1);
    if (!patient) return { errors: { patientId: 'Choose a patient from the list.' } };
  }
  if (d.visitId) {
    const [v] = await db.select({ patientId: visits.patientId }).from(visits).where(and(eq(visits.id, d.visitId), eq(visits.schoolId, schoolId), isNull(visits.deletedAt))).limit(1);
    if (!v || v.patientId !== patient?.id) return { errors: { visitId: 'That visit belongs to someone else.' } };
  }

  const now = new Date().toISOString();
  const created = await db.transaction(async (tx) => {
    const incidentNo = await nextSequence(tx, schoolId, 'incident_no', 'INC', 5);
    const [row] = await tx
      .insert(incidents)
      .values({ schoolId, incidentNo, patientId: patient?.id ?? null, visitId: d.visitId, occurredAt: occurred.toISOString(), type: d.type, location: d.location, activity: d.activity, severity: d.severity, description: d.description, witnesses: d.witnesses, actionTaken: d.actionTaken, reportedBy: session.user.id, createdAt: now, updatedAt: now })
      .returning({ id: incidents.id, incidentNo: incidents.incidentNo });
    return row!;
  });
  await recordAudit({ event: 'create', schoolId, userId: session.user.id, userName: session.user.name, type: 'incidents', id: created.id, patientId: patient?.id ?? null, description: `Reported incident ${created.incidentNo} (${d.type.replace('_', ' ')}, ${d.severity}) at ${d.location}${patient ? ` involving ${fullName(patient)}` : ''}` });
  revalidatePath('/clinic/incidents');
  redirect(`/clinic/incidents/${created.id}?done=saved`);
}

export async function logContact(_prev: IncidentFormState, form: FormData): Promise<IncidentFormState> {
  const session = await requirePermission('contacts.manage');
  const schoolId = session.user.schoolId;
  await requireFeature('contactLog', schoolId);
  const parsed = contactInputSchema().safeParse(formObject(form));
  if (!parsed.success) return { errors: firstIssues(parsed.error.issues) };
  const d = parsed.data;
  const at = d.contactedAt ? clinicLocalToDate(d.contactedAt) : new Date();
  if (!at) return { errors: { contactedAt: 'Enter a valid date and time.' } };
  if (!notInFuture(at, new Date())) return { errors: { contactedAt: 'That time has not happened yet.' } };

  const [patient] = await db.select().from(patients).where(and(eq(patients.id, d.patientId), eq(patients.schoolId, schoolId), isNull(patients.deletedAt))).limit(1);
  if (!patient) return { errors: { patientId: 'Choose a patient from the list.' } };
  if (d.guardianId) {
    const [g] = await db.select({ id: guardians.id }).from(guardians).where(and(eq(guardians.id, d.guardianId), eq(guardians.patientId, patient.id), isNull(guardians.deletedAt))).limit(1);
    if (!g) return { errors: { guardianId: 'That contact does not belong to this patient.' } };
  }
  const now = new Date().toISOString();
  const [row] = await db
    .insert(parentContacts)
    .values({ schoolId, patientId: patient.id, guardianId: d.guardianId, method: d.method, purpose: d.purpose, message: d.message, outcome: d.outcome, contactedBy: session.user.id, contactedAt: at.toISOString(), createdAt: now, updatedAt: now })
    .returning({ id: parentContacts.id });
  await recordAudit({ event: 'create', schoolId, userId: session.user.id, userName: session.user.name, type: 'parent_contacts', id: row!.id, patientId: patient.id, description: `Logged ${d.method.replace('_', ' ')} contact about ${fullName(patient)}${d.purpose ? `: ${d.purpose}` : ''}` });
  revalidatePath('/clinic/contacts');
  return { saved: `Contact about ${patient.firstName} logged.` };
}
