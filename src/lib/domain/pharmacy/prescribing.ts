import { z } from 'zod';
import { round2 } from './stock';

/** Prescribing rules, ported from the PHP system (PrescriptionSafety and PrescriptionController). Pure functions: no database here. */

export const FREQUENCIES = {
  STAT: { label: 'Immediately (STAT)', perDay: 1 },
  OD: { label: 'Once daily (OD)', perDay: 1 },
  BD: { label: 'Twice daily (BD)', perDay: 2 },
  TDS: { label: 'Three times daily (TDS)', perDay: 3 },
  QDS: { label: 'Four times daily (QDS)', perDay: 4 },
  NOCTE: { label: 'At night (NOCTE)', perDay: 1 },
  PRN: { label: 'When needed (PRN)', perDay: 1 },
} as const;
export type FrequencyKey = keyof typeof FREQUENCIES;
export const FREQUENCY_KEYS = Object.keys(FREQUENCIES) as FrequencyKey[];

export const ROUTES = ['oral', 'IM', 'IV', 'SC', 'topical', 'rectal', 'inhaled', 'eye', 'ear', 'nasal', 'sublingual'] as const;

export const PRESCRIPTION_STATUSES = { pending: 'Waiting to be dispensed', partial: 'Partly dispensed', dispensed: 'Dispensed', cancelled: 'Cancelled' } as const;
export type PrescriptionStatus = keyof typeof PRESCRIPTION_STATUSES;
export const RX_FILTERS = { open: 'Waiting', dispensed: 'Dispensed', cancelled: 'Cancelled' } as const;
export type RxFilter = keyof typeof RX_FILTERS;
export const parseRxFilter = (v: string | undefined): RxFilter => (v && v in RX_FILTERS ? (v as RxFilter) : 'open');

/** How much to supply: one dose, times doses a day, times days. */
export const suggestedQuantity = (doseQty: number, dosesPerDay: number, days: number): number => round2(doseQty * dosesPerDay * days);

// ------------------------------------------------------------------------------------------------- safety checks

export interface SafetyItem {
  id: number;
  genericName: string;
  brandName: string | null;
  strength: string | null;
  form: string | null;
  drugClass: string | null;
  strengthMg: number | null;
  maxSingleMgPerKg: number | null;
  maxDailyMgPerKg: number | null;
}
export interface SafetyAllergy { type: string; allergen: string; severity: string; reaction: string | null }
export interface SafetyMedication { drugName: string; isActive: boolean }
export interface SafetyWarning { level: 'danger' | 'warning'; type: 'allergy' | 'duplicate' | 'dose'; message: string }

const label = (i: SafetyItem) => [i.genericName, i.strength, i.form].filter(Boolean).join(' ');

/** Everyday allergy names mapped to the drug class they mean, so "sulfa" or "aspirin" catch the right drugs. */
const ALIASES: Record<string, string> = {
  sulfa: 'sulfonamide', sulpha: 'sulfonamide', sulphonamide: 'sulfonamide', septrin: 'sulfonamide', cotrimoxazole: 'sulfonamide',
  aspirin: 'nsaid', ibuprofen: 'nsaid', diclofenac: 'nsaid', naproxen: 'nsaid', brufen: 'nsaid', nsaids: 'nsaid',
  penicillins: 'penicillin', amoxil: 'penicillin', augmentin: 'penicillin', ampicillin: 'penicillin', amoxicillin: 'penicillin',
  cephalosporins: 'cephalosporin', ceftriaxone: 'cephalosporin', quinolone: 'fluoroquinolone', ciprofloxacin: 'fluoroquinolone', macrolides: 'macrolide',
  artemether: 'artemisinin', coartem: 'artemisinin', artesunate: 'artemisinin', iodine: 'iodine', steroid: 'corticosteroid', steroids: 'corticosteroid',
};

const norm = (s: string | null | undefined) => (s ?? '').toLowerCase().replace(/[^a-z0-9 ]/g, '').trim();
const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Does an allergy (or a long-term medicine) name this drug: same word, class, alias, or a shared 5-letter stem? */
export function nameMatches(allergen: string, item: Pick<SafetyItem, 'genericName' | 'brandName' | 'drugClass'>): boolean {
  const a = norm(allergen);
  if (a === '') return false;
  const targets = [norm(item.genericName), norm(item.brandName), norm(item.drugClass)].filter(Boolean);
  for (const [word, cls] of Object.entries(ALIASES)) {
    if (new RegExp(`\\b${escapeRegex(word)}\\b`).test(a) && targets.includes(cls)) return true;
  }
  for (const t of targets) {
    if (t.includes(a) || a.includes(t)) return true;
    if (a.length >= 5 && t.length >= 5 && a.slice(0, 5) === t.slice(0, 5)) return true;
  }
  return false;
}

/**
 * The checks run while prescribing: allergy conflicts, duplicate drugs and doses above the weight-based safe limit.
 * `others` are the other drugs on this prescription. The browser shows these as advice; the server runs them again as the rule.
 */
export function checkSafety(input: {
  allergies: readonly SafetyAllergy[];
  medications: readonly SafetyMedication[];
  item: SafetyItem;
  doseQty: number;
  dosesPerDay: number;
  weightKg: number | null;
  others?: readonly SafetyItem[];
}): SafetyWarning[] {
  const { item, doseQty, dosesPerDay, weightKg } = input;
  const out: SafetyWarning[] = [];

  for (const a of input.allergies) {
    if (nameMatches(a.allergen, item)) {
      out.push({ level: 'danger', type: 'allergy', message: `${a.severity.charAt(0).toUpperCase()}${a.severity.slice(1)} allergy on record: ${a.allergen}${a.reaction ? ` (${a.reaction})` : ''}. ${label(item)} may be unsafe.` });
    }
  }

  for (const other of input.others ?? []) {
    if (other.id === item.id) out.push({ level: 'warning', type: 'duplicate', message: `${label(item)} is already prescribed or being taken.` });
    else if (item.drugClass && other.drugClass && item.drugClass.toLowerCase() === other.drugClass.toLowerCase()) {
      out.push({ level: 'warning', type: 'duplicate', message: `Same drug class (${item.drugClass}) as ${label(other)}. Check for duplicate therapy.` });
    }
  }
  for (const med of input.medications) {
    if (med.isActive && nameMatches(med.drugName, item)) out.push({ level: 'warning', type: 'duplicate', message: `Already on long-term medication: ${med.drugName}.` });
  }

  if (weightKg && item.strengthMg) {
    const perKg = (doseQty * item.strengthMg) / weightKg;
    if (item.maxSingleMgPerKg && perKg > item.maxSingleMgPerKg + 0.001) {
      out.push({ level: 'danger', type: 'dose', message: `Single dose of ${perKg.toFixed(1)} mg/kg is above the safe limit of ${item.maxSingleMgPerKg.toFixed(1)} mg/kg for ${weightKg.toFixed(1)} kg body weight.` });
    }
    const dailyPerKg = perKg * Math.max(1, dosesPerDay);
    if (item.maxDailyMgPerKg && dailyPerKg > item.maxDailyMgPerKg + 0.001) {
      out.push({ level: 'danger', type: 'dose', message: `Daily dose of ${dailyPerKg.toFixed(1)} mg/kg is above the safe limit of ${item.maxDailyMgPerKg.toFixed(1)} mg/kg/day for ${weightKg.toFixed(1)} kg body weight.` });
    }
  } else if (!weightKg && item.strengthMg && (item.maxSingleMgPerKg || item.maxDailyMgPerKg)) {
    out.push({ level: 'warning', type: 'dose', message: 'No weight recorded: the dose could not be checked against the weight-based limit.' });
  }
  return out;
}

/** A conflict with an allergy, or a dose above the safe limit, needs a written reason to go ahead. */
export const hasDanger = (warnings: readonly SafetyWarning[]): boolean => warnings.some((w) => w.level === 'danger');

// ------------------------------------------------------------------------------------------------- input

export interface RxLine {
  itemId: number;
  doseQty: number;
  frequency: FrequencyKey;
  dosesPerDay: number;
  route: string;
  durationDays: number;
  quantity: number;
  instructions: string | null;
}
export interface RxInput { weightKg: number | null; notes: string | null; overrideReason: string | null; lines: RxLine[] }

const num = (v: string) => Number(v.replace(',', '.'));

/**
 * Reads a prescription form: weight, notes, override reason, then repeated line fields
 * (rxItem, rxDose, rxFreq, rxRoute, rxDays, rxQty, rxInstr). Rows with no drug are ignored.
 * Errors are keyed "weight", "notes", "lines" or "<row>:<field>".
 */
export function parseRxForm(form: FormData, knownItems: ReadonlyMap<number, string>): { ok: true; input: RxInput } | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const s = (k: string) => String(form.get(k) ?? '').trim();
  let weightKg: number | null = null;
  if (s('weightKg')) {
    weightKg = num(s('weightKg'));
    if (!Number.isFinite(weightKg) || weightKg < 3 || weightKg > 300) errors.weightKg = 'Weight must be between 3 and 300 kg.';
  }
  const notes = s('notes').slice(0, 1000);
  const overrideReason = s('overrideReason').slice(0, 500);

  const col = (k: string) => form.getAll(k).map((v) => String(v).trim());
  const [items, doses, freqs, routes, days, qtys, instr] = ['rxItem', 'rxDose', 'rxFreq', 'rxRoute', 'rxDays', 'rxQty', 'rxInstr'].map(col);
  const lines: RxLine[] = [];
  (items ?? []).forEach((raw, i) => {
    if (!raw) return;
    const at = (f: string, m: string) => (errors[`${i}:${f}`] ??= m);
    const itemId = Number(raw);
    const name = knownItems.get(itemId);
    if (!name) return void at('item', 'Choose a drug from the list.');
    const doseQty = num(doses?.[i] ?? '');
    if (!Number.isFinite(doseQty) || doseQty <= 0 || doseQty > 9999) at('dose', `${name}: enter the dose.`);
    const frequency = (freqs?.[i] ?? '') as FrequencyKey;
    if (!(frequency in FREQUENCIES)) at('freq', `${name}: choose how often.`);
    const route = routes?.[i] ?? '';
    if (!(ROUTES as readonly string[]).includes(route)) at('route', `${name}: choose the route.`);
    const durationDays = Number.parseInt(days?.[i] ?? '', 10);
    if (!Number.isInteger(durationDays) || durationDays < 1 || durationDays > 90) at('days', `${name}: days must be between 1 and 90.`);
    const quantity = num(qtys?.[i] ?? '');
    if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 99999) at('qty', `${name}: enter the quantity to supply.`);
    lines.push({ itemId, doseQty: round2(doseQty), frequency, dosesPerDay: FREQUENCIES[frequency]?.perDay ?? 1, route, durationDays, quantity: round2(quantity), instructions: (instr?.[i] ?? '').slice(0, 255) || null });
  });
  if (lines.length === 0) errors.lines = 'Add at least one drug.';
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, input: { weightKg, notes: notes || null, overrideReason: overrideReason || null, lines } };
}

// ------------------------------------------------------------------------------------------------- dispensing

export interface RxItemState { status: string; quantity: number; quantityDispensed: number }

/** The status of a whole prescription from its lines (cancelled lines do not count). */
export function prescriptionStatus(items: readonly RxItemState[]): PrescriptionStatus {
  const live = items.filter((i) => i.status !== 'cancelled');
  if (live.length === 0) return 'cancelled';
  if (live.every((i) => i.status === 'dispensed')) return 'dispensed';
  if (live.some((i) => i.quantityDispensed > 0)) return 'partial';
  return 'pending';
}

/** How much of a line is still to be supplied. */
export const remaining = (i: { quantity: number; quantityDispensed: number }): number => Math.max(0, round2(i.quantity - i.quantityDispensed));

/** A line is dispensed once what has been given reaches what was ordered. */
export const lineStatusAfter = (i: { quantity: number }, dispensedTotal: number): 'dispensed' | 'partial' => (dispensedTotal + 0.0001 >= i.quantity ? 'dispensed' : 'partial');

/** The amounts typed on the dispensing screen: `dispense-<lineId>`. Blank or zero means "not now". */
export function parseDispenseForm(form: FormData, lineIds: readonly number[]): { amounts: Map<number, number>; override: boolean; errors: Record<string, string> } {
  const amounts = new Map<number, number>();
  const errors: Record<string, string> = {};
  for (const id of lineIds) {
    const raw = String(form.get(`dispense-${id}`) ?? '').trim();
    if (!raw) continue;
    const n = num(raw);
    if (!Number.isFinite(n) || n < 0) errors[`dispense-${id}`] = 'Enter a number.';
    else if (n > 0) amounts.set(id, round2(n));
  }
  return { amounts, override: form.get('override') === 'on', errors };
}

export const cancelReasonSchema = z.string().trim().max(255);
