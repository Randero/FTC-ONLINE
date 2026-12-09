/**
 * Patient rules ported from the PHP system (Patient model and PatientController). Pure functions: no I/O.
 */
import { z } from 'zod';
import type { Terms } from '@/lib/domain/terminology';
import { isRealDate } from '@/lib/domain/dates';

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;
export const GENOTYPES = ['AA', 'AS', 'AC', 'SS', 'SC'] as const;
export const ARCHIVE_STATUSES = ['graduated', 'withdrawn', 'transferred'] as const;

/** Why a record was archived, in the place's words ('graduated' is the code for "finished here"). */
export function archiveLabel(terms: Terms, code: string): string {
  if (code === 'graduated') return terms.phrase('archive.graduated');
  return code.charAt(0).toUpperCase() + code.slice(1);
}

interface NameParts {
  firstName: string;
  lastName: string;
  otherNames?: string | null;
}

/** "Tunde Ade Adeyemi" */
export function fullName(p: NameParts): string {
  return [p.firstName, p.otherNames, p.lastName].filter((s) => s && s.trim()).join(' ').trim();
}

/** "ADEYEMI, Tunde Ade" as used in registers. */
export function registerName(p: NameParts): string {
  return `${p.lastName.toUpperCase()}, ${[p.firstName, p.otherNames].filter((s) => s && s.trim()).join(' ').trim()}`;
}

export function initials(p: NameParts): string {
  return `${[...p.firstName][0] ?? ''}${[...p.lastName][0] ?? ''}`.toUpperCase();
}

/** Whole years completed on `today`, or null when there is no date of birth. Both are "YYYY-MM-DD". */
export function ageInYears(dateOfBirth: string | null | undefined, today: string): number | null {
  if (!dateOfBirth) return null;
  const [by, bm, bd] = dateOfBirth.split('-').map(Number) as [number, number, number];
  const [ty, tm, td] = today.split('-').map(Number) as [number, number, number];
  let age = ty - by;
  if (tm < bm || (tm === bm && td < bd)) age -= 1;
  return age < 0 ? null : age;
}

export function ageLabel(dateOfBirth: string | null | undefined, today: string): string {
  const years = ageInYears(dateOfBirth, today);
  return years === null ? '–' : `${years} yrs`;
}

/**
 * Where a person belongs, in a few words: "JSS1 A" (class and arm), "Cardiology" (department), the staff label for staff,
 * and "–" when nothing is set. Parts the place has switched off are left out.
 */
export function groupLabel(
  p: { type: string; className?: string | null; armName?: string | null },
  opts: { staffLabel: string; groups: boolean; subgroups: boolean },
): string {
  if (p.type === 'staff') return opts.staffLabel;
  const parts = [opts.groups ? p.className : null, opts.subgroups ? p.armName : null];
  return parts.filter(Boolean).join(' ').trim() || '–';
}

/** `groupLabel` in a place's own words and switches. */
export function groupLabelFor(terms: Terms, p: { type: string; className?: string | null; armName?: string | null }): string {
  return groupLabel(p, { staffLabel: terms.category('staff'), groups: terms.features.groups, subgroups: terms.features.subgroups });
}

/** Body mass index to one decimal place, or null without both measurements. */
export function bmi(heightCm: number | null | undefined, weightKg: number | null | undefined): number | null {
  if (!heightCm || !weightKg) return null;
  const m = heightCm / 100;
  return Math.round((weightKg / (m * m)) * 10) / 10;
}

/** "CLN-00042": the prefix, a dash, the number padded with zeros. */
export function formatSequence(prefix: string, n: number, pad = 5): string {
  return `${prefix}-${String(n).padStart(pad, '0')}`;
}

/** Splits what was typed into the words that must ALL match name, clinic number or admission number. */
export function searchWords(term: string | null | undefined): string[] {
  return (term ?? '').trim().split(/\s+/).filter(Boolean);
}

/** Escapes % and _ so a typed word is matched literally inside a LIKE pattern. */
export function likePattern(word: string): string {
  return `%${word.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

const emptyToUndefined = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? undefined : v);
const optionalText = (max: number) => z.preprocess(emptyToUndefined, z.string().trim().max(max).optional());
const optionalId = z.preprocess(emptyToUndefined, z.coerce.number().int().positive().optional());
const optionalNumber = (min: number, max: number, label: string) =>
  z.preprocess(emptyToUndefined, z.coerce.number({ error: `${label} must be a number.` }).min(min, `${label} must be between ${min} and ${max}.`).max(max, `${label} must be between ${min} and ${max}.`).optional());

/** Form input for registering or editing a patient. `today` is injected so the date rule is testable. */
export function patientInputSchema(today: string) {
  return z.object({
    /** 'student' is the code of the main kind of person (a student, a patient); the place chooses the word. */
    type: z.enum(['student', 'staff'], { error: 'Choose the kind of record.' }),
    admissionNo: optionalText(40),
    staffNo: optionalText(40),
    firstName: z.string().trim().min(1, 'First name is required.').max(100),
    lastName: z.string().trim().min(1, 'Last name is required.').max(100),
    otherNames: optionalText(100),
    gender: z.enum(['male', 'female'], { error: 'Choose male or female.' }),
    dateOfBirth: z.preprocess(
      emptyToUndefined,
      z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date of birth.')
        .refine(isRealDate, 'Enter a valid date of birth.')
        .refine((d) => d < today, 'Date of birth must be in the past.')
        .refine((d) => d > '1900-01-01', 'Date of birth must be after 1900.')
        .optional(),
    ),
    schoolClassId: optionalId,
    armId: optionalId,
    houseId: optionalId,
    hostelId: optionalId,
    residence: z.preprocess((v) => (v === undefined || v === '' ? 'day' : v), z.enum(['boarding', 'day'], { error: 'Choose boarding or day.' })),
    admissionSessionId: optionalId,
    phone: optionalText(30),
    address: optionalText(500),
    bloodGroup: z.preprocess(emptyToUndefined, z.enum(BLOOD_GROUPS).optional()),
    genotype: z.preprocess(emptyToUndefined, z.enum(GENOTYPES).optional()),
    heightCm: optionalNumber(30, 250, 'Height'),
    weightKg: optionalNumber(3, 300, 'Weight'),
    disabilities: optionalText(1000),
    specialNeeds: optionalText(1000),
  });
}

export type PatientInput = z.infer<ReturnType<typeof patientInputSchema>>;

/** The guardian typed on the registration form (all optional; saved only when a name is given). */
export const guardianInputSchema = z.object({
  guardianName: optionalText(150),
  guardianRelationship: optionalText(40),
  guardianPhone: optionalText(30),
  guardianEmail: z.preprocess(emptyToUndefined, z.email('Enter a valid guardian email address.').max(150).optional()),
});

export const archiveInputSchema = z.object({
  status: z.enum(ARCHIVE_STATUSES, { error: 'Choose why the record is being archived.' }),
  archiveReason: optionalText(255),
});
