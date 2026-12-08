import { describe, expect, it } from 'vitest';
import { isIdle, isLocked, isPassivePath, passwordProblem, registerFailure } from '@/lib/domain/auth/policy';

describe('passwordProblem', () => {
  it('accepts a strong password', () => {
    expect(passwordProblem('Clinic#2026ok')).toBeNull();
  });
  it.each([
    ['Short1!a', /at least 10/],
    ['alllowercase1!', /upper and lower/],
    ['ALLUPPERCASE1!', /upper and lower/],
    ['NoNumbersHere!', /number/],
    ['NoSymbols12345', /symbol/],
  ])('rejects %s', (password, message) => {
    expect(passwordProblem(password)).toMatch(message);
  });
  it('uses the school minimum length', () => {
    expect(passwordProblem('Ab1!defg', 8)).toBeNull();
    expect(passwordProblem('Ab1!defg', 12)).toMatch(/at least 12/);
  });
});

describe('lockout', () => {
  const now = new Date('2026-03-01T10:00:00Z');

  it('counts failures and locks on the fifth', () => {
    let state = { failedAttempts: 0, lockedUntil: null as Date | null };
    for (let i = 1; i <= 4; i++) {
      const r = registerFailure(state, now, 5, 15);
      expect(r.justLocked).toBe(false);
      expect(r.failedAttempts).toBe(i);
      state = r;
    }
    const fifth = registerFailure(state, now, 5, 15);
    expect(fifth.justLocked).toBe(true);
    expect(fifth.failedAttempts).toBe(0);
    expect(fifth.lockedUntil?.toISOString()).toBe('2026-03-01T10:15:00.000Z');
  });

  it('knows whether a lock is still running', () => {
    const lockedUntil = new Date('2026-03-01T10:15:00Z');
    expect(isLocked({ failedAttempts: 0, lockedUntil }, now)).toBe(true);
    expect(isLocked({ failedAttempts: 0, lockedUntil }, new Date('2026-03-01T10:15:01Z'))).toBe(false);
    expect(isLocked({ failedAttempts: 0, lockedUntil: null }, now)).toBe(false);
  });

  it('starts a fresh count after a lock has ended', () => {
    const expired = { failedAttempts: 4, lockedUntil: new Date('2026-03-01T09:00:00Z') };
    const r = registerFailure(expired, now, 5, 15);
    expect(r.failedAttempts).toBe(1);
    expect(r.justLocked).toBe(false);
  });
});

describe('idle timeout', () => {
  const now = Date.parse('2026-03-01T10:00:00Z');
  it('is idle only after the limit', () => {
    expect(isIdle(now - 29 * 60_000, now, 30)).toBe(false);
    expect(isIdle(now - 31 * 60_000, now, 30)).toBe(true);
  });
  it('is not idle without a recorded time', () => {
    expect(isIdle(null, now, 30)).toBe(false);
    expect(isIdle(Number.NaN, now, 30)).toBe(false);
  });
  it('treats polling endpoints as passive', () => {
    expect(isPassivePath('/api/ping')).toBe(true);
    expect(isPassivePath('/api/passive/queue')).toBe(true);
    expect(isPassivePath('/clinic/queue')).toBe(false);
  });
});
