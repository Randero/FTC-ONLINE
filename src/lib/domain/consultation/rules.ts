/**
 * Consultation rules ported from the PHP system (ConsultationController). Pure functions: no I/O.
 */
import { z } from 'zod';
import { isRealDate } from '@/lib/domain/dates';

export const RAPID_TESTS = { malaria_rdt: 'Malaria RDT', pregnancy: 'Pregnancy test', urinalysis: 'Urinalysis', blood_glucose: 'Blood glucose', other: 'Other test' } as const;
export const TEST_RESULTS = { negative: 'Negative', positive: 'Positive', invalid: 'Invalid / repeat', value: 'Value recorded' } as const;
export const TREATMENT_TYPES = { first_aid: 'First aid', dressing: 'Wound dressing', injection: 'Injection', nebulisation: 'Nebulisation', observation: 'Observation', other: 'Other' } as const;

/** The six boxes of a consultation note: history and examination, then the SOAP headings. */
export const NOTE_FIELDS = {
  history: 'History',
  examination: 'Examination',
  subjective: 'Subjective',
  objective: 'Objective',
  assessment: 'Assessment',
  plan: 'Plan',
} as const;
export type NoteField = keyof typeof NOTE_FIELDS;

const empty = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? undefined : v);
const text = (max: number) => z.preprocess(empty, z.string().trim().max(max, `Use at most ${max} characters.`).optional());

const noteShape = Object.fromEntries(Object.keys(NOTE_FIELDS).map((k) => [k, text(5000)])) as Record<NoteField, ReturnType<typeof text>>;

export const noteInputSchema = z.object(noteShape).superRefine((v, ctx) => {
  if (Object.values(v).every((x) => x === undefined)) ctx.addIssue({ code: 'custom', path: ['subjective'], message: 'Write something in at least one box.' });
});

/** A correction is a new note, so it needs the reason for the change as well. */
export const amendInputSchema = z
  .object({ ...noteShape, amendmentReason: z.string({ error: 'Say why the note is being changed.' }).trim().min(1, 'Say why the note is being changed.').max(255) })
  .superRefine((v, ctx) => {
    const { amendmentReason: _reason, ...fields } = v;
    void _reason;
    if (Object.values(fields).every((x) => x === undefined)) ctx.addIssue({ code: 'custom', path: ['subjective'], message: 'Write something in at least one box.' });
  });

export const reviewInputSchema = z.object({ reviewComment: text(255) });

/** Doctors write "doctor" notes; everyone else "nurse" notes. */
export const noteKindFor = (roleSlug: string | null | undefined): 'doctor' | 'nurse' => (roleSlug === 'doctor' ? 'doctor' : 'nurse');

/** The latest version of each note: originals that were amended are history, not current. */
export function currentNotes<T extends { supersededAt: string | null }>(notes: readonly T[]): T[] {
  return notes.filter((n) => n.supersededAt === null);
}

/** A note can be countersigned once, by someone other than its author. */
export function canReview(note: { authorId: number; reviewedAt: string | null }, userId: number): boolean {
  return note.reviewedAt === null && note.authorId !== userId;
}

/** Only the latest version of a note can be amended. */
export const canAmend = (note: { supersededAt: string | null }): boolean => note.supersededAt === null;

/** The first diagnosis of a visit is primary, later ones secondary, unless the clinician chose. */
export function diagnosisType(requested: 'primary' | 'secondary' | undefined, existing: readonly { type: string }[]): 'primary' | 'secondary' {
  return requested ?? (existing.some((d) => d.type === 'primary') ? 'secondary' : 'primary');
}

export const diagnosisInputSchema = z.object({
  diagnosisId: z.coerce.number({ error: 'Choose a diagnosis from the list.' }).int().positive('Choose a diagnosis from the list.'),
  type: z.preprocess(empty, z.enum(['primary', 'secondary']).optional()),
  notes: text(255),
});

export const testInputSchema = z
  .object({
    test: z.enum(Object.keys(RAPID_TESTS) as [keyof typeof RAPID_TESTS], { error: 'Choose the test.' }),
    result: z.enum(Object.keys(TEST_RESULTS) as [keyof typeof TEST_RESULTS], { error: 'Choose the result.' }),
    resultValue: text(100),
    notes: text(255),
  })
  .superRefine((v, ctx) => {
    if (v.result === 'value' && !v.resultValue) ctx.addIssue({ code: 'custom', path: ['resultValue'], message: 'Enter the value that was read.' });
  });

/** Pregnancy testing is limited to staff named for reproductive health. */
export function canRunTest(test: string, named: ReadonlySet<string>): boolean {
  return test !== 'pregnancy' || named.has('reproductive_health');
}

export const treatmentInputSchema = z.object({
  type: z.enum(Object.keys(TREATMENT_TYPES) as [keyof typeof TREATMENT_TYPES], { error: 'Choose the kind of treatment.' }),
  description: z.string({ error: 'Describe what was done.' }).trim().min(1, 'Describe what was done.').max(255),
});

/** How the visit ended. `today` is "YYYY-MM-DD" in clinic time; a follow-up cannot be in the past. */
export function outcomeInputSchema(today: string) {
  return z.object({
    outcome: z.enum(['returned_to_class', 'rest_in_hostel', 'admitted', 'sent_home', 'referred'], { error: 'Choose how the visit ended.' }),
    outcomeNotes: text(1000),
    followUpDate: z.preprocess(
      empty,
      z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid follow-up date.')
        .refine(isRealDate, 'Enter a valid follow-up date.')
        .refine((d) => d >= today, 'The follow-up date cannot be in the past.')
        .optional(),
    ),
    followUpNotes: text(255),
  });
}

/** Clinical work can be added to a visit until it is completed or cancelled. */
export const acceptsClinicalWork = (status: string): boolean => status !== 'completed' && status !== 'cancelled';

/** Opening the consultation takes a waiting patient straight to the clinician and records who is attending. */
export function openedForConsultation(visit: { status: string; calledAt: Date | null; attendedBy: number | null }, userId: number, now: Date) {
  return {
    status: visit.status === 'waiting' ? ('with_clinician' as const) : visit.status,
    calledAt: visit.status === 'waiting' ? now : visit.calledAt,
    attendedBy: visit.attendedBy ?? userId,
  };
}
