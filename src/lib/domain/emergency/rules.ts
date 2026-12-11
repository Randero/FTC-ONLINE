import { z } from 'zod';

/** Emergency records, protocols and first-aid kits (ported from the PHP EmergencyController, ProtocolController and KitController). */

export const EMERGENCY_TYPES = {
  asthma_attack: 'Asthma attack',
  sickle_cell_crisis: 'Sickle cell crisis',
  seizure: 'Seizure',
  anaphylaxis: 'Anaphylaxis',
  fracture: 'Fracture',
  fainting: 'Fainting',
  burn: 'Burn',
  other: 'Other emergency',
} as const;
export type EmergencyType = keyof typeof EMERGENCY_TYPES;
export const KIT_STATUSES = { ok: 'Complete', needs_restock: 'Needs restocking', missing: 'Missing / not found' } as const;

/** The emergency type a protocol page offers to record ("asthma" is "asthma_attack", "burns" is "burn"). */
export function typeForProtocol(slug: string): EmergencyType {
  const direct: Record<string, EmergencyType> = { asthma: 'asthma_attack', burns: 'burn' };
  const guess = slug.replaceAll('-', '_');
  return direct[slug] ?? (guess in EMERGENCY_TYPES ? (guess as EmergencyType) : 'other');
}
export function parseType(v: string | undefined | null): EmergencyType {
  return v && v in EMERGENCY_TYPES ? (v as EmergencyType) : 'other';
}

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `At most ${max} characters.`)
    .optional()
    .transform((v) => (v ? v : null));
const id = z.preprocess((v) => (v === '' || v === undefined || v === null ? null : Number(v)), z.number().int().positive().nullable());

export const emergencyInputSchema = z.object({
  patientId: id,
  visitId: id,
  occurredAt: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'Enter the date and time it happened.'),
  eventType: z.enum(Object.keys(EMERGENCY_TYPES) as [EmergencyType, ...EmergencyType[]], { error: 'Choose the type of emergency.' }),
  event: z.string().trim().min(1, 'Describe what happened in a few words.').max(255, 'At most 255 characters.'),
  location: text(150),
  actionsTaken: text(3000),
  staffPresent: text(1000),
  outcome: text(2000),
});

export const emergencyUpdateSchema = z.object({ actionsTaken: text(3000), staffPresent: text(1000), outcome: text(2000) });

export function parseEmergencyFilters(q: Record<string, string | undefined>) {
  return { type: q.type && q.type in EMERGENCY_TYPES ? q.type : '', page: Math.max(1, Number.parseInt(q.page ?? '1', 10) || 1) };
}

// ------------------------------------------------------------------------------------------------- kits
export const STANDARD_KIT_ITEMS: readonly (readonly [string, number])[] = [
  ['Adhesive plasters', 20],
  ['Sterile gauze swabs (pack)', 6],
  ['Crepe bandage 7.5 cm', 3],
  ['Triangular bandage', 2],
  ['Disposable gloves (pairs)', 6],
  ['Antiseptic solution', 1],
  ['Cotton wool', 1],
  ['Scissors', 1],
  ['Thermometer', 1],
];
/** A kit is flagged when an item expires within this many days. */
export const EXPIRY_WARNING_DAYS = 60;
/** A kit not checked for this many days is "overdue for a check". */
export const CHECK_INTERVAL_DAYS = 30;

export const kitInputSchema = z.object({
  name: z.string().trim().min(1, 'Enter the kit name.').max(150, 'At most 150 characters.'),
  location: z.string().trim().min(1, 'Say where it is kept.').max(150, 'At most 150 characters.'),
  custodian: text(150),
  newItem: text(150),
  newExpected: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    z.coerce.number({ error: 'Enter a number.' }).int('Enter a whole number.').min(1, 'Between 1 and 500.').max(500, 'Between 1 and 500.').optional(),
  ),
});

interface KitItem {
  expectedQty: number;
  currentQty: number;
  expiresOn: string | null;
}

/** A date plus a number of days, both as "YYYY-MM-DD". */
export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
export const isShort = (i: KitItem) => i.currentQty < i.expectedQty;
export const isExpiringSoon = (i: KitItem, today: string) => !!i.expiresOn && i.expiresOn <= addDays(today, EXPIRY_WARNING_DAYS);
export const isExpired = (i: KitItem, today: string) => !!i.expiresOn && i.expiresOn < today;
export const shortages = (items: KitItem[]) => items.filter(isShort).length;
export const expiring = (items: KitItem[], today: string) => items.filter((i) => isExpiringSoon(i, today)).length;
/** "ok" only when nothing is short and nothing expires soon. */
export const kitStatusFor = (items: KitItem[], today: string): 'ok' | 'needs_restock' => (shortages(items) > 0 || expiring(items, today) > 0 ? 'needs_restock' : 'ok');
export const checkIsOverdue = (lastCheckedOn: string | null, today: string) => !lastCheckedOn || lastCheckedOn < addDays(today, -CHECK_INTERVAL_DAYS);

/** Reads the check form: fields are named qty_<itemId> and expires_<itemId>. Blank means "leave as it is" (quantity) or "no date" (expiry). */
export function parseKitCheck(form: Record<string, string>, itemIds: number[]): { errors: Record<string, string>; rows: { id: number; qty: number | null; expiresOn: string | null }[]; notes: string | null } {
  const errors: Record<string, string> = {};
  const rows = itemIds.map((itemId) => {
    const rawQty = (form[`qty_${itemId}`] ?? '').trim();
    const rawExp = (form[`expires_${itemId}`] ?? '').trim();
    let qty: number | null = null;
    if (rawQty !== '') {
      if (!/^\d+$/.test(rawQty) || Number(rawQty) > 1000) errors[`qty_${itemId}`] = 'Enter a whole number from 0 to 1000.';
      else qty = Number(rawQty);
    }
    if (rawExp !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(rawExp)) errors[`expires_${itemId}`] = 'Enter a valid date.';
    return { id: itemId, qty, expiresOn: rawExp === '' ? null : rawExp };
  });
  const notes = (form.notes ?? '').trim();
  if (notes.length > 1000) errors.notes = 'At most 1000 characters.';
  return { errors, rows, notes: notes || null };
}

/** "Item: 3 → 6" lines for the check history. */
export const describeChange = (name: string, from: number, to: number) => `${name}: ${from} → ${to}`;

/** The protocol steps, warning signs and "do not" lists are stored as JSON arrays; tolerate a bad value rather than fail the page. */
export function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
}

/** A phone number as the phone should dial it: digits and "+", a leading 0 becoming +234 (Nigeria). */
export function dialNumber(phone: string | null | undefined): string | null {
  const n = (phone ?? '').replace(/[^\d+]/g, '');
  if (n === '') return null;
  return n.startsWith('0') ? `+234${n.slice(1)}` : n;
}
