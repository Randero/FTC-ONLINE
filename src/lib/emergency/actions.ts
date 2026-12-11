'use server';

import { and, eq, isNull } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { notFound, redirect } from 'next/navigation';
import { recordAudit } from '@/lib/audit';
import { requirePermission } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { emergencies, firstAidKitItems, firstAidKits, firstAidRestocks, patients, visits } from '@/lib/db/schema';
import { describeChange, emergencyInputSchema, emergencyUpdateSchema, kitInputSchema, kitStatusFor, parseKitCheck, STANDARD_KIT_ITEMS } from '@/lib/domain/emergency/rules';
import { canViewRestricted } from '@/lib/domain/visits/rules';
import { nextSequence } from '@/lib/patients/sequence';
import { getTerms } from '@/lib/terminology';
import { clinicLocalToDate, todayIso } from '@/lib/time';

export interface EmergencyFormState {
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
  const session = await requirePermission('emergencies.manage');
  if (!(await getTerms(session.user.schoolId)).features.emergency) notFound();
  return session;
}
type Session = Awaited<ReturnType<typeof gate>>;
const audit = (s: Session, event: 'create' | 'update', type: string, id: number, description: string, patientId?: number | null) =>
  recordAudit({ event, schoolId: s.user.schoolId, userId: s.user.id, userName: s.user.name, type, id, patientId: patientId ?? undefined, description });

export async function recordEmergency(_prev: EmergencyFormState, form: FormData): Promise<EmergencyFormState> {
  const session = await gate();
  const schoolId = session.user.schoolId;
  const parsed = emergencyInputSchema.safeParse(formObject(form));
  if (!parsed.success) return { errors: firstIssues(parsed.error.issues) };
  const d = parsed.data;
  const occurred = clinicLocalToDate(d.occurredAt);
  if (!occurred) return { errors: { occurredAt: 'Enter a valid date and time.' } };
  if (occurred.getTime() > Date.now() + 60_000) return { errors: { occurredAt: 'That time has not happened yet.' } };

  if (d.patientId) {
    const [p] = await db.select({ id: patients.id }).from(patients).where(and(eq(patients.id, d.patientId), eq(patients.schoolId, schoolId), isNull(patients.deletedAt))).limit(1);
    if (!p) return { errors: { patientId: 'Choose a patient from the list.' } };
  }
  if (d.visitId) {
    const [v] = await db.select().from(visits).where(and(eq(visits.id, d.visitId), eq(visits.schoolId, schoolId), isNull(visits.deletedAt))).limit(1);
    if (!v || (d.patientId && v.patientId !== d.patientId)) return { errors: { visitId: 'That visit belongs to someone else.' } };
    if (!canViewRestricted(v.restrictedCategory, session.restrictedAccess)) redirect('/forbidden');
  }

  const now = new Date().toISOString();
  const created = await db.transaction(async (tx) => {
    const emergencyNo = await nextSequence(tx, schoolId, 'emergency_no', `EMG-${String(new Date().getFullYear()).slice(2)}`, 5);
    const [row] = await tx
      .insert(emergencies)
      .values({ schoolId, emergencyNo, patientId: d.patientId, visitId: d.visitId, occurredAt: occurred.toISOString(), eventType: d.eventType, event: d.event, location: d.location, actionsTaken: d.actionsTaken, staffPresent: d.staffPresent, outcome: d.outcome, recordedBy: session.user.id, createdAt: now, updatedAt: now })
      .returning({ id: emergencies.id, emergencyNo: emergencies.emergencyNo });
    return row!;
  });
  await audit(session, 'create', 'emergencies', created.id, `Recorded emergency ${created.emergencyNo}: ${d.event}`, d.patientId);
  revalidatePath('/emergency/records');
  redirect(`/emergency/records/${created.id}?done=created`);
}

export async function updateEmergency(emergencyId: number, _prev: EmergencyFormState, form: FormData): Promise<EmergencyFormState> {
  const session = await gate();
  const parsed = emergencyUpdateSchema.safeParse(formObject(form));
  if (!parsed.success) return { errors: firstIssues(parsed.error.issues) };
  const [e] = await db.select().from(emergencies).where(and(eq(emergencies.id, emergencyId), eq(emergencies.schoolId, session.user.schoolId), isNull(emergencies.deletedAt))).limit(1);
  if (!e) notFound();
  await db.update(emergencies).set({ ...parsed.data, updatedAt: new Date().toISOString() }).where(eq(emergencies.id, emergencyId));
  await audit(session, 'update', 'emergencies', emergencyId, `Updated emergency ${e.emergencyNo}`, e.patientId);
  revalidatePath(`/emergency/records/${emergencyId}`);
  return { saved: 'Emergency record updated.' };
}

// ------------------------------------------------------------------------------------------------- first-aid kits
export async function addKit(_prev: EmergencyFormState, form: FormData): Promise<EmergencyFormState> {
  const session = await gate();
  const schoolId = session.user.schoolId;
  const parsed = kitInputSchema.pick({ name: true, location: true, custodian: true }).safeParse(formObject(form));
  if (!parsed.success) return { errors: firstIssues(parsed.error.issues) };
  const now = new Date().toISOString();
  const kit = await db.transaction(async (tx) => {
    const [k] = await tx.insert(firstAidKits).values({ schoolId, ...parsed.data, status: 'ok', createdAt: now, updatedAt: now }).returning({ id: firstAidKits.id });
    await tx.insert(firstAidKitItems).values(STANDARD_KIT_ITEMS.map(([name, qty]) => ({ firstAidKitId: k!.id, name, expectedQty: qty, currentQty: qty })));
    return k!;
  });
  await audit(session, 'create', 'first_aid_kits', kit.id, `Added first-aid kit ${parsed.data.name}`);
  revalidatePath('/emergency/kits');
  redirect(`/emergency/kits/${kit.id}?done=added`);
}

async function loadKit(session: Session, kitId: number) {
  const [kit] = await db.select().from(firstAidKits).where(and(eq(firstAidKits.id, kitId), eq(firstAidKits.schoolId, session.user.schoolId), eq(firstAidKits.isActive, true))).limit(1);
  if (!kit) notFound();
  return kit;
}

export async function updateKit(kitId: number, _prev: EmergencyFormState, form: FormData): Promise<EmergencyFormState> {
  const session = await gate();
  const parsed = kitInputSchema.safeParse(formObject(form));
  if (!parsed.success) return { errors: firstIssues(parsed.error.issues) };
  const kit = await loadKit(session, kitId);
  const d = parsed.data;
  const now = new Date().toISOString();
  await db.transaction(async (tx) => {
    await tx.update(firstAidKits).set({ name: d.name, location: d.location, custodian: d.custodian, updatedAt: now }).where(eq(firstAidKits.id, kitId));
    if (d.newItem) await tx.insert(firstAidKitItems).values({ firstAidKitId: kitId, name: d.newItem, expectedQty: d.newExpected ?? 1, currentQty: 0 });
  });
  await audit(session, 'update', 'first_aid_kits', kitId, `Updated first-aid kit ${kit.name}${d.newItem ? `, added ${d.newItem}` : ''}`);
  revalidatePath(`/emergency/kits/${kitId}`);
  revalidatePath('/emergency/kits');
  return { saved: d.newItem ? `Kit updated. ${d.newItem} added: enter how many are in the box in the check.` : 'Kit updated.' };
}

/** A check or restock: records what is in the box now and when each item expires, and notes what changed. */
export async function checkKit(kitId: number, _prev: EmergencyFormState, form: FormData): Promise<EmergencyFormState> {
  const session = await gate();
  const kit = await loadKit(session, kitId);
  const items = await db.select().from(firstAidKitItems).where(eq(firstAidKitItems.firstAidKitId, kitId));
  const parsed = parseKitCheck(formObject(form), items.map((i) => i.id));
  if (Object.keys(parsed.errors).length) return { errors: parsed.errors, message: 'Some entries need correcting.' };

  const today = todayIso();
  const now = new Date().toISOString();
  const changes: string[] = [];
  const after = items.map((item) => {
    const row = parsed.rows.find((r) => r.id === item.id)!;
    const currentQty = row.qty ?? item.currentQty;
    if (row.qty !== null && row.qty !== item.currentQty) changes.push(describeChange(item.name, item.currentQty, row.qty));
    return { ...item, currentQty, expiresOn: row.expiresOn };
  });
  const status = kitStatusFor(after, today);
  await db.transaction(async (tx) => {
    for (const item of after) await tx.update(firstAidKitItems).set({ currentQty: item.currentQty, expiresOn: item.expiresOn }).where(eq(firstAidKitItems.id, item.id));
    await tx.update(firstAidKits).set({ lastCheckedOn: today, status, updatedAt: now }).where(eq(firstAidKits.id, kitId));
    const notes = [parsed.notes, changes.length ? changes.join('; ') : null].filter(Boolean).join('\n');
    await tx.insert(firstAidRestocks).values({ firstAidKitId: kitId, restockedOn: today, restockedBy: session.user.id, notes: notes || null, createdAt: now, updatedAt: now });
  });
  await audit(session, 'update', 'first_aid_kits', kitId, `Checked first-aid kit ${kit.name}: ${status === 'ok' ? 'complete and in date' : 'needs attention'}`);
  revalidatePath(`/emergency/kits/${kitId}`);
  revalidatePath('/emergency/kits');
  return { saved: status === 'ok' ? 'Kit check saved: complete and in date.' : 'Kit check saved. Some items still need attention.' };
}
