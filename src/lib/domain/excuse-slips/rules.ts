/**
 * Excuse slips tell teachers or supervisors that someone is excused from an activity for some days.
 * The reason is deliberately general ("Medical: seen at the clinic"), never the diagnosis.
 */
import { z } from 'zod';

export const EXCUSE_TYPES = {
  class: 'Excused from class',
  sports: 'Excused from sports',
  prep: 'Excused from prep',
  all_activities: 'Excused from all activities',
} as const;
export type ExcuseType = keyof typeof EXCUSE_TYPES;

export const DEFAULT_EXCUSE_REASON = 'Medical: seen at the clinic';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const date = (message: string) => z.string().regex(DATE, message).refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)), message);

export const excuseInputSchema = z
  .object({
    type: z.enum(Object.keys(EXCUSE_TYPES) as [ExcuseType], { error: 'Choose what they are excused from.' }),
    fromDate: date('Enter the first day.'),
    toDate: date('Enter the last day.'),
    reason: z
      .string()
      .trim()
      .max(255, 'At most 255 characters.')
      .optional()
      .transform((v) => (v ? v : DEFAULT_EXCUSE_REASON)),
  })
  .refine((v) => v.toDate >= v.fromDate, { path: ['toDate'], message: 'The last day cannot be before the first day.' })
  .refine((v) => (Date.parse(`${v.toDate}T00:00:00Z`) - Date.parse(`${v.fromDate}T00:00:00Z`)) / 86_400_000 <= 90, { path: ['toDate'], message: 'An excuse slip can cover at most 90 days.' });

export type ExcuseInput = z.infer<typeof excuseInputSchema>;

/** Is the slip in force on this day ("YYYY-MM-DD")? Both end days count. */
export const isActiveOn = (slip: { fromDate: string; toDate: string }, day: string): boolean => slip.fromDate <= day && slip.toDate >= day;

/** "Monday 08 Dec 2026" style span: one day or a range. */
export function describePeriod(fromDate: string, toDate: string): string {
  const f = (iso: string) => new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));
  return fromDate === toDate ? f(fromDate) : `${f(fromDate)} to ${f(toDate)}`;
}
