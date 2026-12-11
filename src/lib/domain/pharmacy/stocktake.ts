import { z } from 'zod';
import { round2 } from './stock';

/** Physical stock counts and dosing templates (ported from the PHP StocktakeController and DosingTemplateController). */

export const stocktakeInputSchema = z.object({
  title: z.string().trim().min(1, 'Give the stock-take a title.').max(150),
  countedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter the date of the count.'),
  notes: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((v) => (v ? v : null)),
});

export interface CountLine { systemQty: number; countedQty: number | null; unitCost: number }

/** Progress and the money value of what is missing or extra, from the lines counted so far. */
export function summariseCount(lines: readonly CountLine[]): { counted: number; total: number; variances: number; shortage: number; surplus: number } {
  const counted = lines.filter((l) => l.countedQty !== null);
  const off = counted.filter((l) => Math.abs((l.countedQty as number) - l.systemQty) > 0.0001);
  const value = (pick: (l: CountLine) => boolean, sign: 1 | -1) => round2(off.filter(pick).reduce((s, l) => s + sign * ((l.countedQty as number) - l.systemQty) * l.unitCost, 0));
  return {
    counted: counted.length,
    total: lines.length,
    variances: off.length,
    shortage: value((l) => (l.countedQty as number) < l.systemQty, -1),
    surplus: value((l) => (l.countedQty as number) > l.systemQty, 1),
  };
}

/** The boxes on the count sheet: `count-<lineId>` (blank = not counted yet) and `note-<lineId>`. */
export function parseCounts(form: FormData, lineIds: readonly number[]): { counts: Map<number, { counted: number | null; note: string | null }>; errors: Record<string, string> } {
  const counts = new Map<number, { counted: number | null; note: string | null }>();
  const errors: Record<string, string> = {};
  for (const id of lineIds) {
    const raw = String(form.get(`count-${id}`) ?? '').trim().replace(',', '.');
    const note = String(form.get(`note-${id}`) ?? '').trim().slice(0, 255);
    let counted: number | null = null;
    if (raw !== '') {
      counted = Number(raw);
      if (!Number.isFinite(counted) || counted < 0 || counted > 9_999_999) {
        errors[`count-${id}`] = 'Enter the quantity counted (zero or more).';
        counted = null;
      } else counted = round2(counted);
    }
    counts.set(id, { counted, note: note || null });
  }
  return { counts, errors };
}

export const FREQUENCY_CODES = ['STAT', 'OD', 'BD', 'TDS', 'QDS', 'NOCTE', 'PRN'] as const;

const optionalWeight = (label: string) =>
  z.preprocess(
    (v) => (v === '' || v === undefined ? null : Number(String(v).replace(',', '.'))),
    z.number({ error: `${label} must be a number.` }).min(0, `${label} cannot be negative.`).max(500, `${label} is too large.`).nullable(),
  );

export const templateInputSchema = z
  .object({
    name: z.string().trim().min(1, 'Name the template.').max(150),
    conditionName: z
      .string()
      .trim()
      .max(150)
      .optional()
      .transform((v) => (v ? v : null)),
    itemId: z.preprocess((v) => Number(v), z.number({ error: 'Choose the drug.' }).int('Choose the drug.').positive('Choose the drug.')),
    weightMinKg: optionalWeight('Lowest weight'),
    weightMaxKg: optionalWeight('Highest weight'),
    doseQty: z.preprocess((v) => Number(String(v).replace(',', '.')), z.number({ error: 'Enter the dose.' }).gt(0, 'Enter the dose.').max(9999)),
    frequency: z.enum(FREQUENCY_CODES, { error: 'Choose how often.' }),
    route: z.string().trim().min(1, 'Choose the route.').max(20),
    durationDays: z.preprocess((v) => Number(v), z.number({ error: 'Enter the number of days.' }).int().min(1, 'Days must be between 1 and 60.').max(60, 'Days must be between 1 and 60.')),
    instructions: z
      .string()
      .trim()
      .max(255)
      .optional()
      .transform((v) => (v ? v : null)),
    isActive: z.preprocess((v) => v === 'on', z.boolean()),
  })
  .refine((t) => t.weightMinKg === null || t.weightMaxKg === null || t.weightMaxKg >= t.weightMinKg, { path: ['weightMaxKg'], message: 'Highest weight cannot be below the lowest.' });
