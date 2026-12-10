'use server';

import { and, eq, isNull } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { recordAudit } from '@/lib/audit';
import type { StaffSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { items, suppliers } from '@/lib/db/schema';
import { adjustInputSchema, formatQty, itemInputSchema, parseReceiptForm, supplierInputSchema, MOVEMENT_TYPES } from '@/lib/domain/pharmacy/stock';
import { todayIso } from '@/lib/time';
import { requirePharmacy } from './access';
import { activeItems, displayName } from './queries';
import { adjustBatch, receiveStock, setQuarantine, StockError, writeOffExpired } from './stock-service';

export interface PharmacyFormState {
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
const who = (s: StaffSession) => ({ schoolId: s.user.schoolId, userId: s.user.id, userName: s.user.name });
const decimal = (n: number | null) => (n === null ? null : String(n));

// ------------------------------------------------------------------------------------------------- catalogue

function itemValues(d: ReturnType<typeof itemInputSchema.parse>) {
  return {
    type: d.type,
    genericName: d.genericName,
    brandName: d.brandName,
    form: d.form,
    strength: d.strength,
    unit: d.unit,
    category: d.category,
    drugClass: d.drugClass,
    strengthMg: decimal(d.strengthMg),
    maxSingleMgPerKg: decimal(d.maxSingleMgPerKg),
    maxDailyMgPerKg: decimal(d.maxDailyMgPerKg),
    reorderLevel: String(d.reorderLevel),
    unitCost: String(d.unitCost),
    shelfLocation: d.shelfLocation,
    trackExpiry: d.trackExpiry,
    isActive: d.isActive,
  };
}

/** The same drug (name, strength, form) twice would split its stock, so it is refused. */
async function duplicateItem(schoolId: number, d: { genericName: string; strength: string | null; form: string | null }, exceptId?: number) {
  const rows = await db.select({ id: items.id, genericName: items.genericName, strength: items.strength, form: items.form }).from(items).where(and(eq(items.schoolId, schoolId), isNull(items.deletedAt)));
  const same = (a: string | null, b: string | null) => (a ?? '').trim().toLowerCase() === (b ?? '').trim().toLowerCase();
  return rows.some((r) => r.id !== exceptId && same(r.genericName, d.genericName) && same(r.strength, d.strength) && same(r.form, d.form));
}

export async function createItem(_previous: PharmacyFormState, form: FormData): Promise<PharmacyFormState> {
  const session = await requirePharmacy('pharmacy.catalogue');
  const parsed = itemInputSchema.safeParse(formObject(form));
  if (!parsed.success) return { errors: firstIssues(parsed.error.issues) };
  const d = parsed.data;
  if (await duplicateItem(session.user.schoolId, d)) return { errors: { genericName: 'This item is already in the catalogue with the same strength and form.' } };
  const now = new Date().toISOString();
  const [row] = await db.insert(items).values({ schoolId: session.user.schoolId, ...itemValues(d), createdAt: now, updatedAt: now }).returning({ id: items.id });
  await recordAudit({ event: 'create', ...who(session), type: 'items', id: row!.id, description: `Added ${displayName(d)} to the pharmacy catalogue` });
  revalidatePath('/pharmacy/stock');
  redirect(`/pharmacy/stock/${row!.id}?done=created`);
}

export async function updateItem(id: number, _previous: PharmacyFormState, form: FormData): Promise<PharmacyFormState> {
  const session = await requirePharmacy('pharmacy.catalogue');
  const parsed = itemInputSchema.safeParse(formObject(form));
  if (!parsed.success) return { errors: firstIssues(parsed.error.issues) };
  const d = parsed.data;
  const schoolId = session.user.schoolId;
  const [before] = await db.select().from(items).where(and(eq(items.id, id), eq(items.schoolId, schoolId), isNull(items.deletedAt))).limit(1);
  if (!before) return { message: 'That item no longer exists.' };
  if (await duplicateItem(schoolId, d, id)) return { errors: { genericName: 'Another item already has this name, strength and form.' } };
  await db.update(items).set({ ...itemValues(d), updatedAt: new Date().toISOString() }).where(and(eq(items.id, id), eq(items.schoolId, schoolId)));
  await recordAudit({
    event: 'update',
    ...who(session),
    type: 'items',
    id,
    description: `Updated ${displayName(d)} in the pharmacy catalogue`,
    old: { name: before.genericName, strength: before.strength, form: before.form, reorderLevel: before.reorderLevel, unitCost: before.unitCost, active: before.isActive },
    new: { name: d.genericName, strength: d.strength, form: d.form, reorderLevel: d.reorderLevel, unitCost: d.unitCost, active: d.isActive },
  });
  revalidatePath('/pharmacy/stock');
  revalidatePath(`/pharmacy/stock/${id}`);
  return { saved: 'Saved.' };
}

// ------------------------------------------------------------------------------------------------- batches

export async function adjustStock(batchId: number, _previous: PharmacyFormState, form: FormData): Promise<PharmacyFormState> {
  const session = await requirePharmacy('pharmacy.adjust');
  const parsed = adjustInputSchema.safeParse(formObject(form));
  if (!parsed.success) return { errors: firstIssues(parsed.error.issues) };
  const d = parsed.data;
  try {
    const result = await adjustBatch(session.user.schoolId, batchId, d.type, d.quantity, d.direction, d.reason, session.user.id);
    await recordAudit({ event: 'update', ...who(session), type: 'stock_batches', id: batchId, description: `${MOVEMENT_TYPES[d.type]}: ${result.delta > 0 ? '+' : ''}${formatQty(result.delta)} ${result.unit} (${d.reason})` });
  } catch (error) {
    if (error instanceof StockError) return { message: error.message };
    throw error;
  }
  revalidatePath('/pharmacy', 'layout');
  return { saved: 'Stock updated.' };
}

export async function toggleQuarantine(batchId: number): Promise<PharmacyFormState> {
  const session = await requirePharmacy('pharmacy.adjust');
  const now = await setQuarantine(session.user.schoolId, batchId);
  if (now === null) return { message: 'That batch no longer exists.' };
  await recordAudit({ event: 'update', ...who(session), type: 'stock_batches', id: batchId, description: now ? 'Quarantined a batch' : 'Released a batch from quarantine' });
  revalidatePath('/pharmacy', 'layout');
  return { saved: now ? 'Batch quarantined. It cannot be dispensed.' : 'Batch released for dispensing.' };
}

export async function writeOffExpiredStock(): Promise<PharmacyFormState> {
  const session = await requirePharmacy('pharmacy.adjust');
  const n = await writeOffExpired(session.user.schoolId, session.user.id, todayIso());
  if (n > 0) await recordAudit({ event: 'update', ...who(session), type: 'stock_batches', description: `Wrote off ${n} expired batch${n === 1 ? '' : 'es'}` });
  revalidatePath('/pharmacy', 'layout');
  return { saved: n ? `${n} expired batch${n === 1 ? '' : 'es'} written off.` : 'There were no expired batches to write off.' };
}

// ------------------------------------------------------------------------------------------------- receiving

export async function receiveGoods(_previous: PharmacyFormState, form: FormData): Promise<PharmacyFormState> {
  const session = await requirePharmacy('pharmacy.receive');
  const schoolId = session.user.schoolId;
  const catalogue = await activeItems(schoolId);
  const known = new Map(catalogue.map((i) => [i.id, { name: displayName(i), trackExpiry: i.trackExpiry }]));
  const parsed = parseReceiptForm(form, known, todayIso());
  if (!parsed.ok) return { errors: parsed.errors, message: 'Some lines need correcting. Nothing was saved.' };
  if (parsed.header.supplierId) {
    const [own] = await db.select({ id: suppliers.id }).from(suppliers).where(and(eq(suppliers.id, parsed.header.supplierId), eq(suppliers.schoolId, schoolId))).limit(1);
    if (!own) return { errors: { supplierId: 'Choose a supplier from the list.' } };
  }
  const receipt = await receiveStock(schoolId, session.user.id, parsed.header, parsed.lines);
  await recordAudit({ event: 'create', ...who(session), type: 'stock_receipts', id: receipt.id, description: `Received stock ${receipt.receiptNo}: ${parsed.lines.length} line${parsed.lines.length === 1 ? '' : 's'}` });
  revalidatePath('/pharmacy', 'layout');
  redirect(`/pharmacy/receipts/${receipt.id}?done=received`);
}

// ------------------------------------------------------------------------------------------------- suppliers

export async function saveSupplier(id: number | null, _previous: PharmacyFormState, form: FormData): Promise<PharmacyFormState> {
  const session = await requirePharmacy('pharmacy.suppliers');
  const schoolId = session.user.schoolId;
  const parsed = supplierInputSchema.safeParse(formObject(form));
  if (!parsed.success) return { errors: firstIssues(parsed.error.issues) };
  const d = parsed.data;
  const values = { name: d.name, contactPerson: d.contactPerson, phone: d.phone, email: d.email, address: d.address, notes: d.notes, isActive: id === null ? true : d.isActive };
  const now = new Date().toISOString();
  if (id === null) {
    const [row] = await db.insert(suppliers).values({ schoolId, ...values, createdAt: now, updatedAt: now }).returning({ id: suppliers.id });
    await recordAudit({ event: 'create', ...who(session), type: 'suppliers', id: row!.id, description: `Added supplier ${d.name}` });
    revalidatePath('/pharmacy/suppliers');
    return { saved: `${d.name} added.` };
  }
  const updated = await db.update(suppliers).set({ ...values, updatedAt: now }).where(and(eq(suppliers.id, id), eq(suppliers.schoolId, schoolId), isNull(suppliers.deletedAt))).returning({ id: suppliers.id });
  if (updated.length === 0) return { message: 'That supplier no longer exists.' };
  await recordAudit({ event: 'update', ...who(session), type: 'suppliers', id, description: `Updated supplier ${d.name}` });
  revalidatePath('/pharmacy/suppliers');
  return { saved: 'Saved.' };
}

export async function archiveSupplier(id: number): Promise<void> {
  const session = await requirePharmacy('pharmacy.suppliers');
  const now = new Date().toISOString();
  const updated = await db.update(suppliers).set({ deletedAt: now, isActive: false, updatedAt: now }).where(and(eq(suppliers.id, id), eq(suppliers.schoolId, session.user.schoolId), isNull(suppliers.deletedAt))).returning({ name: suppliers.name });
  if (updated[0]) await recordAudit({ event: 'delete', ...who(session), type: 'suppliers', id, description: `Archived supplier ${updated[0].name}` });
  revalidatePath('/pharmacy/suppliers');
}

