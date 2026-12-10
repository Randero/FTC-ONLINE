'use server';

import { and, eq, isNull } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { recordAudit } from '@/lib/audit';
import { requirePermission } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { excuseSlips, patients, visits } from '@/lib/db/schema';
import { excuseInputSchema } from '@/lib/domain/excuse-slips/rules';
import { fullName } from '@/lib/domain/patients/rules';
import { canViewRestricted } from '@/lib/domain/visits/rules';
import { nextSequence } from '@/lib/patients/sequence';
import { getTerms } from '@/lib/terminology';

export interface SlipFormState {
  errors?: Record<string, string>;
  values?: Record<string, string>;
}

export async function issueExcuseSlip(visitId: number, _previous: SlipFormState, form: FormData): Promise<SlipFormState> {
  const session = await requirePermission('visits.outcome');
  const schoolId = session.user.schoolId;
  if (!(await getTerms(schoolId)).features.excuseSlips) redirect('/forbidden');

  const [row] = await db
    .select({ visit: visits, patient: patients })
    .from(visits)
    .innerJoin(patients, eq(patients.id, visits.patientId))
    .where(and(eq(visits.id, visitId), eq(visits.schoolId, schoolId), isNull(visits.deletedAt)))
    .limit(1);
  if (!row) redirect('/clinic/queue');
  if (!canViewRestricted(row.visit.restrictedCategory, session.restrictedAccess)) redirect('/forbidden');

  const values: Record<string, string> = {};
  for (const [k, v] of form.entries()) if (typeof v === 'string' && !k.startsWith('$ACTION')) values[k] = v;
  const parsed = excuseInputSchema.safeParse(values);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) errors[String(issue.path[0])] ??= issue.message;
    return { errors, values };
  }
  const d = parsed.data;

  const now = new Date().toISOString();
  const slip = await db.transaction(async (tx) => {
    const slipNo = await nextSequence(tx, schoolId, 'slip_no', `EX-${String(new Date().getFullYear()).slice(2)}`, 5);
    const [created] = await tx
      .insert(excuseSlips)
      .values({ schoolId, slipNo, visitId, patientId: row.patient.id, type: d.type, fromDate: d.fromDate, toDate: d.toDate, reason: d.reason, issuedBy: session.user.id, createdAt: now, updatedAt: now })
      .returning({ id: excuseSlips.id, slipNo: excuseSlips.slipNo });
    return created!;
  });

  await recordAudit({ event: 'create', schoolId, userId: session.user.id, userName: session.user.name, type: 'excuse_slips', id: slip.id, patientId: row.patient.id, description: `Issued excuse slip ${slip.slipNo} for ${fullName(row.patient)} (${d.fromDate} to ${d.toDate})` });
  revalidatePath('/clinic/excuse-slips');
  redirect(`/clinic/excuse-slips/${slip.id}/print`);
}

export async function withdrawExcuseSlip(id: number): Promise<void> {
  const session = await requirePermission('visits.outcome');
  const [slip] = await db.select().from(excuseSlips).where(and(eq(excuseSlips.id, id), eq(excuseSlips.schoolId, session.user.schoolId), isNull(excuseSlips.deletedAt))).limit(1);
  if (!slip) return;
  const now = new Date().toISOString();
  await db.update(excuseSlips).set({ deletedAt: now, updatedAt: now }).where(eq(excuseSlips.id, id));
  await recordAudit({ event: 'delete', schoolId: session.user.schoolId, userId: session.user.id, userName: session.user.name, type: 'excuse_slips', id, patientId: slip.patientId, description: `Withdrew excuse slip ${slip.slipNo}` });
  revalidatePath('/clinic/excuse-slips');
}
