/**
 * Vital-sign rules ported from the PHP system (VitalsService, VitalController). Pure functions: no I/O.
 */
import { z } from 'zod';

/** Measured parameters that have an age-based normal range: key, label, unit. */
export const VITAL_PARAMETERS = {
  temperature_c: ['Temperature', '°C'],
  systolic: ['Systolic BP', 'mmHg'],
  diastolic: ['Diastolic BP', 'mmHg'],
  pulse: ['Pulse', 'bpm'],
  resp_rate: ['Respiratory rate', '/min'],
  spo2: ['SpO₂', '%'],
  glucose_mgdl: ['Blood glucose', 'mg/dL'],
  pain_score: ['Pain score', '/10'],
} as const satisfies Record<string, readonly [string, string]>;

export type VitalParameter = keyof typeof VITAL_PARAMETERS;

export interface NormalRange {
  parameter: string;
  ageMin: number;
  ageMax: number;
  minValue: number | null;
  maxValue: number | null;
}

export interface VitalFlag {
  status: 'low' | 'high';
  value: number;
  message: string;
}

/** Age in years with one decimal (days / 365.25), or null without a date of birth. Both are "YYYY-MM-DD". */
export function ageDecimal(dateOfBirth: string | null | undefined, today: string): number | null {
  if (!dateOfBirth) return null;
  const days = (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${dateOfBirth}T00:00:00Z`)) / 86_400_000;
  if (Number.isNaN(days) || days < 0) return null;
  return Math.round((days / 365.25) * 10) / 10;
}

/** The first range for this parameter that contains the age. Boundaries belong to both, so the first one listed wins. */
export function rangeFor(ranges: readonly NormalRange[], parameter: string, age: number): NormalRange | undefined {
  return ranges.find((r) => r.parameter === parameter && age >= r.ageMin && age <= r.ageMax);
}

const trim = (n: number) => String(Math.round(n * 10) / 10);

/** "36–37.5", "≥ 95" or "≤ 37.5". */
export function formatRange(r: Pick<NormalRange, 'minValue' | 'maxValue'>): string {
  if (r.minValue !== null && r.maxValue !== null) return `${trim(r.minValue)}–${trim(r.maxValue)}`;
  if (r.minValue !== null) return `≥ ${trim(r.minValue)}`;
  return `≤ ${trim(r.maxValue ?? 0)}`;
}

/** Only the readings outside the normal range for the patient's age. An unknown age is treated as 14. */
export function evaluateVitals(ageYears: number | null, values: Partial<Record<string, number | null | undefined>>, ranges: readonly NormalRange[]): Record<string, VitalFlag> {
  const age = ageYears ?? 14;
  const flags: Record<string, VitalFlag> = {};
  for (const [parameter, [label, unit]] of Object.entries(VITAL_PARAMETERS)) {
    const value = values[parameter];
    if (value === null || value === undefined) continue;
    const range = rangeFor(ranges, parameter, age);
    if (!range) continue;
    if (range.minValue !== null && value < range.minValue) {
      flags[parameter] = { status: 'low', value, message: `${label} ${value} ${unit} is below the normal range (${formatRange(range)})` };
    } else if (range.maxValue !== null && value > range.maxValue) {
      flags[parameter] = { status: 'high', value, message: `${label} ${value} ${unit} is above the normal range (${formatRange(range)})` };
    }
  }
  return flags;
}

/** Readings that should make the nurse escalate: shown in red. */
export function isCritical(values: Partial<Record<string, number | null | undefined>>): boolean {
  const { spo2, temperature_c: temp, glucose_mgdl: glucose, pain_score: pain } = values;
  return (
    (spo2 != null && spo2 < 92) ||
    (temp != null && temp >= 39.5) ||
    (glucose != null && (glucose < 54 || glucose > 300)) ||
    (pain != null && pain >= 8)
  );
}

const empty = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? undefined : v);
const num = (min: number, max: number, label: string, integer = false) =>
  z.preprocess(
    empty,
    (integer ? z.coerce.number({ error: `${label} must be a number.` }).int(`${label} must be a whole number.`) : z.coerce.number({ error: `${label} must be a number.` }))
      .min(min, `${label} must be between ${min} and ${max}.`)
      .max(max, `${label} must be between ${min} and ${max}.`)
      .optional(),
  );

/** The readings a form may carry, each optional and range-checked. */
export const vitalFields = {
  temperatureC: num(30, 45, 'Temperature'),
  systolic: num(40, 260, 'Systolic pressure', true),
  diastolic: num(20, 160, 'Diastolic pressure', true),
  pulse: num(20, 260, 'Pulse', true),
  respRate: num(4, 80, 'Respiratory rate', true),
  spo2: num(50, 100, 'SpO₂', true),
  weightKg: num(3, 300, 'Weight'),
  heightCm: num(30, 250, 'Height'),
  glucoseMgdl: num(10, 800, 'Blood glucose'),
  painScore: num(0, 10, 'Pain score', true),
};

/** The triage form: every measurement is optional, but at least one is needed, and a systolic needs its diastolic. */
export const vitalInputSchema = z
  .object({
    ...vitalFields,
    notes: z.preprocess(empty, z.string().trim().max(255).optional()),
  })
  .superRefine((v, ctx) => {
    if (v.systolic !== undefined && v.diastolic === undefined) ctx.addIssue({ code: 'custom', path: ['diastolic'], message: 'Enter the diastolic pressure too.' });
    const { notes: _notes, ...measurements } = v;
    void _notes;
    if (Object.values(measurements).every((x) => x === undefined)) ctx.addIssue({ code: 'custom', path: ['temperatureC'], message: 'Enter at least one measurement.' });
  });

export type VitalInput = z.infer<typeof vitalInputSchema>;

/** The values the range check looks at, keyed by the parameter names used in the ranges table. */
export function measurementsForCheck(v: VitalInput): Record<string, number | undefined> {
  return { temperature_c: v.temperatureC, systolic: v.systolic, diastolic: v.diastolic, pulse: v.pulse, resp_rate: v.respRate, spo2: v.spo2, glucose_mgdl: v.glucoseMgdl, pain_score: v.painScore };
}

/** "120/80" or null. */
export function bloodPressure(systolic: number | null, diastolic: number | null): string | null {
  return systolic && diastolic ? `${systolic}/${diastolic}` : null;
}
