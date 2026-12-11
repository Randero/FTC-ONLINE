import { describe, expect, it } from 'vitest';
import { noticeScope, parseWindow, windowStart } from '@/lib/domain/notices/rules';

describe('class notices rules', () => {
  it('accepts only the offered windows', () => {
    expect([parseWindow(undefined), parseWindow('3'), parseWindow('7'), parseWindow('14'), parseWindow('5'), parseWindow('abc')]).toEqual([1, 3, 7, 14, 1, 1]);
  });
  it('counts today as the first day of a window', () => {
    expect(windowStart('2026-12-10', 1)).toBe('2026-12-10');
    expect(windowStart('2026-12-10', 7)).toBe('2026-12-04');
    expect(windowStart('2026-03-02', 3)).toBe('2026-02-28');
  });
  it('limits a teacher to their class, a house master to their house, and others to nothing', () => {
    expect(noticeScope({ assignedClassId: 4, assignedHouseId: 9 })).toEqual({ classId: 4, houseId: null });
    expect(noticeScope({ assignedClassId: null, assignedHouseId: 9 })).toEqual({ classId: null, houseId: 9 });
    expect(noticeScope({ assignedClassId: null, assignedHouseId: null })).toEqual({ classId: null, houseId: null });
  });
});
