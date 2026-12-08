import { describe, expect, it } from 'vitest';
import {
  canViewRestricted,
  compareQueue,
  formatMinutes,
  isFrequentVisitor,
  isOpen,
  maskRestricted,
  priorityInputSchema,
  statusAfterCall,
  visitInputSchema,
  waitingMinutes,
} from '@/lib/domain/visits/rules';

const at = (hhmm: string) => new Date(`2026-03-02T${hhmm}:00Z`);

describe('queue order', () => {
  const v = (priority: string, time: string) => ({ priority, arrivedAt: at(time) });
  it('puts emergencies first, then urgent, then routine, oldest first within a level', () => {
    const queue = [v('routine', '08:00'), v('urgent', '09:00'), v('emergency', '10:00'), v('routine', '07:30'), v('emergency', '09:30')];
    const sorted = [...queue].sort(compareQueue).map((x) => `${x.priority}@${x.arrivedAt.toISOString().slice(11, 16)}`);
    expect(sorted).toEqual(['emergency@09:30', 'emergency@10:00', 'urgent@09:00', 'routine@07:30', 'routine@08:00']);
  });
});

describe('open visits', () => {
  it.each([['waiting', true], ['in_triage', true], ['with_clinician', true], ['completed', false], ['cancelled', false]])('%s open=%s', (s, open) => {
    expect(isOpen(s)).toBe(open);
  });
  it('only a waiting patient moves to triage when called', () => {
    expect(statusAfterCall('waiting')).toBe('in_triage');
    expect(statusAfterCall('in_triage')).toBeNull();
    expect(statusAfterCall('completed')).toBeNull();
  });
});

describe('waiting time', () => {
  it('ends at the call, else the completion, else now', () => {
    expect(waitingMinutes(at('08:00'), at('08:12'), at('09:00'), at('10:00'))).toBe(12);
    expect(waitingMinutes(at('08:00'), null, at('08:40'), at('10:00'))).toBe(40);
    expect(waitingMinutes(at('08:00'), null, null, at('08:07'))).toBe(7);
  });
  it('is never negative', () => {
    expect(waitingMinutes(at('09:00'), null, null, at('08:00'))).toBe(0);
  });
  it('formats minutes', () => {
    expect(formatMinutes(12)).toBe('12 min');
    expect(formatMinutes(65)).toBe('1 h 05 min');
  });
});

describe('frequent visitors', () => {
  it('flags at the threshold', () => {
    expect(isFrequentVisitor(4, 5)).toBe(false);
    expect(isFrequentVisitor(5, 5)).toBe(true);
    expect(isFrequentVisitor(9, 0)).toBe(false);
  });
});

describe('restricted visits', () => {
  it('are open to everyone when not restricted, and only to named staff when restricted', () => {
    expect(canViewRestricted(null, new Set())).toBe(true);
    expect(canViewRestricted('counselling', new Set())).toBe(false);
    expect(canViewRestricted('counselling', new Set(['counselling']))).toBe(true);
    expect(canViewRestricted('counselling', new Set(['reproductive_health']))).toBe(false);
  });
  it('hide the complaint from everyone else', () => {
    const visit = { restrictedCategory: 'counselling', complaint: 'Anxiety', id: 1 };
    expect(maskRestricted(visit, new Set())).toMatchObject({ complaint: 'Restricted visit', hidden: true, id: 1 });
    expect(maskRestricted(visit, new Set(['counselling']))).toMatchObject({ complaint: 'Anxiety', hidden: false });
  });
});

describe('sign-in form', () => {
  const now = new Date('2026-03-02T10:00:00Z');
  const schema = visitInputSchema(now);
  const valid = { patientId: '12', complaint: 'Headache', sentBy: 'self', priority: 'routine' };
  it('accepts the minimum', () => {
    const r = schema.parse({ ...valid, complaintDetails: '', arrivedAt: '', restrictedCategory: '' });
    expect(r.patientId).toBe(12);
    expect(r.arrivedAt).toBeUndefined();
    expect(r.restrictedCategory).toBeUndefined();
  });
  it.each([
    [{ patientId: '' }, 'Choose the patient.'],
    [{ complaint: '   ' }, 'Say why the patient came.'],
    [{ sentBy: 'nobody' }, 'Choose who sent the patient.'],
    [{ priority: 'whenever' }, 'Choose the priority.'],
    [{ arrivedAt: '2026-03-02T11:00:00Z' }, 'Arrival time cannot be in the future.'],
    [{ arrivedAt: 'yesterday-ish' }, 'Enter a valid arrival time.'],
  ])('rejects %j', (change, message) => {
    const r = schema.safeParse({ ...valid, ...change });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.map((i) => i.message)).toContain(message);
  });
  it('allows an arrival time earlier today and only known restricted categories', () => {
    expect(schema.safeParse({ ...valid, arrivedAt: '2026-03-02T09:30:00Z' }).success).toBe(true);
    expect(schema.safeParse({ ...valid, restrictedCategory: 'counselling' }).success).toBe(true);
    expect(schema.safeParse({ ...valid, restrictedCategory: 'gossip' }).success).toBe(false);
  });
  it('accepts only the three priorities when changing priority', () => {
    expect(priorityInputSchema.safeParse({ priority: 'urgent' }).success).toBe(true);
    expect(priorityInputSchema.safeParse({ priority: 'low' }).success).toBe(false);
  });
});
