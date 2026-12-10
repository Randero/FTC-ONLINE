/**
 * Laboratory: ordering tests, collecting samples, entering results.
 * A test has a way its result is entered (number, one of a list, or free text) and what counts as normal.
 * Pure rules only: nothing here touches the database.
 */
import { z } from 'zod';

export type ResultType = 'numeric' | 'choice' | 'text';
export type Flag = 'normal' | 'low' | 'high' | 'abnormal';

export interface TestDef {
  name: string;
  resultType: string;
  unit: string | null;
  options: string | null;
  refLow: string | number | null;
  refHigh: string | number | null;
  refText: string | null;
}

export const LAB_STATUSES = { requested: 'Waiting for sample', collected: 'Sample collected', completed: 'Completed', cancelled: 'Cancelled' } as const;
export type LabStatus = keyof typeof LAB_STATUSES;
export const LAB_PRIORITIES = { routine: 'Routine', urgent: 'Urgent' } as const;
export type LabPriority = keyof typeof LAB_PRIORITIES;
export const isOpenStatus = (s: string): boolean => s === 'requested' || s === 'collected';

export const LAB_FILTERS = { open: 'Open', completed: 'Completed', cancelled: 'Cancelled' } as const;
export type LabFilter = keyof typeof LAB_FILTERS;
export const parseLabFilter = (v: unknown): LabFilter => (typeof v === 'string' && v in LAB_FILTERS ? (v as LabFilter) : 'open');

const num = (v: string | number | null): number | null => (v === null || v === '' ? null : Number(v));

/** The answers a "choice" test allows. */
export const optionList = (options: string | null): string[] => (options ?? '').split(',').map((o) => o.trim()).filter(Boolean);

const fmt = (n: number) => String(Number(n.toFixed(2)));

/** Human-readable normal range: "70 - 140 mg/dL", "Negative", or nothing. */
export function referenceLabel(t: Pick<TestDef, 'resultType' | 'unit' | 'refLow' | 'refHigh' | 'refText'>): string {
  const low = num(t.refLow);
  const high = num(t.refHigh);
  if (t.resultType === 'numeric' && (low !== null || high !== null)) {
    const range = low !== null && high !== null ? `${fmt(low)} - ${fmt(high)}` : low !== null ? `≥ ${fmt(low)}` : `≤ ${fmt(high!)}`;
    return `${range} ${t.unit ?? ''}`.trim();
  }
  return t.refText ?? '';
}

/** What was typed as a number. Accepts a decimal comma ("5,4"); rejects anything else. */
export function parseNumber(value: string): number | null {
  const v = value.trim().replace(',', '.');
  return /^[-+]?(\d+\.?\d*|\.\d+)$/.test(v) ? Number(v) : null;
}

/**
 * Turns what the technician typed into the number and the flag.
 * Numbers are compared with the normal range; a choice with the normal answer; free text is flagged only by hand.
 */
export function interpretResult(t: TestDef, value: string, markedAbnormal = false): { numeric: number | null; flag: Flag | null } {
  const v = value.trim();
  if (!v) return { numeric: null, flag: null };
  if (t.resultType === 'numeric') {
    const n = parseNumber(v);
    if (n === null) return { numeric: null, flag: null };
    const low = num(t.refLow);
    const high = num(t.refHigh);
    return { numeric: n, flag: low !== null && n < low ? 'low' : high !== null && n > high ? 'high' : 'normal' };
  }
  if (t.resultType === 'choice' && t.refText) return { numeric: null, flag: v.toLowerCase() === t.refText.toLowerCase() ? 'normal' : 'abnormal' };
  if (t.resultType === 'text' && markedAbnormal) return { numeric: null, flag: 'abnormal' };
  return { numeric: null, flag: null };
}

/** The mistake in a typed result, or null when it is acceptable. */
export function resultProblem(t: TestDef, value: string): string | null {
  const v = value.trim();
  if (!v) return null;
  if (v.length > 500) return `${t.name}: at most 500 characters.`;
  if (t.resultType === 'numeric' && parseNumber(v) === null) return `${t.name}: enter a number.`;
  const options = optionList(t.options);
  if (t.resultType === 'choice' && options.length && !options.includes(v)) return `${t.name}: choose one of the listed answers.`;
  return null;
}

export const isAbnormalFlag = (flag: string | null | undefined): boolean => flag === 'low' || flag === 'high' || flag === 'abnormal';

/** Status once the results are in: complete when every test has one; a complete request that loses one steps back. */
export function statusAfterResults(current: string, resulted: number, total: number, collected: boolean): LabStatus {
  if (current === 'cancelled') return 'cancelled';
  if (total > 0 && resulted === total) return 'completed';
  return collected ? 'collected' : 'requested';
}

export const labRequestSchema = z.object({
  patientId: z.coerce.number().int().positive('Choose the patient.'),
  visitId: z.coerce.number().int().positive().optional(),
  tests: z.array(z.coerce.number().int().positive()).min(1, 'Tick at least one test.').max(40, 'At most 40 tests in one request.'),
  priority: z.enum(Object.keys(LAB_PRIORITIES) as [LabPriority], { error: 'Choose the priority.' }),
  clinicalNotes: z.string().trim().max(1000, 'At most 1000 characters.').optional().transform((v) => v || undefined),
});

export function parseLabRequestForm(form: FormData) {
  const visit = String(form.get('visitId') ?? '');
  return labRequestSchema.safeParse({
    patientId: String(form.get('patientId') ?? ''),
    visitId: visit === '' ? undefined : visit,
    tests: [...new Set(form.getAll('tests').map(String))],
    priority: String(form.get('priority') ?? 'routine'),
    clinicalNotes: String(form.get('clinicalNotes') ?? ''),
  });
}

export interface ResultEntry {
  itemId: number;
  value: string;
  comment: string;
  abnormal: boolean;
}

/** Reads `value-<id>`, `comment-<id>`, `abnormal-<id>` fields from the results form. */
export function parseResultsForm(form: FormData, itemIds: readonly number[]): ResultEntry[] {
  return itemIds.map((id) => ({
    itemId: id,
    value: String(form.get(`value-${id}`) ?? '').trim(),
    comment: String(form.get(`comment-${id}`) ?? '').trim().slice(0, 500),
    abnormal: form.get(`abnormal-${id}`) === 'on',
  }));
}
