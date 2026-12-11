'use server';

import { and, eq, isNull } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { notFound, redirect } from 'next/navigation';
import { recordAudit } from '@/lib/audit';
import { requirePermission } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { hospitals, patients, referrals, users, visits } from '@/lib/db/schema';
import { fullName } from '@/lib/domain/patients/rules';
import { hospitalInputSchema, referralInputSchema, REFERRAL_STATUSES, resultInputSchema } from '@/lib/domain/referrals/rules';
import { canViewRestricted, isOpen } from '@/lib/domain/visits/rules';
import { nextSequence } from '@/lib/patients/sequence';
import { getTerms } from '@/lib/terminology';
import { clinicLocalToDate } from '@/lib/time';

export interface ReferralFormState {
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

async function gate() {
  const session = await requirePermission('referrals.manage');
  if (!(await getTerms(session.user.schoolId)).features.referrals) notFound();
  return session;
}
type Session = Awaited<ReturnType<typeof gate>>;
const audit = (s: Session, event: 'create' | 'update' | 'delete', type: string, id: number, description: string, patientId?: number) =>
  recordAudit({ event, schoolId: s.user.schoolId, userId: s.user.id, userName: s.user.name, type, id, patientId, description });

export async function createReferral(_prev: ReferralFormState, form: FormData): Promise<ReferralFormState> {
  const session = await gate();
  const schoolId = session.user.schoolId;
  const parsed = referralInputSchema.safeParse(formObject(form));
  if (!parsed.success) return { errors: firstIssues(parsed.error.issues) };
  const d = parsed.data;

  const [patient] = await db.select().from(patients).where(and(eq(patients.id, d.patientId), eq(patients.schoolId, schoolId), isNull(patients.deletedAt))).limit(1);
  if (!patient) return { errors: { patientId: 'Choose a patient from the list.' } };
  const [hospital] = await db.select().from(hospitals).where(and(eq(hospitals.id, d.hospitalId), eq(hospitals.schoolId, schoolId), eq(hospitals.isActive, true))).limit(1);
  if (!hospital) return { errors: { hospitalId: 'Choose a hospital from the directory.' } };
  let visit: typeof visits.$inferSelect | undefined;
  if (d.visitId) {
    [visit] = await db.select().from(visits).where(and(eq(visits.id, d.visitId), eq(visits.schoolId, schoolId), isNull(visits.deletedAt))).limit(1);
    if (!visit || visit.patientId !== patient.id) return { errors: { visitId: 'That visit belongs to someone else.' } };
    if (!canViewRestricted(visit.restrictedCategory, session.restrictedAccess)) redirect('/forbidden');
  }
  if (d.escortUserId) {
    const [escort] = await db.select({ id: users.id }).from(users).where(and(eq(users.id, d.escortUserId), eq(users.schoolId, schoolId))).limit(1);
    if (!escort) return { errors: { escortUserId: 'Choose a member of staff from the list.' } };
  }
  const departed = d.departedAt ? clinicLocalToDate(d.departedAt) : null;
  if (d.departedAt && !departed) return { errors: { departedAt: 'Enter a valid date and time.' } };

  const now = new Date().toISOString();
  const created = await db.transaction(async (tx) => {
    const referralNo = await nextSequence(tx, schoolId, 'referral_no', `REF-${String(new Date().getFullYear()).slice(2)}`, 5);
    const [row] = await tx
      .insert(referrals)
      .values({
        schoolId,
        referralNo,
        visitId: visit?.id ?? null,
        patientId: patient.id,
        hospitalId: hospital.id,
        urgency: d.urgency,
        reason: d.reason,
        findings: d.findings,
        treatmentGiven: d.treatmentGiven,
        referredBy: session.user.id,
        referredAt: now,
        transport: d.transport,
        escortUserId: d.escortUserId,
        escortName: d.escortName,
        departedAt: departed?.toISOString() ?? null,
        parentNotified: d.parentNotified,
        parentNotifiedAt: d.parentNotified ? now : null,
        parentNotifiedHow: d.parentNotified ? d.parentNotifiedHow : null,
        parentNotifiedBy: d.parentNotified ? session.user.id : null,
        status: 'pending',
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: referrals.id, referralNo: referrals.referralNo });
    if (visit && isOpen(visit.status)) {
      await tx.update(visits).set({ outcome: 'referred', status: 'completed', completedAt: now, attendedBy: visit.attendedBy ?? session.user.id, updatedAt: now }).where(eq(visits.id, visit.id));
    }
    return row!;
  });
  await audit(session, 'create', 'referrals', created.id, `Referred ${fullName(patient)} to ${hospital.name} (${created.referralNo}, ${d.urgency})`, patient.id);
  revalidatePath('/referrals');
  revalidatePath('/clinic/queue');
  redirect(`/referrals/${created.id}?done=created`);
}

export async function recordResult(referralId: number, _prev: ReferralFormState, form: FormData): Promise<ReferralFormState> {
  const session = await gate();
  const schoolId = session.user.schoolId;
  const parsed = resultInputSchema.safeParse(formObject(form));
  if (!parsed.success) return { errors: firstIssues(parsed.error.issues) };
  const d = parsed.data;
  const [referral] = await db.select().from(referrals).where(and(eq(referrals.id, referralId), eq(referrals.schoolId, schoolId), isNull(referrals.deletedAt))).limit(1);
  if (!referral) notFound();

  const now = new Date().toISOString();
  const newlyNotified = d.parentNotified && !referral.parentNotified;
  await db
    .update(referrals)
    .set({
      status: d.status,
      hospitalDiagnosis: d.hospitalDiagnosis,
      hospitalTreatment: d.hospitalTreatment,
      admittedOn: d.admittedOn,
      dischargedOn: d.dischargedOn,
      returnedOn: d.returnedOn,
      followUpInstructions: d.followUpInstructions,
      parentNotified: d.parentNotified,
      parentNotifiedHow: d.parentNotified ? d.parentNotifiedHow : null,
      ...(newlyNotified ? { parentNotifiedAt: now, parentNotifiedBy: session.user.id } : {}),
      ...(!d.parentNotified ? { parentNotifiedAt: null, parentNotifiedBy: null } : {}),
      resultRecordedBy: session.user.id,
      updatedAt: now,
    })
    .where(eq(referrals.id, referralId));
  await audit(session, 'update', 'referrals', referralId, `Recorded the hospital result for ${referral.referralNo}: ${REFERRAL_STATUSES[d.status]}`, referral.patientId);
  revalidatePath(`/referrals/${referralId}`);
  revalidatePath('/referrals');
  return { saved: 'Hospital result recorded.' };
}

// ------------------------------------------------------------------------------------------------- hospital directory
const hospitalValues = (d: ReturnType<typeof hospitalInputSchema.parse>) => ({
  name: d.name,
  type: d.type,
  specialties: d.specialties,
  address: d.address,
  phone: d.phone,
  altPhone: d.altPhone,
  email: d.email,
  contactPerson: d.contactPerson,
  distanceKm: d.distanceKm === undefined ? null : String(d.distanceKm),
});

export async function addHospital(_prev: ReferralFormState, form: FormData): Promise<ReferralFormState> {
  const session = await gate();
  const parsed = hospitalInputSchema.safeParse(formObject(form));
  if (!parsed.success) return { errors: firstIssues(parsed.error.issues) };
  const now = new Date().toISOString();
  const [row] = await db.insert(hospitals).values({ schoolId: session.user.schoolId, ...hospitalValues(parsed.data), isActive: true, createdAt: now, updatedAt: now }).returning({ id: hospitals.id });
  await audit(session, 'create', 'hospitals', row!.id, `Added ${parsed.data.name} to the hospital directory`);
  revalidatePath('/referrals/hospitals');
  return { saved: `Added ${parsed.data.name}.` };
}

export async function updateHospital(hospitalId: number, _prev: ReferralFormState, form: FormData): Promise<ReferralFormState> {
  const session = await gate();
  const parsed = hospitalInputSchema.safeParse(formObject(form));
  if (!parsed.success) return { errors: firstIssues(parsed.error.issues) };
  const [h] = await db.select({ id: hospitals.id }).from(hospitals).where(and(eq(hospitals.id, hospitalId), eq(hospitals.schoolId, session.user.schoolId))).limit(1);
  if (!h) notFound();
  await db.update(hospitals).set({ ...hospitalValues(parsed.data), isActive: parsed.data.isActive, updatedAt: new Date().toISOString() }).where(eq(hospitals.id, hospitalId));
  await audit(session, 'update', 'hospitals', hospitalId, `Updated ${parsed.data.name} in the hospital directory`);
  revalidatePath('/referrals/hospitals');
  return { saved: 'Directory entry updated.' };
}

/** Removes an entry that has never been used; one with referrals on record is hidden instead, so those records stay readable. */
export async function removeHospital(hospitalId: number): Promise<ReferralFormState> {
  const session = await gate();
  const [h] = await db.select().from(hospitals).where(and(eq(hospitals.id, hospitalId), eq(hospitals.schoolId, session.user.schoolId))).limit(1);
  if (!h) return { message: 'This entry is already removed.' };
  const [used] = await db.select({ id: referrals.id }).from(referrals).where(eq(referrals.hospitalId, hospitalId)).limit(1);
  if (used) {
    await db.update(hospitals).set({ isActive: false, updatedAt: new Date().toISOString() }).where(eq(hospitals.id, hospitalId));
    await audit(session, 'update', 'hospitals', hospitalId, `Hid ${h.name} from the directory (it has referrals on record)`);
    revalidatePath('/referrals/hospitals');
    return { saved: 'This hospital has referrals on record, so it was hidden instead of deleted.' };
  }
  await db.delete(hospitals).where(eq(hospitals.id, hospitalId));
  await audit(session, 'delete', 'hospitals', hospitalId, `Removed ${h.name} from the hospital directory`);
  revalidatePath('/referrals/hospitals');
  return { saved: 'Removed from the directory.' };
}
