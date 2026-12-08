'use server';

import { and, eq, isNull, ne } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { recordAudit } from '@/lib/audit';
import { requirePermission } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { academicSessions, arms, guardians, hostels, houses, patients, schoolClasses } from '@/lib/db/schema';
import { archiveInputSchema, fullName, guardianInputSchema, patientInputSchema, type PatientInput } from '@/lib/domain/patients/rules';
import { getSettings } from '@/lib/settings';
import { todayIso } from '@/lib/time';
import { nextSequence } from './sequence';

export interface PatientFormState {
  /** first message for each field that failed */
  errors?: Record<string, string>;
  /** a problem that belongs to no single field */
  message?: string;
  /** what was typed, so the form can be shown again without losing it */
  values?: Record<string, string>;
}

function toValues(form: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [key, value] of form.entries()) if (typeof value === 'string' && !key.startsWith('$ACTION')) values[key] = value;
  return values;
}

/** Turns the form's snake-free field names into the schema's and validates; returns data or the error state. */
function parse(form: FormData, today: string) {
  const values = toValues(form);
  const patient = patientInputSchema(today).safeParse(values);
  const guardian = guardianInputSchema.safeParse(values);
  const errors: Record<string, string> = {};
  for (const result of [patient, guardian]) {
    if (!result.success) for (const issue of result.error.issues) errors[String(issue.path[0])] ??= issue.message;
  }
  if (!patient.success || !guardian.success) return { ok: false as const, state: { errors, values } satisfies PatientFormState };
  return { ok: true as const, patient: patient.data, guardian: guardian.data, values };
}

/** Every class, arm, house, hostel or session picked must belong to this school. */
async function referencesProblem(schoolId: number, d: PatientInput): Promise<Record<string, string>> {
  const errors: Record<string, string> = {};
  const check = async (field: string, id: number | undefined, table: typeof schoolClasses | typeof arms | typeof houses | typeof hostels | typeof academicSessions) => {
    if (!id) return;
    const [row] = await db.select({ id: table.id }).from(table).where(and(eq(table.id, id), eq(table.schoolId, schoolId))).limit(1);
    if (!row) errors[field] = 'Choose one from the list.';
  };
  await Promise.all([
    check('schoolClassId', d.schoolClassId, schoolClasses),
    check('armId', d.armId, arms),
    check('houseId', d.houseId, houses),
    check('hostelId', d.hostelId, hostels),
    check('admissionSessionId', d.admissionSessionId, academicSessions),
  ]);
  return errors;
}

/** Admission and staff numbers are unique within the school. */
async function duplicateProblem(schoolId: number, d: PatientInput, ignoreId?: number): Promise<Record<string, string>> {
  const errors: Record<string, string> = {};
  const others = (extra: ReturnType<typeof eq>) => and(eq(patients.schoolId, schoolId), isNull(patients.deletedAt), extra, ignoreId ? ne(patients.id, ignoreId) : undefined);
  if (d.admissionNo) {
    const [dup] = await db.select({ id: patients.id }).from(patients).where(others(eq(patients.admissionNo, d.admissionNo))).limit(1);
    if (dup) errors.admissionNo = 'Another record already has this admission number.';
  }
  if (d.staffNo) {
    const [dup] = await db.select({ id: patients.id }).from(patients).where(others(eq(patients.staffNo, d.staffNo))).limit(1);
    if (dup) errors.staffNo = 'Another record already has this staff number.';
  }
  return errors;
}

function columns(d: PatientInput) {
  return {
    type: d.type,
    admissionNo: d.admissionNo ?? null,
    staffNo: d.staffNo ?? null,
    firstName: d.firstName,
    lastName: d.lastName,
    otherNames: d.otherNames ?? null,
    gender: d.gender,
    dateOfBirth: d.dateOfBirth ?? null,
    schoolClassId: d.schoolClassId ?? null,
    armId: d.armId ?? null,
    houseId: d.houseId ?? null,
    hostelId: d.hostelId ?? null,
    residence: d.residence,
    admissionSessionId: d.admissionSessionId ?? null,
    phone: d.phone ?? null,
    address: d.address ?? null,
    bloodGroup: d.bloodGroup ?? null,
    genotype: d.genotype ?? null,
    heightCm: d.heightCm === undefined ? null : String(d.heightCm),
    weightKg: d.weightKg === undefined ? null : String(d.weightKg),
    disabilities: d.disabilities ?? null,
    specialNeeds: d.specialNeeds ?? null,
  };
}

export async function createPatient(_previous: PatientFormState, form: FormData): Promise<PatientFormState> {
  const session = await requirePermission('patients.create');
  const schoolId = session.user.schoolId;
  const parsed = parse(form, todayIso());
  if (!parsed.ok) return parsed.state;
  const { patient: data, guardian, values } = parsed;

  const errors = { ...(await referencesProblem(schoolId, data)), ...(await duplicateProblem(schoolId, data)) };
  if (Object.keys(errors).length) return { errors, values };

  const settings = await getSettings(schoolId);
  const created = await db.transaction(async (tx) => {
    const clinicNo = await nextSequence(tx, schoolId, 'clinic_no', settings.prefix_clinic_no, 5);
    const [row] = await tx
      .insert(patients)
      .values({ ...columns(data), schoolId, clinicNo, status: 'active' })
      .returning({ id: patients.id, clinicNo: patients.clinicNo });
    if (guardian.guardianName) {
      await tx.insert(guardians).values({
        patientId: row!.id,
        name: guardian.guardianName,
        relationship: guardian.guardianRelationship ?? null,
        phone: guardian.guardianPhone ?? null,
        email: guardian.guardianEmail ?? null,
        isPreferred: true,
      });
    }
    return row!;
  });

  await recordAudit({
    event: 'create',
    schoolId,
    userId: session.user.id,
    userName: session.user.name,
    type: 'patients',
    id: created.id,
    patientId: created.id,
    description: `Registered ${fullName(data)} (${created.clinicNo})`,
  });
  revalidatePath('/patients');
  redirect(`/patients/${created.id}?registered=1`);
}

export async function updatePatient(id: number, _previous: PatientFormState, form: FormData): Promise<PatientFormState> {
  const session = await requirePermission('patients.update');
  const schoolId = session.user.schoolId;
  const [existing] = await db.select().from(patients).where(and(eq(patients.id, id), eq(patients.schoolId, schoolId), isNull(patients.deletedAt))).limit(1);
  if (!existing) redirect('/patients');

  const parsed = parse(form, todayIso());
  if (!parsed.ok) return parsed.state;
  const { patient: data, values } = parsed;

  const errors = { ...(await referencesProblem(schoolId, data)), ...(await duplicateProblem(schoolId, data, id)) };
  if (Object.keys(errors).length) return { errors, values };

  const next = columns(data);
  await db.update(patients).set({ ...next, updatedAt: new Date().toISOString() }).where(eq(patients.id, id));

  // the audit trail keeps what changed, not the whole record
  const changed: Record<string, { old: unknown; new: unknown }> = {};
  for (const [key, value] of Object.entries(next)) {
    const before = (existing as Record<string, unknown>)[key];
    if (String(before ?? '') !== String(value ?? '')) changed[key] = { old: before ?? null, new: value ?? null };
  }
  await recordAudit({
    event: 'update',
    schoolId,
    userId: session.user.id,
    userName: session.user.name,
    type: 'patients',
    id,
    patientId: id,
    description: `Updated details of ${fullName(data)}`,
    old: Object.fromEntries(Object.entries(changed).map(([k, v]) => [k, v.old])),
    new: Object.fromEntries(Object.entries(changed).map(([k, v]) => [k, v.new])),
  });
  revalidatePath('/patients');
  redirect(`/patients/${id}?updated=1`);
}

export async function archivePatient(id: number, form: FormData): Promise<void> {
  const session = await requirePermission('patients.archive');
  const schoolId = session.user.schoolId;
  const parsed = archiveInputSchema.safeParse({ status: form.get('status'), archiveReason: form.get('archiveReason') });
  if (!parsed.success) redirect(`/patients/${id}?error=archive`);
  const [row] = await db
    .update(patients)
    .set({ status: parsed.data.status, archiveReason: parsed.data.archiveReason ?? null, archivedAt: new Date().toISOString() })
    .where(and(eq(patients.id, id), eq(patients.schoolId, schoolId), isNull(patients.deletedAt)))
    .returning({ firstName: patients.firstName, lastName: patients.lastName, otherNames: patients.otherNames });
  if (!row) redirect('/patients');
  await recordAudit({ event: 'update', schoolId, userId: session.user.id, userName: session.user.name, type: 'patients', id, patientId: id, description: `Archived ${fullName(row)} (${parsed.data.status})` });
  revalidatePath('/patients');
  redirect('/patients?status=archived');
}

export async function restorePatient(id: number): Promise<void> {
  const session = await requirePermission('patients.archive');
  const schoolId = session.user.schoolId;
  const [row] = await db
    .update(patients)
    .set({ status: 'active', archivedAt: null, archiveReason: null })
    .where(and(eq(patients.id, id), eq(patients.schoolId, schoolId), isNull(patients.deletedAt)))
    .returning({ firstName: patients.firstName, lastName: patients.lastName, otherNames: patients.otherNames });
  if (!row) redirect('/patients');
  await recordAudit({ event: 'restore', schoolId, userId: session.user.id, userName: session.user.name, type: 'patients', id, patientId: id, description: `Restored ${fullName(row)} to the active register` });
  revalidatePath('/patients');
  redirect(`/patients/${id}`);
}
