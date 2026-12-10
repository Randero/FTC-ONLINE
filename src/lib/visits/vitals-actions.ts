'use server';

import { and, eq, isNull } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { alertReadyForClinician } from './alerts';
import { recordAudit } from '@/lib/audit';
import { requirePermission } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { patients, visits, vitals } from '@/lib/db/schema';
import { ageDecimal, evaluateVitals, isCritical, measurementsForCheck, vitalInputSchema } from '@/lib/domain/vitals/rules';
import { canViewRestricted } from '@/lib/domain/visits/rules';
import { fullName } from '@/lib/domain/patients/rules';
import { todayIso } from '@/lib/time';
import { getNormalRanges } from './vitals';

export interface VitalsFormState {
  errors?: Record<string, string>;
  values?: Record<string, string>;
}

const str = (v: number | undefined) => (v === undefined ? null : String(v));

/**
 * Records one set of readings for a visit: checks them against the normal ranges for the patient's age, keeps the
 * patient's latest weight and height current, and moves a waiting or in-triage patient on to the clinician.
 */
export async function recordVitals(visitId: number, _previous: VitalsFormState, form: FormData): Promise<VitalsFormState> {
  const session = await requirePermission('visits.triage');
  const schoolId = session.user.schoolId;

  const [row] = await db
    .select({ visit: visits, patient: patients })
    .from(visits)
    .innerJoin(patients, eq(patients.id, visits.patientId))
    .where(and(eq(visits.id, visitId), eq(visits.schoolId, schoolId), isNull(visits.deletedAt)))
    .limit(1);
  if (!row) redirect('/clinic/queue');
  if (!canViewRestricted(row.visit.restrictedCategory, session.restrictedAccess)) redirect('/forbidden');
  if (row.visit.status === 'cancelled') return { errors: { temperatureC: 'This visit was cancelled. Readings cannot be added.' } };

  const values: Record<string, string> = {};
  for (const [k, v] of form.entries()) if (typeof v === 'string' && !k.startsWith('$ACTION')) values[k] = v;
  const parsed = vitalInputSchema.safeParse(values);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) errors[String(issue.path[0])] ??= issue.message;
    return { errors, values };
  }
  const d = parsed.data;

  const ranges = await getNormalRanges(schoolId);
  const flags = evaluateVitals(ageDecimal(row.patient.dateOfBirth, todayIso()), measurementsForCheck(d), ranges);
  const critical = isCritical(measurementsForCheck(d));
  const now = new Date().toISOString();

  await db.transaction(async (tx) => {
    await tx.insert(vitals).values({
      schoolId,
      patientId: row.patient.id,
      visitId,
      recordedAt: now,
      temperatureC: str(d.temperatureC),
      systolic: d.systolic ?? null,
      diastolic: d.diastolic ?? null,
      pulse: d.pulse ?? null,
      respRate: d.respRate ?? null,
      spo2: d.spo2 ?? null,
      weightKg: str(d.weightKg),
      heightCm: str(d.heightCm),
      glucoseMgdl: str(d.glucoseMgdl),
      painScore: d.painScore ?? null,
      flags: Object.keys(flags).length ? flags : null,
      notes: d.notes ?? null,
      recordedBy: session.user.id,
    });
    // the student's latest measurements stay current
    if (d.weightKg !== undefined || d.heightCm !== undefined) {
      await tx
        .update(patients)
        .set({ ...(d.weightKg !== undefined ? { weightKg: String(d.weightKg) } : {}), ...(d.heightCm !== undefined ? { heightCm: String(d.heightCm) } : {}), updatedAt: now })
        .where(eq(patients.id, row.patient.id));
    }
    // taking the readings means the patient has been seen: on to the clinician
    if (row.visit.status === 'waiting' || row.visit.status === 'in_triage') {
      await tx
        .update(visits)
        .set({ status: 'with_clinician', calledAt: row.visit.calledAt ?? now, attendedBy: row.visit.attendedBy ?? session.user.id, updatedAt: now })
        .where(eq(visits.id, visitId));
    }
  });

  await recordAudit({
    event: 'create',
    schoolId,
    userId: session.user.id,
    userName: session.user.name,
    type: 'vitals',
    id: visitId,
    patientId: row.patient.id,
    description: `Recorded vital signs for ${fullName(row.patient)} (${row.visit.visitNo})${critical ? ' - critical reading' : Object.keys(flags).length ? ' - outside normal range' : ''}`,
  });
  if (row.visit.status === 'waiting' || row.visit.status === 'in_triage') {
    await alertReadyForClinician({
      schoolId,
      visitId,
      patientId: row.patient.id,
      patientName: row.visit.restrictedCategory ? undefined : fullName(row.patient),
      complaint: row.visit.restrictedCategory ? 'details restricted' : row.visit.complaint,
      senderId: session.user.id,
      critical,
    });
  }
  revalidatePath('/clinic/queue');
  redirect(`/clinic/visits/${visitId}?vitals=${critical ? 'critical' : Object.keys(flags).length ? 'flagged' : 'ok'}#triage`);
}
