'use server';

import { and, eq, isNull } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { recordAudit } from '@/lib/audit';
import type { StaffSession } from '@/lib/auth/session';
import { requirePermission } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { guardians, patientAllergies, patientConditions, patientMedications, patients } from '@/lib/db/schema';
import { allergyInputSchema, conditionInputSchema, guardianAddSchema, medicationInputSchema } from '@/lib/domain/patients/medical';
import { fullName } from '@/lib/domain/patients/rules';
import { refreshAlertFlag } from './medical';

export interface RecordFormState {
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

async function own(session: StaffSession, patientId: number) {
  const [p] = await db.select().from(patients).where(and(eq(patients.id, patientId), eq(patients.schoolId, session.user.schoolId), isNull(patients.deletedAt))).limit(1);
  return p ?? null;
}
const audit = (session: StaffSession, event: 'create' | 'delete', type: string, id: number, patientId: number, description: string) =>
  recordAudit({ event, schoolId: session.user.schoolId, userId: session.user.id, userName: session.user.name, type, id, patientId, description });
const done = (patientId: number, saved: string): RecordFormState => {
  revalidatePath(`/patients/${patientId}`);
  return { saved };
};
const NOT_FOUND: RecordFormState = { message: 'That record could not be found.' };

// ------------------------------------------------------------------------------------------------- allergies

export async function addAllergy(patientId: number, _prev: RecordFormState, form: FormData): Promise<RecordFormState> {
  const session = await requirePermission('patients.medical_edit');
  const patient = await own(session, patientId);
  if (!patient) return NOT_FOUND;
  const parsed = allergyInputSchema.safeParse(formObject(form));
  if (!parsed.success) return { errors: firstIssues(parsed.error.issues) };
  const now = new Date().toISOString();
  const [row] = await db.insert(patientAllergies).values({ patientId, ...parsed.data, recordedBy: session.user.id, createdAt: now, updatedAt: now }).returning({ id: patientAllergies.id });
  await refreshAlertFlag(patientId);
  await audit(session, 'create', 'patient_allergies', row!.id, patientId, `Recorded ${parsed.data.severity} allergy to ${parsed.data.allergen} for ${fullName(patient)}`);
  return done(patientId, 'Allergy recorded.');
}

export async function removeAllergy(patientId: number, id: number): Promise<RecordFormState> {
  const session = await requirePermission('patients.medical_edit');
  const patient = await own(session, patientId);
  if (!patient) return NOT_FOUND;
  const [row] = await db.update(patientAllergies).set({ deletedAt: new Date().toISOString() }).where(and(eq(patientAllergies.id, id), eq(patientAllergies.patientId, patientId), isNull(patientAllergies.deletedAt))).returning({ allergen: patientAllergies.allergen });
  if (!row) return NOT_FOUND;
  await refreshAlertFlag(patientId);
  await audit(session, 'delete', 'patient_allergies', id, patientId, `Removed allergy to ${row.allergen} from ${fullName(patient)}`);
  return done(patientId, 'Allergy removed from the record (kept in the audit log).');
}

// ------------------------------------------------------------------------------------------------- conditions

export async function addCondition(patientId: number, _prev: RecordFormState, form: FormData): Promise<RecordFormState> {
  const session = await requirePermission('patients.medical_edit');
  const patient = await own(session, patientId);
  if (!patient) return NOT_FOUND;
  const parsed = conditionInputSchema.safeParse(formObject(form));
  if (!parsed.success) return { errors: firstIssues(parsed.error.issues) };
  const now = new Date().toISOString();
  const [row] = await db.insert(patientConditions).values({ patientId, ...parsed.data, isActive: true, recordedBy: session.user.id, createdAt: now, updatedAt: now }).returning({ id: patientConditions.id });
  await refreshAlertFlag(patientId);
  await audit(session, 'create', 'patient_conditions', row!.id, patientId, `Recorded condition ${parsed.data.name}${parsed.data.isSerious ? ' (serious)' : ''} for ${fullName(patient)}`);
  return done(patientId, 'Condition recorded.');
}

export async function removeCondition(patientId: number, id: number): Promise<RecordFormState> {
  const session = await requirePermission('patients.medical_edit');
  const patient = await own(session, patientId);
  if (!patient) return NOT_FOUND;
  const [row] = await db.update(patientConditions).set({ deletedAt: new Date().toISOString() }).where(and(eq(patientConditions.id, id), eq(patientConditions.patientId, patientId), isNull(patientConditions.deletedAt))).returning({ name: patientConditions.name });
  if (!row) return NOT_FOUND;
  await refreshAlertFlag(patientId);
  await audit(session, 'delete', 'patient_conditions', id, patientId, `Removed condition ${row.name} from ${fullName(patient)}`);
  return done(patientId, 'Condition removed from the record.');
}

// ------------------------------------------------------------------------------------------------- long-term medicines

export async function addMedication(patientId: number, _prev: RecordFormState, form: FormData): Promise<RecordFormState> {
  const session = await requirePermission('patients.medical_edit');
  const patient = await own(session, patientId);
  if (!patient) return NOT_FOUND;
  const parsed = medicationInputSchema.safeParse(formObject(form));
  if (!parsed.success) return { errors: firstIssues(parsed.error.issues) };
  const now = new Date().toISOString();
  const [row] = await db.insert(patientMedications).values({ patientId, ...parsed.data, isActive: true, createdAt: now, updatedAt: now }).returning({ id: patientMedications.id });
  await audit(session, 'create', 'patient_medications', row!.id, patientId, `Recorded long-term medicine ${parsed.data.drugName} for ${fullName(patient)}`);
  return done(patientId, 'Long-term medicine recorded.');
}

export async function removeMedication(patientId: number, id: number): Promise<RecordFormState> {
  const session = await requirePermission('patients.medical_edit');
  const patient = await own(session, patientId);
  if (!patient) return NOT_FOUND;
  const [row] = await db.update(patientMedications).set({ deletedAt: new Date().toISOString() }).where(and(eq(patientMedications.id, id), eq(patientMedications.patientId, patientId), isNull(patientMedications.deletedAt))).returning({ name: patientMedications.drugName });
  if (!row) return NOT_FOUND;
  await audit(session, 'delete', 'patient_medications', id, patientId, `Removed medicine ${row.name} from ${fullName(patient)}`);
  return done(patientId, 'Medicine removed from the record.');
}

// ------------------------------------------------------------------------------------------------- guardians

export async function addGuardian(patientId: number, _prev: RecordFormState, form: FormData): Promise<RecordFormState> {
  const session = await requirePermission('patients.update');
  const patient = await own(session, patientId);
  if (!patient) return NOT_FOUND;
  const parsed = guardianAddSchema.safeParse(formObject(form));
  if (!parsed.success) return { errors: firstIssues(parsed.error.issues) };
  const now = new Date().toISOString();
  const row = await db.transaction(async (tx) => {
    const [g] = await tx.insert(guardians).values({ patientId, ...parsed.data, createdAt: now, updatedAt: now }).returning({ id: guardians.id });
    // only one guardian is the preferred contact
    if (parsed.data.isPreferred) await tx.update(guardians).set({ isPreferred: false }).where(and(eq(guardians.patientId, patientId), isNull(guardians.deletedAt)));
    if (parsed.data.isPreferred) await tx.update(guardians).set({ isPreferred: true }).where(eq(guardians.id, g!.id));
    return g!;
  });
  await audit(session, 'create', 'guardians', row.id, patientId, `Added contact ${parsed.data.name} for ${fullName(patient)}`);
  return done(patientId, 'Contact added.');
}

export async function removeGuardian(patientId: number, id: number): Promise<RecordFormState> {
  const session = await requirePermission('patients.update');
  const patient = await own(session, patientId);
  if (!patient) return NOT_FOUND;
  const [row] = await db.update(guardians).set({ deletedAt: new Date().toISOString() }).where(and(eq(guardians.id, id), eq(guardians.patientId, patientId), isNull(guardians.deletedAt))).returning({ name: guardians.name });
  if (!row) return NOT_FOUND;
  await audit(session, 'delete', 'guardians', id, patientId, `Removed contact ${row.name} of ${fullName(patient)}`);
  return done(patientId, 'Contact removed.');
}
