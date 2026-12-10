import { z } from 'zod';

/** Pharmacy stock rules, ported from the PHP system (StockService, Item, StockBatch). Pure functions: no database here. */

export const ITEM_TYPES = { drug: 'Drug', consumable: 'Consumable', equipment: 'Equipment' } as const;
export type ItemType = keyof typeof ITEM_TYPES;
export const ITEM_FORMS = ['tablet', 'capsule', 'syrup', 'suspension', 'injection', 'cream', 'ointment', 'drops', 'inhaler', 'sachet', 'lotion', 'suppository', 'solution', 'other'] as const;

export const MOVEMENT_TYPES = { received: 'Received', dispensed: 'Dispensed', transferred: 'Transferred', damaged: 'Damaged', expired: 'Expired', returned: 'Returned', adjusted: 'Adjusted', stocktake: 'Stock-take' } as const;
export type MovementType = keyof typeof MOVEMENT_TYPES;
/** The reasons stock can be taken out of, or put back into, one batch by hand. */
export const ADJUST_TYPES = ['damaged', 'expired', 'returned', 'adjusted', 'transferred'] as const;

/** Stock is shown as "expiring soon" this many days ahead. */
export const EXPIRY_WARNING_DAYS = 90;

export const round2 = (n: number): number => Math.round(n * 100) / 100;
/** "12", "12.5", never "12.00". */
export const formatQty = (n: number): string => String(round2(n));

const DAY = 86_400_000;
/** Whole days from `today` to a "YYYY-MM-DD" date; negative when it has passed. */
export function daysUntil(date: string, today: string): number {
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY);
}

export function addDaysIso(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);
}

export type ExpiryState = 'none' | 'expired' | 'soon30' | 'soon60' | 'soon90' | 'ok';
export function expiryState(expiresOn: string | null, today: string): ExpiryState {
  if (!expiresOn) return 'none';
  const d = daysUntil(expiresOn, today);
  if (d < 0) return 'expired';
  if (d <= 30) return 'soon30';
  if (d <= 60) return 'soon60';
  if (d <= 90) return 'soon90';
  return 'ok';
}

export interface BatchLike {
  id: number;
  quantityRemaining: number;
  isQuarantined: boolean;
  expiresOn: string | null;
}

/** Can be dispensed: stock left, not quarantined and not past its expiry date. */
export function isUsableBatch(b: BatchLike, today: string): boolean {
  return b.quantityRemaining > 0 && !b.isQuarantined && (b.expiresOn === null || b.expiresOn >= today);
}

/** Earliest expiry first; batches with no expiry date last; then oldest first. */
export function fefoOrder<T extends BatchLike>(batches: readonly T[]): T[] {
  return [...batches].sort((a, b) => {
    if ((a.expiresOn === null) !== (b.expiresOn === null)) return a.expiresOn === null ? 1 : -1;
    if (a.expiresOn !== b.expiresOn) return (a.expiresOn ?? '') < (b.expiresOn ?? '') ? -1 : 1;
    return a.id - b.id;
  });
}

export type TakePlan =
  | { ok: true; allocations: { batchId: number; quantity: number }[] }
  | { ok: false; available: number; expiredBlocked: number };

/** Which batches a dispensing comes from, earliest expiry first. Never touches expired, quarantined or empty batches. */
export function planTake(batches: readonly BatchLike[], qty: number, today: string): TakePlan {
  const usable = fefoOrder(batches.filter((b) => isUsableBatch(b, today)));
  const available = round2(usable.reduce((n, b) => n + b.quantityRemaining, 0));
  if (qty <= 0 || available + 0.0001 < qty) {
    const expiredBlocked = round2(batches.filter((b) => b.expiresOn !== null && b.expiresOn < today && b.quantityRemaining > 0).reduce((n, b) => n + b.quantityRemaining, 0));
    return { ok: false, available, expiredBlocked };
  }
  let left = qty;
  const allocations: { batchId: number; quantity: number }[] = [];
  for (const b of usable) {
    if (left <= 0.0001) break;
    const use = Math.min(left, b.quantityRemaining);
    allocations.push({ batchId: b.id, quantity: round2(use) });
    left = round2(left - use);
  }
  return { ok: true, allocations };
}

export type StockLevel = 'out' | 'low' | 'ok';
export function stockLevel(usable: number, reorderLevel: number): StockLevel {
  if (usable <= 0) return 'out';
  if (reorderLevel > 0 && usable <= reorderLevel) return 'low';
  return 'ok';
}

/** The message for a refused dispensing. */
export function shortageMessage(name: string, unit: string, plan: Extract<TakePlan, { ok: false }>, qty: number): string {
  if (qty <= 0) return 'Quantity must be greater than zero.';
  const blocked = plan.expiredBlocked > 0 ? ` (${formatQty(plan.expiredBlocked)} more are expired and blocked)` : '';
  return `Only ${formatQty(plan.available)} ${unit} of ${name} can be dispensed${blocked}.`;
}

// ------------------------------------------------------------------------------------------------- input rules

const text = (max: number) => z.string().trim().max(max, `Use at most ${max} characters.`).optional().transform((v) => (v ? v : null));
const money = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? Number(v.replace(',', '.')) : 0))
  .pipe(z.number('Enter a number.').min(0, 'Cannot be negative.').max(99_999_999, 'That is too large.'));
const optionalNumber = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? Number(v.replace(',', '.')) : null))
  .pipe(z.number('Enter a number.').min(0, 'Cannot be negative.').max(99_999_999, 'That is too large.').nullable());

export const itemInputSchema = z.object({
  type: z.enum(['drug', 'consumable', 'equipment'], 'Choose a type.'),
  genericName: z.string().trim().min(2, 'Enter the name.').max(150, 'Use at most 150 characters.'),
  brandName: text(150),
  form: text(30),
  strength: text(60),
  unit: z.string().trim().min(1, 'Enter the unit, for example tablet.').max(20, 'Use at most 20 characters.'),
  category: text(60),
  drugClass: text(60),
  strengthMg: optionalNumber,
  maxSingleMgPerKg: optionalNumber,
  maxDailyMgPerKg: optionalNumber,
  reorderLevel: money,
  unitCost: money,
  shelfLocation: text(100),
  trackExpiry: z.string().optional().transform((v) => v === 'on'),
  isActive: z.string().optional().transform((v) => v === 'on'),
});
export type ItemInput = z.infer<typeof itemInputSchema>;

export const supplierInputSchema = z.object({
  name: z.string().trim().min(2, 'Enter the supplier name.').max(150, 'Use at most 150 characters.'),
  contactPerson: text(150),
  phone: text(40),
  email: z
    .string()
    .trim()
    .max(150)
    .optional()
    .transform((v) => (v ? v : null))
    .pipe(z.email('Enter a valid email address.').nullable()),
  address: text(500),
  notes: text(1000),
  isActive: z.string().optional().transform((v) => v === 'on'),
});

export const adjustInputSchema = z.object({
  type: z.enum(ADJUST_TYPES, 'Choose what happened.'),
  quantity: z
    .string()
    .trim()
    .transform((v) => Number(v.replace(',', '.')))
    .pipe(z.number('Enter a number.').gt(0, 'Enter a quantity above zero.').max(99_999_999, 'That is too large.')),
  direction: z.enum(['in', 'out']).optional(),
  reason: z.string().trim().min(3, 'Say why.').max(255, 'Use at most 255 characters.'),
});

/** The signed change to a batch: damaged, expired, returned and transferred always reduce it; "adjusted" can go either way. */
export function adjustDelta(type: (typeof ADJUST_TYPES)[number], quantity: number, direction: 'in' | 'out' | undefined): number {
  return type === 'adjusted' && direction === 'in' ? quantity : -quantity;
}

export interface ReceiptLine {
  itemId: number;
  batchNo: string;
  quantity: number;
  unitCost: number;
  manufacturedOn: string | null;
  expiresOn: string | null;
}
export interface ReceiptHeader {
  supplierId: number | null;
  invoiceNo: string | null;
  receivedOn: string;
  notes: string | null;
}

export interface ReceiptItemInfo { name: string; trackExpiry: boolean }

const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));

/**
 * Reads a goods-received form: a header, then repeated line fields (lineItem, lineBatch, lineQty, lineCost, lineMfg, lineExp).
 * Rows with no item chosen are ignored. Stock that expires must carry an expiry date that has not already passed.
 * Errors are keyed "header", "lines" or "<row>:<field>".
 */
export function parseReceiptForm(
  form: FormData,
  items: ReadonlyMap<number, ReceiptItemInfo>,
  today: string,
): { ok: true; header: ReceiptHeader; lines: ReceiptLine[] } | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const s = (k: string) => String(form.get(k) ?? '').trim();
  const receivedOn = s('receivedOn');
  if (!isDate(receivedOn)) errors.receivedOn = 'Enter the date received.';
  else if (receivedOn > today) errors.receivedOn = 'The date received cannot be in the future.';
  const supplier = s('supplierId');
  const invoice = s('invoiceNo').slice(0, 100);
  const notes = s('notes').slice(0, 500);

  const col = (k: string) => form.getAll(k).map((v) => String(v).trim());
  const [itemIds, batches, qtys, costs, mfgs, exps] = ['lineItem', 'lineBatch', 'lineQty', 'lineCost', 'lineMfg', 'lineExp'].map(col);
  const lines: ReceiptLine[] = [];
  (itemIds ?? []).forEach((raw, i) => {
    if (!raw) return;
    const itemId = Number(raw);
    const info = items.get(itemId);
    const at = (field: string, message: string) => (errors[`${i}:${field}`] ??= message);
    if (!info) return void at('item', 'Choose an item from the list.');
    const batchNo = (batches?.[i] ?? '').slice(0, 60);
    if (!batchNo) at('batch', `${info.name}: enter the batch number.`);
    const quantity = Number((qtys?.[i] ?? '').replace(',', '.'));
    if (!Number.isFinite(quantity) || quantity <= 0) at('qty', `${info.name}: enter a quantity above zero.`);
    const unitCost = (costs?.[i] ?? '') === '' ? 0 : Number((costs?.[i] ?? '').replace(',', '.'));
    if (!Number.isFinite(unitCost) || unitCost < 0) at('cost', `${info.name}: the cost cannot be negative.`);
    const mfg = mfgs?.[i] ? mfgs[i]! : null;
    const exp = exps?.[i] ? exps[i]! : null;
    if (mfg && !isDate(mfg)) at('mfg', `${info.name}: enter a valid manufacture date.`);
    if (exp && !isDate(exp)) at('exp', `${info.name}: enter a valid expiry date.`);
    else if (info.trackExpiry && !exp) at('exp', `${info.name}: enter the expiry date.`);
    else if (exp && exp < today) at('exp', `${info.name}: this batch has already expired and cannot be received.`);
    if (mfg && exp && isDate(mfg) && isDate(exp) && mfg > exp) at('mfg', `${info.name}: the manufacture date is after the expiry date.`);
    lines.push({ itemId, batchNo, quantity: round2(quantity), unitCost: round2(unitCost), manufacturedOn: mfg, expiresOn: exp });
  });
  if (lines.length === 0) errors.lines = 'Add at least one item.';
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, header: { supplierId: /^\d+$/.test(supplier) ? Number(supplier) : null, invoiceNo: invoice || null, receivedOn, notes: notes || null }, lines };
}

export const receiptTotal = (lines: readonly ReceiptLine[]): number => round2(lines.reduce((n, l) => n + l.quantity * l.unitCost, 0));
