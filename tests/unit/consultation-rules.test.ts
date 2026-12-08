import { describe, expect, it } from 'vitest';
import {
  acceptsClinicalWork,
  amendInputSchema,
  canAmend,
  canReview,
  canRunTest,
  currentNotes,
  diagnosisInputSchema,
  diagnosisType,
  noteInputSchema,
  noteKindFor,
  openedForConsultation,
  outcomeInputSchema,
  testInputSchema,
  treatmentInputSchema,
} from '@/lib/domain/consultation/rules';

const messages = (r: { success: boolean; error?: { issues: { message: string }[] } }) => (r.success ? [] : r.error!.issues.map((i) => i.message));

describe('notes', () => {
  it('need at least one box filled in', () => {
    expect(messages(noteInputSchema.safeParse({ history: '  ', plan: '' }))).toContain('Write something in at least one box.');
    expect(noteInputSchema.safeParse({ assessment: 'Likely malaria' }).success).toBe(true);
  });
  it('limit each box to 5000 characters', () => {
    expect(messages(noteInputSchema.safeParse({ plan: 'x'.repeat(5001) }))).toContain('Use at most 5000 characters.');
  });
  it('are written by a doctor or a nurse according to the role', () => {
    expect(noteKindFor('doctor')).toBe('doctor');
    expect(noteKindFor('nurse')).toBe('nurse');
    expect(noteKindFor(null)).toBe('nurse');
  });
  it('an amendment also needs a reason', () => {
    expect(messages(amendInputSchema.safeParse({ plan: 'Rest' }))).toContain('Say why the note is being changed.');
    expect(amendInputSchema.safeParse({ plan: 'Rest', amendmentReason: 'Typing error' }).success).toBe(true);
    expect(messages(amendInputSchema.safeParse({ amendmentReason: 'Typing error' }))).toContain('Write something in at least one box.');
  });
  it('keep only the latest version as current', () => {
    const notes = [{ id: 1, supersededAt: '2026-03-01' }, { id: 2, supersededAt: null }];
    expect(currentNotes(notes).map((n) => n.id)).toEqual([2]);
    expect(canAmend(notes[0]!)).toBe(false);
    expect(canAmend(notes[1]!)).toBe(true);
  });
  it('are countersigned once and never by their own author', () => {
    expect(canReview({ authorId: 1, reviewedAt: null }, 2)).toBe(true);
    expect(canReview({ authorId: 1, reviewedAt: null }, 1)).toBe(false);
    expect(canReview({ authorId: 1, reviewedAt: '2026-03-01' }, 2)).toBe(false);
  });
});

describe('diagnoses', () => {
  it('the first is primary, then secondary, unless chosen', () => {
    expect(diagnosisType(undefined, [])).toBe('primary');
    expect(diagnosisType(undefined, [{ type: 'primary' }])).toBe('secondary');
    expect(diagnosisType('primary', [{ type: 'primary' }])).toBe('primary');
    expect(diagnosisType(undefined, [{ type: 'secondary' }])).toBe('primary');
  });
  it('must name a diagnosis', () => {
    expect(messages(diagnosisInputSchema.safeParse({ diagnosisId: '' }))).toContain('Choose a diagnosis from the list.');
    expect(diagnosisInputSchema.parse({ diagnosisId: '7', type: '' }).type).toBeUndefined();
    expect(diagnosisInputSchema.safeParse({ diagnosisId: '7', type: 'tertiary' }).success).toBe(false);
  });
});

describe('rapid tests', () => {
  it('need a test and a result, and a value when the result is "value"', () => {
    expect(testInputSchema.safeParse({ test: 'malaria_rdt', result: 'positive' }).success).toBe(true);
    expect(messages(testInputSchema.safeParse({ test: 'urinalysis' }))).toContain('Choose the result.');
    expect(messages(testInputSchema.safeParse({ test: 'blood_glucose', result: 'value' }))).toContain('Enter the value that was read.');
    expect(testInputSchema.safeParse({ test: 'blood_glucose', result: 'value', resultValue: '5.4 mmol/L' }).success).toBe(true);
  });
  it('limit pregnancy testing to staff named for reproductive health', () => {
    expect(canRunTest('pregnancy', new Set())).toBe(false);
    expect(canRunTest('pregnancy', new Set(['counselling']))).toBe(false);
    expect(canRunTest('pregnancy', new Set(['reproductive_health']))).toBe(true);
    expect(canRunTest('malaria_rdt', new Set())).toBe(true);
  });
});

describe('treatment', () => {
  it('needs a kind and a description', () => {
    expect(treatmentInputSchema.safeParse({ type: 'dressing', description: 'Cleaned and dressed the knee' }).success).toBe(true);
    expect(messages(treatmentInputSchema.safeParse({ type: 'dressing', description: ' ' }))).toContain('Describe what was done.');
    expect(messages(treatmentInputSchema.safeParse({ description: 'x' }))).toContain('Choose the kind of treatment.');
  });
});

describe('outcome', () => {
  const schema = outcomeInputSchema('2026-03-02');
  it('needs an outcome and allows today or later for the follow-up', () => {
    expect(schema.safeParse({ outcome: 'sent_home', followUpDate: '2026-03-02' }).success).toBe(true);
    expect(messages(schema.safeParse({ outcome: 'sent_home', followUpDate: '2026-03-01' }))).toContain('The follow-up date cannot be in the past.');
    expect(messages(schema.safeParse({}))).toContain('Choose how the visit ended.');
    expect(messages(schema.safeParse({ outcome: 'went_fishing' }))).toContain('Choose how the visit ended.');
    expect(messages(schema.safeParse({ outcome: 'sent_home', followUpDate: '2026-02-30' }))).toContain('Enter a valid follow-up date.');
  });
  it('treats empty follow-up boxes as nothing', () => {
    expect(schema.parse({ outcome: 'returned_to_class', followUpDate: '', followUpNotes: '' }).followUpDate).toBeUndefined();
  });
});

describe('visit state', () => {
  it('accepts clinical work only while the visit is open', () => {
    for (const s of ['waiting', 'in_triage', 'with_clinician']) expect(acceptsClinicalWork(s)).toBe(true);
    for (const s of ['completed', 'cancelled']) expect(acceptsClinicalWork(s)).toBe(false);
  });
  it('sends a waiting patient to the clinician and records who attends', () => {
    const now = new Date('2026-03-02T10:00:00Z');
    expect(openedForConsultation({ status: 'waiting', calledAt: null, attendedBy: null }, 5, now)).toEqual({ status: 'with_clinician', calledAt: now, attendedBy: 5 });
    const earlier = new Date('2026-03-02T09:00:00Z');
    expect(openedForConsultation({ status: 'in_triage', calledAt: earlier, attendedBy: 3 }, 5, now)).toEqual({ status: 'in_triage', calledAt: earlier, attendedBy: 3 });
  });
});
