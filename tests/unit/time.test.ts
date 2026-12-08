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
