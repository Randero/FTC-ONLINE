import { describe, expect, it } from 'vitest';
import { todayIso } from '@/lib/time';

describe('todayIso', () => {
  it('uses the clinic time zone, not UTC', () => {
    // 23:30 UTC on 28 Feb is already 1 March in Lagos (UTC+1) but still 28 Feb in London in winter
    const now = new Date('2026-02-28T23:30:00Z');
    expect(todayIso(now, 'Africa/Lagos')).toBe('2026-03-01');
    expect(todayIso(now, 'Europe/London')).toBe('2026-02-28');
  });
});

import { parseTimestamp } from '@/lib/time';

describe('parseTimestamp', () => {
  it('reads database timestamps', () => {
    expect(parseTimestamp('2026-03-01 10:00:00+00').toISOString()).toBe('2026-03-01T10:00:00.000Z');
    expect(parseTimestamp('2026-03-01 10:00:00.123+01').toISOString()).toBe('2026-03-01T09:00:00.123Z');
    expect(parseTimestamp('2026-03-01T10:00:00Z').toISOString()).toBe('2026-03-01T10:00:00.000Z');
  });
});

import { clinicLocalToDate } from '@/lib/time';

describe('clinicLocalToDate', () => {
  it('reads typed clinic time in the clinic zone', () => {
    expect(clinicLocalToDate('2026-03-02T09:30', 'Africa/Lagos')?.toISOString()).toBe('2026-03-02T08:30:00.000Z');
    expect(clinicLocalToDate('2026-07-02T09:30', 'Europe/London')?.toISOString()).toBe('2026-07-02T08:30:00.000Z');
    expect(clinicLocalToDate('2026-01-02T09:30', 'UTC')?.toISOString()).toBe('2026-01-02T09:30:00.000Z');
  });
  it('rejects anything that is not a date and time', () => {
    expect(clinicLocalToDate('tomorrow', 'UTC')).toBeNull();
    expect(clinicLocalToDate('2026-13-45T10:00', 'UTC')).toBeNull();
  });
});
