import { describe, expect, it } from 'vitest';
import { daysLate, followUpState, parseFollowUpFilter } from '@/lib/domain/follow-ups/rules';
import { DEFAULT_EXCUSE_REASON, describePeriod, excuseInputSchema, isActiveOn } from '@/lib/domain/excuse-slips/rules';

describe('follow-ups', () => {
  it('knows where a follow-up stands', () => {
    expect(followUpState('2026-12-10', null, '2026-12-10')).toBe('today');
    expect(followUpState('2026-12-09', null, '2026-12-10')).toBe('overdue');
    expect(followUpState('2026-12-11', null, '2026-12-10')).toBe('upcoming');
    expect(followUpState('2026-12-01', '2026-12-02T10:00:00Z', '2026-12-10')).toBe('done');
  });
  it('counts days late across a month end', () => {
    expect(daysLate('2026-11-29', '2026-12-02')).toBe(3);
    expect(daysLate('2026-12-12', '2026-12-10')).toBe(0);
  });
  it('falls back to open for an unknown filter', () => {
    expect(parseFollowUpFilter('overdue')).toBe('overdue');
    expect(parseFollowUpFilter('x')).toBe('open');
    expect(parseFollowUpFilter(undefined)).toBe('open');
  });
});

describe('excuse slips', () => {
  const good = { type: 'sports', fromDate: '2026-12-10', toDate: '2026-12-12', reason: '' };
  it('uses the general reason when none is given', () => {
    const r = excuseInputSchema.safeParse(good);
    expect(r.success && r.data.reason).toBe(DEFAULT_EXCUSE_REASON);
  });
  it('rejects an end before the start, a bad type and a very long span', () => {
    expect(excuseInputSchema.safeParse({ ...good, toDate: '2026-12-09' }).success).toBe(false);
    expect(excuseInputSchema.safeParse({ ...good, type: 'nap' }).success).toBe(false);
    expect(excuseInputSchema.safeParse({ ...good, toDate: '2027-06-01' }).success).toBe(false);
    expect(excuseInputSchema.safeParse({ ...good, fromDate: '2026-13-40' }).success).toBe(false);
  });
  it('counts both end days as in force', () => {
    const slip = { fromDate: '2026-12-10', toDate: '2026-12-12' };
    expect(isActiveOn(slip, '2026-12-09')).toBe(false);
    expect(isActiveOn(slip, '2026-12-10')).toBe(true);
    expect(isActiveOn(slip, '2026-12-12')).toBe(true);
    expect(isActiveOn(slip, '2026-12-13')).toBe(false);
  });
  it('describes a single day and a span', () => {
    expect(describePeriod('2026-12-10', '2026-12-10')).toBe('Thursday, 10 December 2026');
    expect(describePeriod('2026-12-10', '2026-12-12')).toContain(' to Saturday, 12 December 2026');
  });
});
