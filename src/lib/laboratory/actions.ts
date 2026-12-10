'use server';

import { and, eq, inArray, isNull } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { recordAudit } from '@/lib/audit';
import { requireLaboratory } from '@/lib/laboratory/access';
import { db } from '@/lib/db';
import { labRequestItems, labRequests, labTests, patients, visits } from '@/lib/db/schema';
import { interpretResult, isAbnormalFlag, isOpenStatus, parseLabRequestForm, parseResultsForm, resultProblem, statusAfterResults } from '@/lib/domain/laboratory/rules';
import { fullName } from '@/lib/domain/patients/rules';
import { nextSequence } from '@/lib/patients/sequence';
import { alertLabCompleted, alertLabOrdered } from './alerts';

export interface LabFormState {
  errors?: Record<string, string>;
  message?: string;
  saved?: string;
}

const firstIssues = (issues: { path: PropertyKey[]; message: string }[]) => {
  const errors: Record<string, string> = {};
  for (const issue of issues) errors[String(issue.path[0])] ??= issue.message;
  return errors;
};

export async function createLabRequest(_previous: LabFormState, form: FormData): Promise<LabFormState> {
  const session = await requireLaboratory('lab.request');
  const schoolId = session.user.schoolId;
  const parsed = parseLabRequestForm(form);
  if (!parsed.success) return { errors: firstIssues(parsed.error.issues) };
  const d = parsed.data;

  const [patient] = await db.select().from(patients).where(and(eq(patients.id, d.patientId), eq(patients.schoolId, schoolId), isNull(patients.deletedAt))).limit(1);
  if (!patient) return { errors: { patientId: 'Choose the patient.' } };
  if (d.visitId) {
    const [visit] = await db.select({ patientId: visits.patientId }).from(visits).where(and(eq(visits.id, d.visitId), eq(visits.schoolId, schoolId), isNull(visits.deletedAt))).limit(1);
    if (!visit || visit.patientId !== patient.id) return { errors: { visitId: 'That visit belongs to someone else.' } };
  }
  const valid = await db.select({ id: labTests.id }).from(labTests).where(and(eq(labTests.schoolId, schoolId), eq(labTests.isActive, true), inArray(labTests.id, d.tests)));
  if (valid.length !== d.tests.length) return { errors: { tests: 'One of the tests is no longer available. Reload and choose again.' } };

  const now = new Date().toISOString();
  const created = await db.transaction(async (tx) => {
    const requestNo = await nextSequence(tx, schoolId, 'lab_no', `LAB-${String(new Date().getFullYear()).slice(2)}`, 5);
    const [request] = await tx
      .insert(labRequests)
      .values({ schoolId, requestNo, patientId: patient.id, visitId: d.visitId ?? null, requestedBy: session.user.id, priority: d.priority, clinicalNotes: d.clinicalNotes ?? null, status: 'requested', requestedAt: now, createdAt: now, updatedAt: now })
      .returning({ id: labRequests.id, requestNo: labRequests.requestNo });
    await tx.insert(labRequestItems).values(d.tests.map((labTestId) => ({ labRequestId: request!.id, labTestId, createdAt: now, updatedAt: now })));
    return request!;
  });

  await recordAudit({ event: 'create', schoolId, userId: session.user.id, userName: session.user.name, type: 'lab_requests', id: created.id, patientId: patient.id, description: `Requested ${d.tests.length} laboratory test(s) for ${fullName(patient)} (${created.requestNo})` });
  await alertLabOrdered({ schoolId, requestId: created.id, requestNo: created.requestNo, patientId: patient.id, patientName: fullName(patient), senderId: session.user.id, urgent: d.priority === 'urgent', testCount: d.tests.length });
  revalidatePath('/laboratory');
  redirect(`/laboratory/${created.id}?done=created`);
}

async function loadRequest(schoolId: number, id: number) {
  const [row] = await db
    .select({ request: labRequests, patient: patients })
    .from(labRequests)
    .innerJoin(patients, eq(patients.id, labRequests.patientId))
    .where(and(eq(labRequests.id, id), eq(labRequests.schoolId, schoolId), isNull(labRequests.deletedAt)))
    .limit(1);
  return row ?? null;
}

export async function collectSample(id: number): Promise<void> {
  const session = await requireLaboratory('lab.result');
  const row = await loadRequest(session.user.schoolId, id);
  if (!row || row.request.status !== 'requested') redirect(`/laboratory/${id}`);
  const now = new Date().toISOString();
  await db.update(labRequests).set({ status: 'collected', collectedAt: now, collectedBy: session.user.id, updatedAt: now }).where(eq(labRequests.id, id));
  await recordAudit({ event: 'update', schoolId: session.user.schoolId, userId: session.user.id, userName: session.user.name, type: 'lab_requests', id, patientId: row.patient.id, description: `Sample collected for ${row.request.requestNo}` });
  revalidatePath('/laboratory');
  redirect(`/laboratory/${id}?done=collected`);
}

export async function saveResults(id: number, _previous: LabFormState, form: FormData): Promise<LabFormState> {
  const session = await requireLaboratory('lab.result');
  const schoolId = session.user.schoolId;
  const row = await loadRequest(schoolId, id);
  if (!row) redirect('/laboratory');
  if (row.request.status === 'cancelled') return { message: 'This request was cancelled. Results cannot be entered.' };

  const items = await db
    .select({ item: labRequestItems, test: labTests })
    .from(labRequestItems)
    .innerJoin(labTests, eq(labTests.id, labRequestItems.labTestId))
    .where(eq(labRequestItems.labRequestId, id));
  const entries = parseResultsForm(form, items.map((i) => i.item.id));

  const errors: Record<string, string> = {};
  const updates: { itemId: number; value: string; numeric: number | null; flag: string | null; comment: string | null }[] = [];
  const commentOnly: { itemId: number; comment: string | null }[] = [];
  for (const entry of entries) {
    const { item, test } = items.find((i) => i.item.id === entry.itemId)!;
    const comment = entry.comment || null;
    if (entry.value === '') {
      // nothing typed: an existing result stays, only its comment may change
      if (item.resultedAt && comment !== item.comment) commentOnly.push({ itemId: item.id, comment });
      continue;
    }
    const problem = resultProblem(test, entry.value);
    if (problem) {
      errors[`value-${item.id}`] = problem;
      continue;
    }
    const { numeric, flag } = interpretResult(test, entry.value, entry.abnormal);
    const unchanged = item.resultedAt && item.resultValue === entry.value && item.flag === flag && item.comment === comment;
    if (!unchanged) updates.push({ itemId: item.id, value: entry.value, numeric, flag, comment });
  }
  if (Object.keys(errors).length) return { errors, message: 'Some results need correcting. Nothing was saved.' };

  const now = new Date().toISOString();
  await db.transaction(async (tx) => {
    for (const u of updates) {
      await tx.update(labRequestItems).set({ resultValue: u.value, resultNumeric: u.numeric === null ? null : String(u.numeric), flag: u.flag, comment: u.comment, resultedBy: session.user.id, resultedAt: now, updatedAt: now }).where(eq(labRequestItems.id, u.itemId));
    }
    for (const c of commentOnly) await tx.update(labRequestItems).set({ comment: c.comment, updatedAt: now }).where(eq(labRequestItems.id, c.itemId));
  });
  if (updates.length === 0 && commentOnly.length === 0) return { saved: 'Nothing new to save.' };

  // re-read, so the status follows what is now stored
  const after = await db.select({ resultedAt: labRequestItems.resultedAt, flag: labRequestItems.flag }).from(labRequestItems).where(eq(labRequestItems.labRequestId, id));
  const resulted = after.filter((i) => i.resultedAt).length;
  const status = statusAfterResults(row.request.status, resulted, after.length, row.request.collectedAt !== null);
  const becameComplete = status === 'completed' && row.request.status !== 'completed';
  await db
    .update(labRequests)
    .set({ status, completedAt: status === 'completed' ? (row.request.completedAt ?? now) : null, ...(row.request.collectedAt === null && status !== 'requested' ? { collectedAt: now, collectedBy: session.user.id } : {}), updatedAt: now })
    .where(eq(labRequests.id, id));

  await recordAudit({ event: 'update', schoolId, userId: session.user.id, userName: session.user.name, type: 'lab_requests', id, patientId: row.patient.id, description: `${updates.length} laboratory result(s) entered on ${row.request.requestNo}` });
  if (becameComplete) {
    await alertLabCompleted({
      schoolId,
      requestId: id,
      requestNo: row.request.requestNo,
      patientId: row.patient.id,
      patientName: fullName(row.patient),
      senderId: session.user.id,
      urgent: row.request.priority === 'urgent',
      requesterId: row.request.requestedBy,
      abnormal: after.some((i) => isAbnormalFlag(i.flag)),
    });
  }
  revalidatePath('/laboratory');
  revalidatePath(`/laboratory/${id}`);
  return { saved: becameComplete ? 'Results saved. The request is complete and the clinician was told.' : 'Results saved.' };
}

export async function cancelLabRequest(id: number, _previous: LabFormState, form: FormData): Promise<LabFormState> {
  const session = await requireLaboratory('lab.request', 'lab.result');
  const reason = String(form.get('reason') ?? '').trim();
  if (!reason) return { errors: { reason: 'Say why it is being cancelled.' } };
  if (reason.length > 200) return { errors: { reason: 'At most 200 characters.' } };
  const row = await loadRequest(session.user.schoolId, id);
  if (!row) redirect('/laboratory');
  if (row.request.status === 'completed') return { message: 'A completed request cannot be cancelled. Results are part of the health record.' };
  if (!isOpenStatus(row.request.status)) return { message: 'This request is already cancelled.' };
  const now = new Date().toISOString();
  await db.update(labRequests).set({ status: 'cancelled', cancelledReason: reason, updatedAt: now }).where(eq(labRequests.id, id));
  await recordAudit({ event: 'update', schoolId: session.user.schoolId, userId: session.user.id, userName: session.user.name, type: 'lab_requests', id, patientId: row.patient.id, description: `Cancelled laboratory request ${row.request.requestNo}: ${reason}` });
  revalidatePath('/laboratory');
  redirect('/laboratory?done=cancelled');
}

