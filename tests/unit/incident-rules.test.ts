import { describe, expect, it } from 'vitest';
import { contactInputSchema, incidentInputSchema, notInFuture, parseContactFilters, parseIncidentFilters } from '@/lib/domain/incidents/rules';
import { clinicNowLocal } from '@/lib/time';

const good = { occurredAt: '2026-12-10T09:30', type: 'fall', location: 'Football pitch', severity: 'moderate', description: 'Fell during a match.' };

describe('incident report input', () => {
  it('accepts a report with only the required parts', () => {
    const r = incidentInputSchema().parse(good);
    expect(r).toMatchObject({ patientId: null, visitId: null, activity: null, witnesses: null, actionTaken: null, location: 'Football pitch' });
  });
  it('reads the patient and visit ids when given', () => {
    expect(incidentInputSchema().parse({ ...good, patientId: '12', visitId: '3' })).toMatchObject({ patientId: 12, visitId: 3 });
  });
  it('asks for when, where, what kind, how severe and what happened', () => {
    const r = incidentInputSchema().safeParse({ occurredAt: '', type: 'x', location: ' ', severity: 'x', description: '' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.map((i) => i.path[0]).sort()).toEqual(['description', 'location', 'occurredAt', 'severity', 'type']);
  });
  it('refuses a badly typed moment', () => {
    expect(incidentInputSchema().safeParse({ ...good, occurredAt: '10/12/2026 9:30' }).success).toBe(false);
  });
});

describe('guardian contact input', () => {
  it('needs a patient and a method, and the time is optional', () => {
    const r = contactInputSchema().parse({ patientId: '5', method: 'sms' });
    expect(r).toMatchObject({ patientId: 5, method: 'sms', guardianId: null, contactedAt: '' });
    expect(contactInputSchema().safeParse({ method: 'sms' }).success).toBe(false);
    expect(contactInputSchema().safeParse({ patientId: '5', method: 'carrier pigeon' }).success).toBe(false);
  });
});

describe('moments and filters', () => {
  it('does not accept a moment in the future (a minute of clock drift is allowed)', () => {
    const now = new Date('2026-12-10T10:00:00Z');
    expect(notInFuture(new Date('2026-12-10T09:59:00Z'), now)).toBe(true);
    expect(notInFuture(new Date('2026-12-10T10:00:30Z'), now)).toBe(true);
    expect(notInFuture(new Date('2026-12-10T10:05:00Z'), now)).toBe(false);
  });
  it('writes the clinic time the way a date-and-time box wants it', () => {
    expect(clinicNowLocal(new Date('2026-12-10T22:45:00Z'), 'Africa/Lagos')).toBe('2026-12-10T23:45');
    expect(clinicNowLocal(new Date('2026-12-10T23:30:00Z'), 'Africa/Lagos')).toBe('2026-12-11T00:30');
  });
  it('reads list filters, ignoring unknown values', () => {
    expect(parseIncidentFilters({ type: 'fall', severity: 'huge', location: ' pitch ', page: '2' })).toEqual({ type: 'fall', severity: '', location: 'pitch', page: 2 });
    expect(parseIncidentFilters({ page: '-4' }).page).toBe(1);
    expect(parseContactFilters({ method: 'sms', q: ' ada ', page: 'x' })).toEqual({ method: 'sms', q: 'ada', page: 1 });
  });
});
