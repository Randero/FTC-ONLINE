'use server';

import { and, eq, isNull } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { notFound, redirect } from 'next/navigation';
import { recordAudit } from '@/lib/audit';
import { can, requirePermission } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { beds, patients, shiftHandovers, sickbayAdmissions, sickbayObservations, visits, vitals, wards } from '@/lib/db/schema';
import { fullName } from '@/lib/domain/patients/rules';
import { admitInputSchema, DISCHARGE_OUTCOMES, dischargeInputSchema, handoverInputSchema, moveInputSchema, observationInputSchema } from '@/lib/domain/sickbay/rules';
import { canViewRestricted, isOpen } from '@/lib/domain/visits/rules';
import { ageDecimal, evaluateVitals, isCritical } from '@/lib/domain/vitals/rules';
import { nextSequence } from '@/lib/patients/sequence';
import { getTerms } from '@/lib/terminology';
import { clinicLocalToDate, todayIso } from '@/lib/time';
import { getNormalRanges } from '@/lib/visits/vitals';
import { freeBeds } from './queries';

export interface SickbayFormState {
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
const str = (v: number | undefined) => (v === undefined ? null : String(v));

async function gate() {
  const session = await requirePermission('sickbay.manage');
  if (!(await getTerms(session.user.schoolId)).features.sickBay) notFound();
  return session;
}

export async function admitPatient(_prev: SickbayFormState, form: FormData): Promise<SickbayFormState> {
  const session = await gate();
  const schoolId = session.user.schoolId;
  const parsed = admitInputSchema.safeParse(formObject(form));
  if (!parsed.success) return { errors: firstIssues(parsed.error.issues) };
  const d = parsed.data;
  const admittedAt = d.admittedAt ? clinicLocalToDate(d.admittedAt) : new Date();
  if (!admittedAt || admittedAt.getTime() > Date.now() + 60_000) return { errors: { admittedAt: 'That time has not happened yet.' } };

  const [patient] = await db.select().from(patients).where(and(eq(patients.id, d.patientId), eq(patients.schoolId, schoolId), isNull(patients.deletedAt))).limit(1);
  if (!patient) return { errors: { patientId: 'Choose a patient from the list.' } };
  const [already] = await db.select({ id: sickbayAdmissions.id }).from(sickbayAdmissions).where(and(eq(sickbayAdmissions.patientId, patient.id), eq(sickbayAdmissions.status, 'admitted'), isNull(sickbayAdmissions.deletedAt))).limit(1);
  if (already) return { errors: { patientId: `${patient.firstName} is already in the sick bay.` } };

  let visit: typeof visits.$inferSelect | undefined;
  if (d.visitId) {
    [visit] = await db.select().from(visits).where(and(eq(visits.id, d.visitId), eq(visits.schoolId, schoolId), isNull(visits.deletedAt))).limit(1);
    if (!visit || visit.patientId !== patient.id) return { errors: { visitId: 'That visit belongs to someone else.' } };
    if (!canViewRestricted(visit.restrictedCategory, session.restrictedAccess)) redirect('/forbidden');
  }
  if (d.bedId && !(await freeBeds(schoolId)).some((b) => b.id === d.bedId)) return { errors: { bedId: 'That bed is not free. Choose another.' } };

  const now = new Date().toISOString();
  const created = await db.transaction(async (tx) => {
    const admissionNo = await nextSequence(tx, schoolId, 'admission_no', 'ADM', 5);
    const [row] = await tx
      .insert(sickbayAdmissions)
      .values({ schoolId, admissionNo, patientId: patient.id, visitId: visit?.id ?? null, bedId: d.bedId, admittedAt: admittedAt.toISOString(), reason: d.reason, admittedBy: session.user.id, status: 'admitted', obsIntervalMinutes: d.obsIntervalMinutes, createdAt: now, updatedAt: now })
      .returning({ id: sickbayAdmissions.id, admissionNo: sickbayAdmissions.admissionNo });
    if (visit && isOpen(visit.status)) {
      await tx.update(visits).set({ outcome: 'admitted', status: 'completed', completedAt: now, attendedBy: visit.attendedBy ?? session.user.id, updatedAt: now }).where(eq(visits.id, visit.id));
    }
    return row!;
  });
  await recordAudit({ event: 'create', schoolId, userId: session.user.id, userName: session.user.name, type: 'sickbay_admissions', id: created.id, patientId: patient.id, description: `Admitted ${fullName(patient)} to the sick bay (${created.admissionNo})` });
  revalidatePath('/sick-bay');
  revalidatePath('/clinic/queue');
  redirect(`/sick-bay/admissions/${created.id}?done=admitted`);
}

export async function recordObservation(admissionId: number, _prev: SickbayFormState, form: FormData): Promise<SickbayFormState> {
  const session = await gate();
  const schoolId = session.user.schoolId;
  const [row] = await db
    .select({ a: sickbayAdmissions, patient: patients })
    .from(sickbayAdmissions)
    .innerJoin(patients, eq(patients.id, sickbayAdmissions.patientId))
    .where(and(eq(sickbayAdmissions.id, admissionId), eq(sickbayAdmissions.schoolId, schoolId), isNull(sickbayAdmissions.deletedAt)))
    .limit(1);
  if (!row) notFound();
  if (row.a.status !== 'admitted') return { message: 'This admission is closed.' };
  const parsed = observationInputSchema.safeParse(formObject(form));
  if (!parsed.success) return { errors: firstIssues(parsed.error.issues) };
  const d = parsed.data;

  const readings = { temperature_c: d.temperatureC, systolic: d.systolic, diastolic: d.diastolic, pulse: d.pulse, resp_rate: d.respRate, spo2: d.spo2, glucose_mgdl: d.glucoseMgdl, pain_score: d.painScore };
  const hasReadings = Object.values(readings).some((x) => x !== undefined);
  const flags = hasReadings ? evaluateVitals(ageDecimal(row.patient.dateOfBirth, todayIso()), readings, await getNormalRanges(schoolId)) : {};
  const now = new Date().toISOString();
  await db.transaction(async (tx) => {
    let vitalId: number | null = null;
    if (hasReadings) {
      const [v] = await tx
        .insert(vitals)
        .values({ schoolId, patientId: row.patient.id, sickbayAdmissionId: row.a.id, visitId: row.a.visitId, recordedAt: now, temperatureC: str(d.temperatureC), systolic: d.systolic ?? null, diastolic: d.diastolic ?? null, pulse: d.pulse ?? null, respRate: d.respRate ?? null, spo2: d.spo2 ?? null, glucoseMgdl: str(d.glucoseMgdl), painScore: d.painScore ?? null, flags: Object.keys(flags).length ? flags : null, recordedBy: session.user.id, createdAt: now, updatedAt: now })
        .returning({ id: vitals.id });
      vitalId = v!.id;
    }
    await tx.insert(sickbayObservations).values({ sickbayAdmissionId: row.a.id, vitalId, observedAt: now, meal: d.meal ?? null, fluidIntakeMl: d.fluidIntakeMl ?? null, urineOutputMl: d.urineOutputMl ?? null, notes: d.notes, recordedBy: session.user.id, createdAt: now, updatedAt: now });
  });
  const critical = isCritical(readings);
  await recordAudit({ event: 'create', schoolId, userId: session.user.id, userName: session.user.name, type: 'sickbay_observations', id: row.a.id, patientId: row.patient.id, description: `Recorded an observation for ${fullName(row.patient)} (${row.a.admissionNo})${critical ? ' - critical reading' : Object.keys(flags).length ? ' - outside normal range' : ''}` });
  revalidatePath(`/sick-bay/admissions/${admissionId}`);
  revalidatePath('/sick-bay');
  const warning = Object.values(flags).slice(0, 2).map((f) => f.message).join(' ');
  return { saved: warning ? `Observation saved. ${warning}` : 'Observation recorded.' };
}

export async function moveBed(admissionId: number, _prev: SickbayFormState, form: FormData): Promise<SickbayFormState> {
  const session = await gate();
  const schoolId = session.user.schoolId;
  const parsed = moveInputSchema.safeParse(formObject(form));
  if (!parsed.success) return { errors: firstIssues(parsed.error.issues) };
  const [a] = await db.select().from(sickbayAdmissions).where(and(eq(sickbayAdmissions.id, admissionId), eq(sickbayAdmissions.schoolId, schoolId), isNull(sickbayAdmissions.deletedAt))).limit(1);
  if (!a) notFound();
  if (a.status !== 'admitted') return { message: 'This admission is closed.' };
  if (!(await freeBeds(schoolId)).some((b) => b.id === parsed.data.bedId)) return { errors: { bedId: 'That bed is not free.' } };
  const [bed] = await db.select({ label: beds.label, ward: wards.name }).from(beds).innerJoin(wards, eq(wards.id, beds.wardId)).where(eq(beds.id, parsed.data.bedId)).limit(1);
  await db.update(sickbayAdmissions).set({ bedId: parsed.data.bedId, updatedAt: new Date().toISOString() }).where(eq(sickbayAdmissions.id, admissionId));
  await recordAudit({ event: 'update', schoolId, userId: session.user.id, userName: session.user.name, type: 'sickbay_admissions', id: a.id, patientId: a.patientId, description: `Moved ${a.admissionNo} to bed ${bed?.label} (${bed?.ward})` });
  revalidatePath(`/sick-bay/admissions/${admissionId}`);
  revalidatePath('/sick-bay');
  return { saved: `Moved to bed ${bed?.label}.` };
}

export async function dischargePatient(admissionId: number, _prev: SickbayFormState, form: FormData): Promise<SickbayFormState> {
  const session = await gate();
  const schoolId = session.user.schoolId;
  const parsed = dischargeInputSchema.safeParse(formObject(form));
  if (!parsed.success) return { errors: firstIssues(parsed.error.issues) };
  const [row] = await db
    .select({ a: sickbayAdmissions, patient: patients })
    .from(sickbayAdmissions)
    .innerJoin(patients, eq(patients.id, sickbayAdmissions.patientId))
    .where(and(eq(sickbayAdmissions.id, admissionId), eq(sickbayAdmissions.schoolId, schoolId), isNull(sickbayAdmissions.deletedAt)))
    .limit(1);
  if (!row) notFound();
  if (row.a.status !== 'admitted') return { message: 'Already discharged.' };
  const now = new Date().toISOString();
  await db.update(sickbayAdmissions).set({ status: 'discharged', dischargeOutcome: parsed.data.dischargeOutcome, dischargeSummary: parsed.data.dischargeSummary, dischargedAt: now, dischargedBy: session.user.id, updatedAt: now }).where(eq(sickbayAdmissions.id, admissionId));
  await recordAudit({ event: 'update', schoolId, userId: session.user.id, userName: session.user.name, type: 'sickbay_admissions', id: row.a.id, patientId: row.patient.id, description: `Discharged ${fullName(row.patient)} (${row.a.admissionNo}): ${DISCHARGE_OUTCOMES[parsed.data.dischargeOutcome]}` });
  revalidatePath('/sick-bay');
  revalidatePath('/notices');
  if (parsed.data.dischargeOutcome === 'referred' && can(session, 'referrals.manage') && (await getTerms(schoolId)).features.referrals) redirect(`/referrals/new?patient=${row.patient.id}${row.a.visitId ? `&visit=${row.a.visitId}` : ''}`);
  redirect(`/sick-bay?done=discharged`);
}

export async function saveHandover(_prev: SickbayFormState, form: FormData): Promise<SickbayFormState> {
  const session = await gate();
  const parsed = handoverInputSchema.safeParse(formObject(form));
  if (!parsed.success) return { errors: firstIssues(parsed.error.issues) };
  const now = new Date().toISOString();
  const [row] = await db.insert(shiftHandovers).values({ schoolId: session.user.schoolId, shift: parsed.data.shift, handoverAt: now, notes: parsed.data.notes, pendingTasks: parsed.data.pendingTasks, fromUserId: session.user.id, createdAt: now, updatedAt: now }).returning({ id: shiftHandovers.id });
  await recordAudit({ event: 'create', schoolId: session.user.schoolId, userId: session.user.id, userName: session.user.name, type: 'shift_handovers', id: row!.id, description: `Wrote the ${parsed.data.shift} shift handover note` });
  revalidatePath('/sick-bay/handover');
  return { saved: 'Handover note saved. The next shift can acknowledge it.' };
}

export async function acknowledgeHandover(id: number): Promise<void> {
  const session = await gate();
  const now = new Date().toISOString();
  const [row] = await db
    .update(shiftHandovers)
    .set({ acknowledgedBy: session.user.id, acknowledgedAt: now, updatedAt: now })
    .where(and(eq(shiftHandovers.id, id), eq(shiftHandovers.schoolId, session.user.schoolId), isNull(shiftHandovers.acknowledgedAt)))
    .returning({ id: shiftHandovers.id });
  if (row) await recordAudit({ event: 'update', schoolId: session.user.schoolId, userId: session.user.id, userName: session.user.name, type: 'shift_handovers', id, description: 'Acknowledged a shift handover note' });
  revalidatePath('/sick-bay/handover');
}
