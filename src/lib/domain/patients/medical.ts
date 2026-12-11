import { z } from 'zod';

/** Allergies, conditions and long-term medicines on a patient's record (ported from the PHP RecordController). */

export const ALLERGY_TYPES = { drug: 'Drug', food: 'Food', other: 'Other' } as const;
export const SEVERITIES = { mild: 'Mild', moderate: 'Moderate', severe: 'Severe' } as const;
export const CONDITION_CATEGORIES = { asthma: 'Asthma', sickle_cell: 'Sickle cell disease', epilepsy: 'Epilepsy', diabetes: 'Diabetes', heart: 'Heart condition', other: 'Other' } as const;

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional()
    .transform((v) => v ?? null);

export const allergyInputSchema = z.object({
  type: z.enum(Object.keys(ALLERGY_TYPES) as [keyof typeof ALLERGY_TYPES], { error: 'Choose the kind of allergy.' }),
  allergen: z.string().trim().min(1, 'Say what the allergy is to.').max(150),
  severity: z.enum(Object.keys(SEVERITIES) as [keyof typeof SEVERITIES], { error: 'Choose how severe it is.' }),
  reaction: text(255),
  notes: text(1000),
});

export const conditionInputSchema = z.object({
  category: z.enum(Object.keys(CONDITION_CATEGORIES) as [keyof typeof CONDITION_CATEGORIES], { error: 'Choose the kind of condition.' }),
  name: z.string().trim().min(1, 'Name the condition.').max(150),
  isSerious: z.preprocess((v) => v === 'on' || v === true, z.boolean()),
  sinceYear: z.preprocess(
    (v) => (v === '' || v === undefined || v === null ? null : Number(v)),
    z.number().int('Enter a year.').min(1900, 'Enter a year.').max(new Date().getFullYear(), 'That year has not happened yet.').nullable(),
  ),
  notes: text(1000),
});

export const medicationInputSchema = z.object({
  drugName: z.string().trim().min(1, 'Name the medicine.').max(150),
  dose: text(100),
  frequency: text(100),
  indication: text(150),
  startedOn: z.preprocess((v) => (v === '' ? null : v), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date.').nullable().optional()).transform((v) => v ?? null),
  notes: text(1000),
});

export const guardianAddSchema = z.object({
  name: z.string().trim().min(1, 'Enter the name.').max(150),
  relationship: text(40),
  phone: text(30),
  altPhone: text(30),
  email: z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? null : v), z.string().trim().max(150).pipe(z.email('Enter a valid email address.')).nullable().optional()).transform((v) => v ?? null),
  address: text(500),
  isPreferred: z.preprocess((v) => v === 'on', z.boolean()),
  isEmergencyContact: z.preprocess((v) => v === 'on', z.boolean()),
});

/** The red banner on every patient screen: a severe allergy, or a serious condition that is still active. */
export function alertFlag(allergies: readonly { severity: string }[], conditions: readonly { isSerious: boolean; isActive: boolean }[]): boolean {
  return allergies.some((a) => a.severity === 'severe') || conditions.some((c) => c.isSerious && c.isActive);
}
