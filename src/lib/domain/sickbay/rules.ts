import { z } from 'zod';
import { vitalFields } from '@/lib/domain/vitals/rules';

/** Beds, admissions, observations, discharge and shift handover (ported from the PHP SickBayController and HandoverController). */

export const DISCHARGE_OUTCOMES = { returned_to_class: 'Back to class', sent_home: 'Sent home', referred: 'Referred to hospital', other: 'Other' } as const;
export type DischargeOutcome = keyof typeof DISCHARGE_OUTCOMES;
export const MEALS = { none: 'None', partial: 'Partial', full: 'Full' } as const;
export const SHIFTS = { day: 'Day', night: 'Night' } as const;
export const ADMISSION_STATUSES = { admitted: 'In the sick bay', discharged: 'Discharged' } as const;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));
const optionalId = z.preprocess((v) => (v === '' || v === undefined || v === null ? null : Number(v)), z.number().int().positive().nullable());
const optionalInt = (min: number, max: number, label: string) =>
  z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    z.coerce.number({ error: `${label} must be a number.` }).int(`${label} must be a whole number.`).min(min, `${label} must be between ${min} and ${max}.`).max(max, `${label} must be between ${min} and ${max}.`).optional(),
  );

export const admitInputSchema = z.object({
  patientId: z.preprocess((v) => Number(v), z.number({ error: 'Choose the patient.' }).int().positive('Choose the patient.')),
  visitId: optionalId,
  bedId: optionalId,
  reason: z.string().trim().min(1, 'Say why they are being admitted.').max(1000),
  obsIntervalMinutes: z.preprocess((v) => (v === '' || v === undefined ? 240 : Number(v)), z.number({ error: 'Enter the minutes between observations.' }).int().min(15, 'Between 15 and 720 minutes.').max(720, 'Between 15 and 720 minutes.')),
  admittedAt: z
    .string()
    .trim()
    .optional()
    .superRefine((v, ctx) => {
      if (v && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) ctx.addIssue({ code: 'custom', message: 'Enter a valid date and time.' });
    })
    .transform((v) => v ?? ''),
});

/** An observation round: any readings, a meal, fluids and a note. At least something must be written down. */
export const observationInputSchema = z
  .object({
    ...vitalFields,
    meal: z.preprocess((v) => (v === '' ? undefined : v), z.enum(Object.keys(MEALS) as [keyof typeof MEALS], { error: 'Choose none, partial or full.' }).optional()),
    fluidIntakeMl: optionalInt(0, 5000, 'Fluid intake'),
    urineOutputMl: optionalInt(0, 5000, 'Urine output'),
    notes: optionalText(2000),
  })
  .superRefine((v, ctx) => {
    if (v.systolic !== undefined && v.diastolic === undefined) ctx.addIssue({ code: 'custom', path: ['diastolic'], message: 'Enter the diastolic pressure too.' });
    const measured = [v.temperatureC, v.systolic, v.diastolic, v.pulse, v.respRate, v.spo2, v.glucoseMgdl, v.painScore, v.meal, v.fluidIntakeMl, v.urineOutputMl, v.notes];
    if (measured.every((x) => x === undefined || x === null)) ctx.addIssue({ code: 'custom', path: ['notes'], message: 'Write down at least one reading or a note.' });
  });

export const dischargeInputSchema = z.object({
  dischargeOutcome: z.enum(Object.keys(DISCHARGE_OUTCOMES) as [DischargeOutcome], { error: 'Choose how they leave.' }),
  dischargeSummary: z.string().trim().min(1, 'Write a short summary.').max(3000),
});

export const handoverInputSchema = z.object({
  shift: z.enum(['day', 'night'], { error: 'Choose day or night.' }),
  notes: z.string().trim().min(1, 'Write the handover notes.').max(5000),
  pendingTasks: optionalText(2000),
});

export const moveInputSchema = z.object({ bedId: z.preprocess((v) => Number(v), z.number({ error: 'Choose a bed.' }).int().positive('Choose a bed.')) });

// -------------------------------------------------------------------------------------------------- timing

const HOUR = 3_600_000;

/** Hours in the sick bay so far (or in all, once discharged), to one decimal place. */
export function hoursAdmitted(admittedAt: string, dischargedAt: string | null, now: Date): number {
  const end = dischargedAt ? new Date(dischargedAt).getTime() : now.getTime();
  return Math.max(0, Math.round(((end - new Date(admittedAt).getTime()) / HOUR) * 10) / 10);
}

export const isLongStay = (status: string, admittedAt: string, alertHours: number, now: Date): boolean => status === 'admitted' && hoursAdmitted(admittedAt, null, now) >= alertHours;

export function lengthLabel(hours: number): string {
  return hours < 24 ? `${hours} hrs` : `${Math.round((hours / 24) * 10) / 10} days`;
}

/** When the next round is due: one interval after the last observation, or after admission if there is none yet. */
export function nextObservationDue(status: string, admittedAt: string, lastObservedAt: string | null, intervalMinutes: number): string | null {
  if (status !== 'admitted') return null;
  return new Date(new Date(lastObservedAt ?? admittedAt).getTime() + intervalMinutes * 60_000).toISOString();
}

/** Day shift runs 07:00 to 19:00 in the clinic's time. */
export const suggestedShift = (hour: number): 'day' | 'night' => (hour >= 7 && hour < 19 ? 'day' : 'night');

export function parseAdmissionFilters(raw: Record<string, string | undefined>) {
  const date = (v: string | undefined) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');
  const page = Number.parseInt(raw.page ?? '1', 10);
  return {
    status: raw.status && raw.status in ADMISSION_STATUSES ? raw.status : '',
    from: date(raw.from),
    to: date(raw.to),
    q: (raw.q ?? '').trim().slice(0, 80),
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

// ------------------------------------------------------------------------------------------------- wards and beds
export const WARD_GENDERS = { mixed: 'Mixed', male: 'Male', female: 'Female' } as const;

export const wardInputSchema = z.object({
  name: z.string().trim().min(1, 'Enter the ward name.').max(100, 'At most 100 characters.'),
  gender: z.enum(['male', 'female', 'mixed'], { error: 'Choose who the ward is for.' }),
  beds: optionalInt(0, 40, 'The number of beds').transform((v) => v ?? 0),
  prefix: z
    .string()
    .trim()
    .max(4, 'At most 4 letters.')
    .optional()
    .transform((v) => (v ? v.toUpperCase() : '')),
});

export const bedInputSchema = z.object({ label: z.string().trim().min(1, 'Enter the bed label.').max(20, 'At most 20 characters.') });

/** Labels for a new ward's first beds: "G-1", "G-2" …; the prefix defaults to the ward name's first letter. */
export function bedLabels(name: string, prefix: string, count: number): string[] {
  const head = prefix || name.trim().charAt(0).toUpperCase();
  return Array.from({ length: count }, (_, i) => `${head}-${i + 1}`);
}
