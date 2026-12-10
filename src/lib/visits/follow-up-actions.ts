'use server';

import { and, eq, isNull } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { recordAudit } from '@/lib/audit';
import { requirePermission } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { patients, visits } from '@/lib/db/schema';
import { fullName } from '@/lib/domain/patients/rules';
import { canViewRestricted } from '@/lib/domain/visits/rules';

/** The person came back (or no longer needs to): close the follow-up. The visit and its notes are not touched. */
export async function markFollowUpDone(visitId: number): Promise<void> {
  const session = await requirePermission('visits.view');
  const [row] = await db
    .select({ visit: visits, patient: patients })
    .from(visits)
    .innerJoin(patients, eq(patients.id, visits.patientId))
    .where(and(eq(visits.id, visitId), eq(visits.schoolId, session.user.schoolId), isNull(visits.deletedAt)))
    .limit(1);
  if (!row || !row.visit.followUpDate || row.visit.followUpDoneAt) return;
  if (!canViewRestricted(row.visit.restrictedCategory, session.restrictedAccess)) return;

  const now = new Date().toISOString();
  await db.update(visits).set({ followUpDoneAt: now, updatedAt: now }).where(eq(visits.id, visitId));
  await recordAudit({
    event: 'update',
    schoolId: session.user.schoolId,
    userId: session.user.id,
    userName: session.user.name,
    type: 'visits',
    id: visitId,
    patientId: row.patient.id,
    description: `Marked the follow-up of ${fullName(row.patient)} (${row.visit.visitNo}) as done`,
  });
  revalidatePath('/clinic/follow-ups');
  revalidatePath('/dashboard');
}
