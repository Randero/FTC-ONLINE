import { describe, expect, it } from 'vitest';
import { admitInputSchema, bedInputSchema, bedLabels, wardInputSchema, dischargeInputSchema, handoverInputSchema, hoursAdmitted, isLongStay, lengthLabel, nextObservationDue, observationInputSchema, parseAdmissionFilters, suggestedShift } from '@/lib/domain/sickbay/rules';

describe('admission input', () => {
  it('needs a patient and a reason, with sensible defaults', () => {
    const r = admitInputSchema.parse({ patientId: '5', reason: ' Fever ' });
    expect(r).toMatchObject({ patientId: 5, visitId: null, bedId: null, reason: 'Fever', obsIntervalMinutes: 240, admittedAt: '' });
    expect(admitInputSchema.safeParse({ reason: 'x' }).success).toBe(false);
    expect(admitInputSchema.safeParse({ patientId: '5', reason: ' ' }).success).toBe(false);
  });
  it('keeps the observation interval between 15 and 720 minutes', () => {
    expect(admitInputSchema.safeParse({ patientId: '5', reason: 'x', obsIntervalMinutes: '10' }).success).toBe(false);
    expect(admitInputSchema.safeParse({ patientId: '5', reason: 'x', obsIntervalMinutes: '900' }).success).toBe(false);
    expect(admitInputSchema.parse({ patientId: '5', reason: 'x', obsIntervalMinutes: '60' }).obsIntervalMinutes).toBe(60);
  });
});

describe('observation input', () => {
  it('accepts readings, or just a meal or a note, but not nothing', () => {
    expect(observationInputSchema.safeParse({ temperatureC: '38.2', systolic: '120', diastolic: '80' }).success).toBe(true);
    expect(observationInputSchema.safeParse({ meal: 'partial' }).success).toBe(true);
    expect(observationInputSchema.safeParse({ notes: 'Slept well' }).success).toBe(true);
    expect(observationInputSchema.safeParse({}).success).toBe(false);
    expect(observationInputSchema.safeParse({ notes: '   ', meal: '' }).success).toBe(false);
  });
  it('wants the diastolic with the systolic and keeps readings in range', () => {
    expect(observationInputSchema.safeParse({ systolic: '120' }).success).toBe(false);
    expect(observationInputSchema.safeParse({ temperatureC: '60' }).success).toBe(false);
    expect(observationInputSchema.safeParse({ fluidIntakeMl: '9000' }).success).toBe(false);
  });
});

describe('discharge and handover input', () => {
  it('needs an outcome and a summary', () => {
    expect(dischargeInputSchema.safeParse({ dischargeOutcome: 'referred', dischargeSummary: 'Sent on' }).success).toBe(true);
    expect(dischargeInputSchema.safeParse({ dischargeOutcome: 'gone', dischargeSummary: 'x' }).success).toBe(false);
    expect(dischargeInputSchema.safeParse({ dischargeOutcome: 'sent_home', dischargeSummary: ' ' }).success).toBe(false);
  });
  it('needs a shift and notes', () => {
    expect(handoverInputSchema.parse({ shift: 'night', notes: 'Quiet', pendingTasks: '' }).pendingTasks).toBeNull();
    expect(handoverInputSchema.safeParse({ shift: 'noon', notes: 'x' }).success).toBe(false);
  });
});

describe('timing', () => {
  const now = new Date('2026-12-10T12:00:00Z');
  it('counts hours so far, or the whole stay once discharged', () => {
    expect(hoursAdmitted('2026-12-10T06:30:00Z', null, now)).toBe(5.5);
    expect(hoursAdmitted('2026-12-09T12:00:00Z', '2026-12-09T20:00:00Z', now)).toBe(8);
  });
  it('flags a long stay only while admitted', () => {
    expect(isLongStay('admitted', '2026-12-09T10:00:00Z', 24, now)).toBe(true);
    expect(isLongStay('admitted', '2026-12-10T10:00:00Z', 24, now)).toBe(false);
    expect(isLongStay('discharged', '2026-12-01T10:00:00Z', 24, now)).toBe(false);
  });
  it('words a stay in hours then days', () => {
    expect([lengthLabel(5.5), lengthLabel(36)]).toEqual(['5.5 hrs', '1.5 days']);
  });
  it('is next due one interval after the last round, or after admission', () => {
    expect(nextObservationDue('admitted', '2026-12-10T08:00:00Z', null, 240)).toBe('2026-12-10T12:00:00.000Z');
    expect(nextObservationDue('admitted', '2026-12-10T08:00:00Z', '2026-12-10T10:00:00Z', 60)).toBe('2026-12-10T11:00:00.000Z');
    expect(nextObservationDue('discharged', '2026-12-10T08:00:00Z', null, 60)).toBeNull();
  });
  it('treats 07:00 to 19:00 as the day shift', () => {
    expect([suggestedShift(6), suggestedShift(7), suggestedShift(18), suggestedShift(19), suggestedShift(0)]).toEqual(['night', 'day', 'day', 'night', 'night']);
  });
  it('reads list filters and ignores bad ones', () => {
    expect(parseAdmissionFilters({ status: 'admitted', from: '2026-12-01', to: 'x', q: ' ada ', page: '2' })).toEqual({ status: 'admitted', from: '2026-12-01', to: '', q: 'ada', page: 2 });
    expect(parseAdmissionFilters({ status: 'weird', page: '0' })).toMatchObject({ status: '', page: 1 });
  });
});

describe('wards and beds', () => {
  it('needs a name and a gender, with up to 40 beds', () => {
    expect(wardInputSchema.parse({ name: ' Girls ', gender: 'female', beds: '4', prefix: ' g ' })).toEqual({ name: 'Girls', gender: 'female', beds: 4, prefix: 'G' });
    expect(wardInputSchema.parse({ name: 'Mixed', gender: 'mixed' }).beds).toBe(0);
    expect(wardInputSchema.safeParse({ name: '', gender: 'male' }).success).toBe(false);
    expect(wardInputSchema.safeParse({ name: 'x', gender: 'robot' }).success).toBe(false);
    expect(wardInputSchema.safeParse({ name: 'x', gender: 'male', beds: '41' }).success).toBe(false);
    expect(wardInputSchema.safeParse({ name: 'x', gender: 'male', prefix: 'TOOLONG' }).success).toBe(false);
  });
  it('labels beds from the prefix, or the first letter of the name', () => {
    expect(bedLabels('Girls ward', 'G', 3)).toEqual(['G-1', 'G-2', 'G-3']);
    expect(bedLabels('  boys', '', 2)).toEqual(['B-1', 'B-2']);
    expect(bedLabels('x', '', 0)).toEqual([]);
  });
  it('needs a bed label of at most 20 characters', () => {
    expect(bedInputSchema.safeParse({ label: ' ' }).success).toBe(false);
    expect(bedInputSchema.safeParse({ label: 'x'.repeat(21) }).success).toBe(false);
    expect(bedInputSchema.parse({ label: ' Cot 1 ' }).label).toBe('Cot 1');
  });
});
