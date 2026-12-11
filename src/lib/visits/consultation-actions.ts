'use server';

import { and, eq, isNull } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { recordAudit } from '@/lib/audit';
import { can, requirePermission, type StaffSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { clinicalNotes, diagnoses, rapidTests, sickbayAdmissions, treatments, visitDiagnoses, visits } from '@/lib/db/schema';
import {
  acceptsClinicalWork,
  amendInputSchema,
  canReview,
  canRunTest,
  diagnosisInputSchema,
  diagnosisType,
  noteInputSchema,
  noteKindFor,
  openedForConsultation,
  outcomeInputSchema,
  reviewInputSchema,
  testInputSchema,
  treatmentInputSchema,
} from '@/lib/domain/consultation/rules';
import { canViewRestricted } from '@/lib/domain/visits/rules';
import { getTerms } from '@/lib/terminology';
import { todayIso } from '@/lib/time';

export interface ConsultationFormState {
  errors?: Record<string, string>;
  values?: Record<string, string>;
}

const formValues = (form: FormData) => {
  const values: Record<string, string> = {};
  for (const [k, v] of form.entries()) if (typeof v === 'string' && !k.startsWith('$ACTION')) values[k] = v;
  return values;
};

function errorsOf(issues: { path: PropertyKey[]; message: string }[]) {
  const errors: Record<string, string> = {};
  for (const issue of issues) errors[String(issue.path[0] ?? 'form')] ??= issue.message;
  return errors;
}

/** A visit of this school that the user may open; anything else leaves the page. */
async function loadVisit(session: StaffSession, visitId: number) {
  const [visit] = await db
    .select()
    .from(visits)
    .where(and(eq(visits.id, visitId), eq(visits.schoolId, session.user.schoolId), isNull(visits.deletedAt)))
    .limit(1);
  if (!visit) redirect('/clinic/queue');
  if (!canViewRestricted(visit.restrictedCategory, session.restrictedAccess)) redirect('/forbidden');
  return visit;
}

type Visit = Awaited<ReturnType<typeof loadVisit>>;

/** Adding clinical work takes a waiting patient to the clinician and names who is attending. */
async function openForWork(session: StaffSession, visit: Visit) {
  const next = openedForConsultation({ status: visit.status, calledAt: visit.calledAt ? new Date(visit.calledAt) : null, attendedBy: visit.attendedBy }, session.user.id, new Date());
  if (next.status !== visit.status || next.attendedBy !== visit.attendedBy) {
    await db
      .update(visits)
      .set({ status: next.status, calledAt: next.calledAt ? next.calledAt.toISOString() : null, attendedBy: next.attendedBy, updatedAt: new Date().toISOString() })
      .where(eq(visits.id, visit.id));
  }
}

const closedMessage = 'This visit is already closed. Reopen it to add more.';

const audit = (session: StaffSession, visit: Visit, event: 'create' | 'update' | 'delete', type: string, id: number, description: string) =>
  recordAudit({ event, schoolId: session.user.schoolId, userId: session.user.id, userName: session.user.name, type, id, patientId: visit.patientId, description: `${description} (${visit.visitNo})` });

const done = (visitId: number, anchor: string, flag: string): never => {
  revalidatePath(`/clinic/visits/${visitId}`);
  return redirect(`/clinic/visits/${visitId}?done=${flag}#${anchor}`);
};

// ------------------------------------------------------------------- notes
export async function saveNote(visitId: number, _previous: ConsultationFormState, form: FormData): Promise<ConsultationFormState> {
  const session = await requirePermission('visits.consult');
  const visit = await loadVisit(session, visitId);
  const values = formValues(form);
  if (!acceptsClinicalWork(visit.status)) return { errors: { subjective: closedMessage }, values };
  const parsed = noteInputSchema.safeParse(values);
  if (!parsed.success) return { errors: errorsOf(parsed.error.issues), values };

  await openForWork(session, visit);
  const [note] = await db
    .insert(clinicalNotes)
    .values({ ...parsed.data, schoolId: session.user.schoolId, visitId, patientId: visit.patientId, kind: noteKindFor(session.role?.slug), authorId: session.user.id })
    .returning({ id: clinicalNotes.id });
  await audit(session, visit, 'create', 'clinical_notes', note!.id, 'Wrote a consultation note');
  return done(visitId, 'consultation', 'note');
}

/** A correction is a new note pointing at the original, which stays in the history marked as superseded. */
export async function amendNote(noteId: number, _previous: ConsultationFormState, form: FormData): Promise<ConsultationFormState> {
  const session = await requirePermission('visits.consult');
  const [note] = await db.select().from(clinicalNotes).where(and(eq(clinicalNotes.id, noteId), eq(clinicalNotes.schoolId, session.user.schoolId))).limit(1);
  if (!note) redirect('/clinic/queue');
  const visit = await loadVisit(session, note.visitId);
  const values = formValues(form);
  if (!acceptsClinicalWork(visit.status)) return { errors: { amendmentReason: closedMessage }, values };
  if (note.supersededAt) return { errors: { amendmentReason: 'This note was already amended. Amend the latest version.' }, values };
  const parsed = amendInputSchema.safeParse(values);
  if (!parsed.success) return { errors: errorsOf(parsed.error.issues), values };

  const now = new Date().toISOString();
  const created = await db.transaction(async (tx) => {
    // only one amendment can win if two people correct the same note at once
    const [claimed] = await tx.update(clinicalNotes).set({ supersededAt: now, updatedAt: now }).where(and(eq(clinicalNotes.id, noteId), isNull(clinicalNotes.supersededAt))).returning({ id: clinicalNotes.id });
    if (!claimed) return null;
    const { amendmentReason, ...fields } = parsed.data;
    const [row] = await tx
      .insert(clinicalNotes)
      .values({ ...fields, schoolId: session.user.schoolId, visitId: note.visitId, patientId: note.patientId, kind: noteKindFor(session.role?.slug), authorId: session.user.id, amendsNoteId: noteId, amendmentReason })
      .returning({ id: clinicalNotes.id });
    return row!;
  });
  if (!created) return { errors: { amendmentReason: 'This note was just amended by someone else. Reload and amend the latest version.' }, values };
  await audit(session, visit, 'create', 'clinical_notes', created.id, `Amended a consultation note: ${parsed.data.amendmentReason}`);
  return done(note.visitId, 'consultation', 'amended');
}

/** A doctor countersigns another person's note. */
export async function reviewNote(noteId: number, form: FormData): Promise<void> {
  const session = await requirePermission('visits.review');
  const [note] = await db.select().from(clinicalNotes).where(and(eq(clinicalNotes.id, noteId), eq(clinicalNotes.schoolId, session.user.schoolId))).limit(1);
  if (!note) redirect('/clinic/queue');
  const visit = await loadVisit(session, note.visitId);
  if (!canReview({ authorId: note.authorId, reviewedAt: note.reviewedAt }, session.user.id)) redirect(`/clinic/visits/${visit.id}#consultation`);
  const parsed = reviewInputSchema.safeParse({ reviewComment: form.get('reviewComment') });
  const now = new Date().toISOString();
  const [reviewed] = await db
    .update(clinicalNotes)
    .set({ reviewedBy: session.user.id, reviewedAt: now, reviewComment: parsed.success ? (parsed.data.reviewComment ?? null) : null, updatedAt: now })
    .where(and(eq(clinicalNotes.id, noteId), isNull(clinicalNotes.reviewedAt)))
    .returning({ id: clinicalNotes.id });
  if (reviewed) await audit(session, visit, 'update', 'clinical_notes', noteId, 'Reviewed and countersigned a note');
  done(visit.id, 'consultation', 'reviewed');
}

// --------------------------------------------------------------- diagnoses
export async function addDiagnosis(visitId: number, _previous: ConsultationFormState, form: FormData): Promise<ConsultationFormState> {
  const session = await requirePermission('visits.consult');
  const visit = await loadVisit(session, visitId);
  const values = formValues(form);
  if (!acceptsClinicalWork(visit.status)) return { errors: { diagnosisId: closedMessage }, values };
  const parsed = diagnosisInputSchema.safeParse(values);
  if (!parsed.success) return { errors: errorsOf(parsed.error.issues), values };
  const d = parsed.data;

  const [diagnosis] = await db.select().from(diagnoses).where(and(eq(diagnoses.id, d.diagnosisId), eq(diagnoses.schoolId, session.user.schoolId), eq(diagnoses.isActive, true))).limit(1);
  if (!diagnosis) return { errors: { diagnosisId: 'Choose a diagnosis from the list.' }, values };
  const existing = await db.select({ diagnosisId: visitDiagnoses.diagnosisId, type: visitDiagnoses.type }).from(visitDiagnoses).where(eq(visitDiagnoses.visitId, visitId));
  if (existing.some((e) => e.diagnosisId === diagnosis.id)) return { errors: { diagnosisId: 'That diagnosis is already on this visit.' }, values };

  await openForWork(session, visit);
  const [row] = await db
    .insert(visitDiagnoses)
    .values({ visitId, diagnosisId: diagnosis.id, type: diagnosisType(d.type, existing), notes: d.notes ?? null, createdBy: session.user.id })
    .returning({ id: visitDiagnoses.id });
  await audit(session, visit, 'create', 'visit_diagnoses', row!.id, `Added diagnosis ${diagnosis.name}`);
  return done(visitId, 'diagnosis', 'diagnosis');
}

export async function removeDiagnosis(visitDiagnosisId: number): Promise<void> {
  const session = await requirePermission('visits.consult');
  const [row] = await db
    .select({ vd: visitDiagnoses, name: diagnoses.name })
    .from(visitDiagnoses)
    .innerJoin(diagnoses, eq(diagnoses.id, visitDiagnoses.diagnosisId))
    .where(and(eq(visitDiagnoses.id, visitDiagnosisId), eq(diagnoses.schoolId, session.user.schoolId)))
    .limit(1);
  if (!row) redirect('/clinic/queue');
  const visit = await loadVisit(session, row.vd.visitId);
  if (!acceptsClinicalWork(visit.status)) redirect(`/clinic/visits/${visit.id}#diagnosis`);
  await db.delete(visitDiagnoses).where(eq(visitDiagnoses.id, visitDiagnosisId));
  await audit(session, visit, 'delete', 'visit_diagnoses', visitDiagnosisId, `Removed diagnosis ${row.name}`);
  done(visit.id, 'diagnosis', 'diagnosis-removed');
}

// ------------------------------------------------------------- rapid tests
export async function addTest(visitId: number, _previous: ConsultationFormState, form: FormData): Promise<ConsultationFormState> {
  const session = await requirePermission('visits.consult');
  const visit = await loadVisit(session, visitId);
  const values = formValues(form);
  if (!acceptsClinicalWork(visit.status)) return { errors: { test: closedMessage }, values };
  const parsed = testInputSchema.safeParse(values);
  if (!parsed.success) return { errors: errorsOf(parsed.error.issues), values };
  if (!canRunTest(parsed.data.test, session.restrictedAccess)) return { errors: { test: 'Pregnancy testing is restricted to staff named for reproductive health.' }, values };

  await openForWork(session, visit);
  const [row] = await db
    .insert(rapidTests)
    .values({ schoolId: session.user.schoolId, visitId, patientId: visit.patientId, test: parsed.data.test, result: parsed.data.result, resultValue: parsed.data.resultValue ?? null, notes: parsed.data.notes ?? null, performedBy: session.user.id, performedAt: new Date().toISOString() })
    .returning({ id: rapidTests.id });
  await audit(session, visit, 'create', 'rapid_tests', row!.id, `Recorded ${parsed.data.test} result: ${parsed.data.result}`);
  return done(visitId, 'tests', 'test');
}

// --------------------------------------------------------------- treatment
export async function addTreatment(visitId: number, _previous: ConsultationFormState, form: FormData): Promise<ConsultationFormState> {
  const session = await requirePermission('visits.consult');
  const visit = await loadVisit(session, visitId);
  const values = formValues(form);
  if (!acceptsClinicalWork(visit.status)) return { errors: { type: closedMessage }, values };
  const parsed = treatmentInputSchema.safeParse(values);
  if (!parsed.success) return { errors: errorsOf(parsed.error.issues), values };

  await openForWork(session, visit);
  const [row] = await db
    .insert(treatments)
    .values({ schoolId: session.user.schoolId, visitId, patientId: visit.patientId, type: parsed.data.type, description: parsed.data.description, givenBy: session.user.id, givenAt: new Date().toISOString() })
    .returning({ id: treatments.id });
  await audit(session, visit, 'create', 'treatments', row!.id, `Recorded treatment: ${parsed.data.description}`);
  return done(visitId, 'treatment', 'treatment');
}

// ----------------------------------------------------------------- outcome
export async function completeVisit(visitId: number, _previous: ConsultationFormState, form: FormData): Promise<ConsultationFormState> {
  const session = await requirePermission('visits.outcome');
  const visit = await loadVisit(session, visitId);
  const values = formValues(form);
  if (!acceptsClinicalWork(visit.status)) return { errors: { outcome: closedMessage }, values };
  const parsed = outcomeInputSchema(todayIso()).safeParse(values);
  if (!parsed.success) return { errors: errorsOf(parsed.error.issues), values };
  const d = parsed.data;

  const now = new Date().toISOString();
  await db
    .update(visits)
    .set({
      outcome: d.outcome,
      outcomeNotes: d.outcomeNotes ?? null,
      followUpDate: d.followUpDate ?? null,
      followUpNotes: d.followUpNotes ?? null,
      followUpDoneAt: null,
      status: 'completed',
      completedAt: now,
      attendedBy: visit.attendedBy ?? session.user.id,
      updatedAt: now,
    })
    .where(eq(visits.id, visitId));
  await audit(session, visit, 'update', 'visits', visitId, `Completed visit: ${d.outcome}${d.followUpDate ? `, review on ${d.followUpDate}` : ''}`);
  revalidatePath('/clinic/queue');
  // admitting someone carries straight on to choosing a bed
  if (d.outcome === 'admitted' && can(session, 'sickbay.manage') && (await getTerms(session.user.schoolId)).features.sickBay) {
    const [admission] = await db.select({ id: sickbayAdmissions.id }).from(sickbayAdmissions).where(and(eq(sickbayAdmissions.visitId, visitId), isNull(sickbayAdmissions.deletedAt))).limit(1);
    if (!admission) redirect(`/sick-bay/admit?visit=${visitId}`);
  }
  return done(visitId, 'outcome', 'completed');
}

export async function reopenVisit(visitId: number): Promise<void> {
  const session = await requirePermission('visits.consult');
  const visit = await loadVisit(session, visitId);
  if (visit.status !== 'completed') redirect(`/clinic/visits/${visitId}`);
  await db.update(visits).set({ status: 'with_clinician', completedAt: null, updatedAt: new Date().toISOString() }).where(eq(visits.id, visitId));
  await audit(session, visit, 'update', 'visits', visitId, 'Reopened the visit');
  revalidatePath('/clinic/queue');
  done(visitId, 'outcome', 'reopened');
}
