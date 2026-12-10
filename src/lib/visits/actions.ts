'use server';

import { and, eq, inArray, isNull } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { alertEmergency } from './alerts';
import { redirect } from 'next/navigation';
import { recordAudit } from '@/lib/audit';
import { can, requirePermission, type StaffSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { patients, visits } from '@/lib/db/schema';
import { fullName } from '@/lib/domain/patients/rules';
import { canViewRestricted, isFrequentVisitor, OPEN_STATUSES, priorityInputSchema, visitInputSchema } from '@/lib/domain/visits/rules';
import { nextSequence } from '@/lib/patients/sequence';
import { getSettings } from '@/lib/settings';
import { clinicLocalToDate, todayIso } from '@/lib/time';
import { openVisitOf, termContaining } from './queries';

export interface VisitFormState {
  errors?: Record<string, string>;
  message?: string;
  values?: Record<string, string>;
}

function toValues(form: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [key, value] of form.entries()) if (typeof value === 'string' && !key.startsWith('$ACTION')) values[key] = value;
  return values;
}

const audit = (session: StaffSession, patientId: number, visitId: number, event: 'create' | 'update', description: string) =>
  recordAudit({ event, schoolId: session.user.schoolId, userId: session.user.id, userName: session.user.name, type: 'visits', id: visitId, patientId, description });

/** A visit of this school that the user may open, or redirect away (a restricted visit looks like it does not exist). */
async function ownVisit(session: StaffSession, id: number) {
  const [visit] = await db
    .select()
    .from(visits)
    .where(and(eq(visits.id, id), eq(visits.schoolId, session.user.schoolId), isNull(visits.deletedAt)))
    .limit(1);
  if (!visit) redirect('/clinic/queue');
  if (!canViewRestricted(visit.restrictedCategory, session.restrictedAccess)) redirect('/forbidden');
  return visit;
}

/** Signs a patient in. One open visit at a time; emergencies go straight to the visit page. */
export async function signInPatient(_previous: VisitFormState, form: FormData): Promise<VisitFormState> {
  const session = await requirePermission('visits.create');
  const schoolId = session.user.schoolId;
  const now = new Date();
  const values = toValues(form);
  // the arrival box is clinic time without a zone; turn it into the real moment before checking it
  const typedArrival = values.arrivedAt?.trim();
  const arrivalInstant = typedArrival ? clinicLocalToDate(typedArrival) : null;
  const parsed = visitInputSchema(now).safeParse({ ...values, arrivedAt: typedArrival ? (arrivalInstant?.toISOString() ?? 'invalid') : '' });
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) errors[String(issue.path[0])] ??= issue.message;
    return { errors, values };
  }
  const d = parsed.data;

  const [patient] = await db
    .select({ id: patients.id, status: patients.status, firstName: patients.firstName, lastName: patients.lastName, otherNames: patients.otherNames })
    .from(patients)
    .where(and(eq(patients.id, d.patientId), eq(patients.schoolId, schoolId), isNull(patients.deletedAt)))
    .limit(1);
  if (!patient) return { errors: { patientId: 'Choose the patient.' }, values };
  if (patient.status !== 'active') return { errors: { patientId: 'This patient is archived. Restore the record first.' }, values };
  if (d.restrictedCategory && !canViewRestricted(d.restrictedCategory, session.restrictedAccess)) {
    return { errors: { restrictedCategory: 'You are not named for this restricted category.' }, values };
  }

  const existing = await openVisitOf(schoolId, patient.id);
  if (existing) redirect(can(session, 'visits.view') ? `/clinic/visits/${existing.id}?already=1` : '/clinic/visits/new');

  const arrived = d.arrivedAt ? new Date(d.arrivedAt) : now;
  const term = await termContaining(schoolId, todayIso(arrived));
  const settings = await getSettings(schoolId);

  const created = await db.transaction(async (tx) => {
    const visitNo = await nextSequence(tx, schoolId, 'visit_no', 'V', 6);
    const [row] = await tx
      .insert(visits)
      .values({
        schoolId,
        visitNo,
        patientId: patient.id,
        academicSessionId: term?.academicSessionId ?? null,
        termId: term?.id ?? null,
        arrivedAt: arrived.toISOString(),
        sentBy: d.sentBy,
        sentByName: d.sentByName ?? null,
        priority: d.priority,
        status: 'waiting',
        complaint: d.complaint,
        complaintDetails: d.complaintDetails ?? null,
        restrictedCategory: d.restrictedCategory ?? null,
        createdBy: session.user.id,
      })
      .returning({ id: visits.id, visitNo: visits.visitNo });
    return row!;
  });

  await audit(session, patient.id, created.id, 'create', `Signed in ${fullName(patient)} (${created.visitNo}), ${d.priority}`);

  // "frequent visitor" notice for the nurse
  let frequent = '';
  if (term) {
    const rows = await db.select({ id: visits.id }).from(visits).where(and(eq(visits.schoolId, schoolId), eq(visits.patientId, patient.id), eq(visits.termId, term.id), isNull(visits.deletedAt)));
    if (isFrequentVisitor(rows.length, settings.frequent_visit_threshold)) frequent = `&frequent=${rows.length}`;
  }

  if (d.priority === 'emergency') {
    await alertEmergency({
      schoolId,
      visitId: created.id,
      patientId: patient.id,
      patientName: d.restrictedCategory ? undefined : fullName(patient),
      complaint: d.restrictedCategory ? 'details restricted' : d.complaint,
      senderId: session.user.id,
    });
  }

  revalidatePath('/clinic/queue');
  if (d.priority === 'emergency' && can(session, 'visits.view')) redirect(`/clinic/visits/${created.id}?emergency=1${frequent}`);
  if (can(session, 'visits.view')) redirect(`/clinic/queue?signedIn=${encodeURIComponent(patient.firstName)}${frequent}`);
  redirect(`/clinic/visits/new?signedIn=${encodeURIComponent(patient.firstName)}`);
}

/** The nurse calls a waiting patient to triage. Atomic, so two nurses cannot both take the same patient. */
export async function callVisit(id: number): Promise<void> {
  const session = await requirePermission('visits.triage');
  const visit = await ownVisit(session, id);
  const [called] = await db
    .update(visits)
    .set({ status: 'in_triage', calledAt: new Date().toISOString(), attendedBy: session.user.id, updatedAt: new Date().toISOString() })
    .where(and(eq(visits.id, id), eq(visits.status, 'waiting')))
    .returning({ id: visits.id });
  if (called) await audit(session, visit.patientId, id, 'update', `Called ${visit.visitNo} to triage`);
  revalidatePath('/clinic/queue');
  redirect(`/clinic/visits/${id}`);
}

export async function changePriority(id: number, form: FormData): Promise<void> {
  const session = await requirePermission('visits.triage');
  const visit = await ownVisit(session, id);
  const parsed = priorityInputSchema.safeParse({ priority: form.get('priority') });
  if (!parsed.success) redirect(`/clinic/visits/${id}`);
  if (parsed.data.priority !== visit.priority) {
    await db.update(visits).set({ priority: parsed.data.priority, updatedAt: new Date().toISOString() }).where(eq(visits.id, id));
    await audit(session, visit.patientId, id, 'update', `Changed priority of ${visit.visitNo} from ${visit.priority} to ${parsed.data.priority}`);
  }
  revalidatePath('/clinic/queue');
  redirect(`/clinic/visits/${id}`);
}

export async function cancelVisit(id: number, form: FormData): Promise<void> {
  const session = await requirePermission('visits.create');
  const visit = await ownVisit(session, id);
  const reason = String(form.get('reason') ?? '').trim().slice(0, 500) || 'Cancelled at sign-in';
  const [cancelled] = await db
    .update(visits)
    .set({ status: 'cancelled', outcomeNotes: reason, completedAt: new Date().toISOString(), updatedAt: new Date().toISOString() })
    .where(and(eq(visits.id, id), inArray(visits.status, [...OPEN_STATUSES])))
    .returning({ id: visits.id });
  if (cancelled) await audit(session, visit.patientId, id, 'update', `Cancelled ${visit.visitNo}: ${reason}`);
  revalidatePath('/clinic/queue');
  redirect(can(session, 'visits.view') ? '/clinic/queue?cancelled=1' : '/clinic/visits/new');
}
