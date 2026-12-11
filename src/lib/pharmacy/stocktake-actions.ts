'use server';

import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { recordAudit } from '@/lib/audit';
import { db } from '@/lib/db';
import { dosingTemplates, items, stocktakeLines } from '@/lib/db/schema';
import { parseCounts, stocktakeInputSchema, templateInputSchema } from '@/lib/domain/pharmacy/stocktake';
import { FREQUENCIES } from '@/lib/domain/pharmacy/prescribing';
import { requirePharmacy } from './access';
import type { PharmacyFormState } from './actions';
import { StockError } from './stock-service';
import { finaliseStocktake, saveCounts, startStocktake } from './stocktake';

const firstIssues = (issues: { path: PropertyKey[]; message: string }[]) => {
  const errors: Record<string, string> = {};
  for (const issue of issues) errors[String(issue.path[0])] ??= issue.message;
  return errors;
};
const formObject = (form: FormData) => Object.fromEntries([...form.entries()].filter(([k, v]) => typeof v === 'string' && !k.startsWith('$ACTION'))) as Record<string, string>;

// ------------------------------------------------------------------------------------------------- stock-take

export async function beginStocktake(_prev: PharmacyFormState, form: FormData): Promise<PharmacyFormState> {
  const session = await requirePharmacy('pharmacy.stocktake');
  const parsed = stocktakeInputSchema.safeParse(formObject(form));
  if (!parsed.success) return { errors: firstIssues(parsed.error.issues) };
  let created: { id: number; reference: string };
  try {
    created = await startStocktake(session.user.schoolId, session.user.id, parsed.data);
  } catch (error) {
    if (error instanceof StockError) return { message: error.message };
    throw error;
  }
  await recordAudit({ event: 'create', schoolId: session.user.schoolId, userId: session.user.id, userName: session.user.name, type: 'stocktakes', id: created.id, description: `Started stock-take ${created.reference}: ${parsed.data.title}` });
  revalidatePath('/pharmacy/stock-take');
  redirect(`/pharmacy/stock-take/${created.id}`);
}

/** Saves the counts typed so far; with `finalise` it also posts the differences to the stock ledger and closes the count. */
export async function submitCounts(id: number, _prev: PharmacyFormState, form: FormData): Promise<PharmacyFormState> {
  const session = await requirePharmacy('pharmacy.stocktake');
  const schoolId = session.user.schoolId;
  const lines = await db
    .select({ id: stocktakeLines.id })
    .from(stocktakeLines)
    .where(eq(stocktakeLines.stocktakeId, id));
  const { counts, errors } = parseCounts(form, lines.map((l) => l.id));
  if (Object.keys(errors).length > 0) return { errors, message: 'Some counts need correcting. Nothing was saved.' };
  const finalise = form.get('finalise') === '1';
  try {
    await saveCounts(schoolId, id, counts);
    if (finalise) {
      const done = await finaliseStocktake(schoolId, id, session.user.id);
      await recordAudit({ event: 'update', schoolId, userId: session.user.id, userName: session.user.name, type: 'stocktakes', id, description: `Finalised stock-take ${done.reference}: ${done.adjusted} batch${done.adjusted === 1 ? '' : 'es'} adjusted` });
      revalidatePath('/pharmacy', 'layout');
      return { saved: 'Stock-take finalised. Stock balances now match the count.' };
    }
  } catch (error) {
    if (error instanceof StockError) return { message: error.message };
    throw error;
  }
  revalidatePath(`/pharmacy/stock-take/${id}`);
  return { saved: 'Counts saved.' };
}

// ------------------------------------------------------------------------------------------------- dosing templates

export async function saveTemplate(id: number | null, _prev: PharmacyFormState, form: FormData): Promise<PharmacyFormState> {
  const session = await requirePharmacy('pharmacy.catalogue');
  const schoolId = session.user.schoolId;
  const parsed = templateInputSchema.safeParse(formObject(form));
  if (!parsed.success) return { errors: firstIssues(parsed.error.issues) };
  const d = parsed.data;
  const [drug] = await db.select({ id: items.id, name: items.genericName }).from(items).where(and(eq(items.id, d.itemId), eq(items.schoolId, schoolId), eq(items.type, 'drug'))).limit(1);
  if (!drug) return { errors: { itemId: 'Choose a drug from the list.' } };
  const now = new Date().toISOString();
  const values = { name: d.name, conditionName: d.conditionName, itemId: d.itemId, weightMinKg: d.weightMinKg === null ? null : String(d.weightMinKg), weightMaxKg: d.weightMaxKg === null ? null : String(d.weightMaxKg), doseQty: String(d.doseQty), frequency: d.frequency, dosesPerDay: FREQUENCIES[d.frequency].perDay, route: d.route, durationDays: d.durationDays, instructions: d.instructions, isActive: id === null ? true : d.isActive, updatedAt: now };
  if (id === null) {
    const [row] = await db.insert(dosingTemplates).values({ schoolId, ...values, createdAt: now }).returning({ id: dosingTemplates.id });
    await recordAudit({ event: 'create', schoolId, userId: session.user.id, userName: session.user.name, type: 'dosing_templates', id: row!.id, description: `Added dosing template ${d.name} (${drug.name})` });
    revalidatePath('/pharmacy/dosing');
    return { saved: 'Dosing template added.' };
  }
  const [row] = await db.update(dosingTemplates).set(values).where(and(eq(dosingTemplates.id, id), eq(dosingTemplates.schoolId, schoolId))).returning({ id: dosingTemplates.id });
  if (!row) return { message: 'That template no longer exists.' };
  await recordAudit({ event: 'update', schoolId, userId: session.user.id, userName: session.user.name, type: 'dosing_templates', id, description: `Updated dosing template ${d.name}` });
  revalidatePath('/pharmacy/dosing');
  return { saved: 'Dosing template updated.' };
}

export async function deleteTemplate(id: number): Promise<void> {
  const session = await requirePharmacy('pharmacy.catalogue');
  const [row] = await db.delete(dosingTemplates).where(and(eq(dosingTemplates.id, id), eq(dosingTemplates.schoolId, session.user.schoolId))).returning({ name: dosingTemplates.name });
  if (row) await recordAudit({ event: 'delete', schoolId: session.user.schoolId, userId: session.user.id, userName: session.user.name, type: 'dosing_templates', id, description: `Removed dosing template ${row.name}` });
  revalidatePath('/pharmacy/dosing');
}
