'use server';

import { and, eq, inArray } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { notFound } from 'next/navigation';
import { recordAudit } from '@/lib/audit';
import { requirePermission } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { beds, sickbayAdmissions, wards } from '@/lib/db/schema';
import { bedInputSchema, bedLabels, wardInputSchema } from '@/lib/domain/sickbay/rules';
import { getTerms } from '@/lib/terminology';
import type { SickbayFormState } from './actions';

const firstIssues = (issues: { path: PropertyKey[]; message: string }[]) => {
  const errors: Record<string, string> = {};
  for (const issue of issues) errors[String(issue.path[0])] ??= issue.message;
  return errors;
};
const formObject = (form: FormData) => Object.fromEntries([...form.entries()].filter(([k, v]) => typeof v === 'string' && !k.startsWith('$ACTION'))) as Record<string, string>;

async function gate() {
  const session = await requirePermission('master.manage');
  if (!(await getTerms(session.user.schoolId)).features.sickBay) notFound();
  return session;
}

const audit = (session: Awaited<ReturnType<typeof gate>>, action: 'create' | 'update', id: number, description: string) =>
  recordAudit({ event: action, schoolId: session.user.schoolId, userId: session.user.id, userName: session.user.name, type: 'wards', id, description });

export async function addWard(_prev: SickbayFormState, form: FormData): Promise<SickbayFormState> {
  const session = await gate();
  const schoolId = session.user.schoolId;
  const parsed = wardInputSchema.safeParse(formObject(form));
  if (!parsed.success) return { errors: firstIssues(parsed.error.issues) };
  const d = parsed.data;
  const taken = await db.select({ name: wards.name }).from(wards).where(and(eq(wards.schoolId, schoolId), eq(wards.isActive, true)));
  if (taken.some((w) => w.name.toLowerCase() === d.name.toLowerCase())) return { errors: { name: 'A ward with this name already exists.' } };

  const now = new Date().toISOString();
  const ward = await db.transaction(async (tx) => {
    const [w] = await tx.insert(wards).values({ schoolId, name: d.name, gender: d.gender, createdAt: now, updatedAt: now }).returning({ id: wards.id });
    const labels = bedLabels(d.name, d.prefix, d.beds);
    if (labels.length) await tx.insert(beds).values(labels.map((label) => ({ schoolId, wardId: w!.id, label, createdAt: now, updatedAt: now })));
    return w!;
  });
  await audit(session, 'create', ward.id, `Added ward ${d.name} with ${d.beds} bed${d.beds === 1 ? '' : 's'}`);
  revalidatePath('/admin/wards');
  return { saved: `Added ${d.name}.` };
}

export async function closeWard(wardId: number): Promise<SickbayFormState> {
  const session = await gate();
  const schoolId = session.user.schoolId;
  const [ward] = await db.select().from(wards).where(and(eq(wards.id, wardId), eq(wards.schoolId, schoolId), eq(wards.isActive, true))).limit(1);
  if (!ward) return { message: 'This ward is already closed.' };
  const bedIds = (await db.select({ id: beds.id }).from(beds).where(eq(beds.wardId, wardId))).map((b) => b.id);
  if (bedIds.length) {
    const [busy] = await db.select({ id: sickbayAdmissions.id }).from(sickbayAdmissions).where(and(inArray(sickbayAdmissions.bedId, bedIds), eq(sickbayAdmissions.status, 'admitted'))).limit(1);
    if (busy) return { message: 'Someone is admitted in this ward. Discharge them first.' };
  }
  const now = new Date().toISOString();
  await db.transaction(async (tx) => {
    await tx.update(wards).set({ isActive: false, updatedAt: now }).where(eq(wards.id, wardId));
    await tx.update(beds).set({ isActive: false, updatedAt: now }).where(eq(beds.wardId, wardId));
  });
  await audit(session, 'update', wardId, `Closed ward ${ward.name}`);
  revalidatePath('/admin/wards');
  return { saved: 'Ward closed. Past admissions are kept.' };
}

export async function addBed(wardId: number, _prev: SickbayFormState, form: FormData): Promise<SickbayFormState> {
  const session = await gate();
  const schoolId = session.user.schoolId;
  const parsed = bedInputSchema.safeParse(formObject(form));
  if (!parsed.success) return { errors: firstIssues(parsed.error.issues) };
  const [ward] = await db.select().from(wards).where(and(eq(wards.id, wardId), eq(wards.schoolId, schoolId), eq(wards.isActive, true))).limit(1);
  if (!ward) return { message: 'This ward is closed.' };
  const existing = await db.select({ label: beds.label }).from(beds).where(and(eq(beds.wardId, wardId), eq(beds.isActive, true)));
  if (existing.some((b) => b.label.toLowerCase() === parsed.data.label.toLowerCase())) return { errors: { label: 'This ward already has a bed with that label.' } };
  const now = new Date().toISOString();
  const [bed] = await db.insert(beds).values({ schoolId, wardId, label: parsed.data.label, createdAt: now, updatedAt: now }).returning({ id: beds.id });
  await audit(session, 'create', bed!.id, `Added bed ${parsed.data.label} to ${ward.name}`);
  revalidatePath('/admin/wards');
  return { saved: `Added ${parsed.data.label}.` };
}

export async function removeBed(bedId: number): Promise<SickbayFormState> {
  const session = await gate();
  const [bed] = await db.select().from(beds).where(and(eq(beds.id, bedId), eq(beds.schoolId, session.user.schoolId), eq(beds.isActive, true))).limit(1);
  if (!bed) return { message: 'This bed is already out of use.' };
  const [busy] = await db.select({ id: sickbayAdmissions.id }).from(sickbayAdmissions).where(and(eq(sickbayAdmissions.bedId, bedId), eq(sickbayAdmissions.status, 'admitted'))).limit(1);
  if (busy) return { message: 'Someone is in this bed.' };
  await db.update(beds).set({ isActive: false, updatedAt: new Date().toISOString() }).where(eq(beds.id, bedId));
  await audit(session, 'update', bedId, `Took bed ${bed.label} out of use`);
  revalidatePath('/admin/wards');
  return { saved: 'Bed removed from use.' };
}
