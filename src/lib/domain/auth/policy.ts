/**
 * Sign-in rules, ported from the PHP system (LoginController, ClinicAccess, AccountController). Pure functions: no I/O.
 */

/** At least `minLength` characters with upper and lower case, a number and a symbol. Returns a message, or null when fine. */
export function passwordProblem(password: string, minLength = 10): string | null {
  if (password.length < minLength) return `Use at least ${minLength} characters.`;
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password)) return 'Use both upper and lower case letters.';
  if (!/\d/.test(password)) return 'Include at least one number.';
  if (!/[^A-Za-z0-9]/.test(password)) return 'Include at least one symbol, for example ! or #.';
  return null;
}

export interface LockState {
  failedAttempts: number;
  lockedUntil: Date | null;
}

export function isLocked(state: LockState, now: Date): boolean {
  return state.lockedUntil !== null && state.lockedUntil.getTime() > now.getTime();
}

/**
 * A wrong password was entered. After `maxAttempts` in a row the account is locked for `lockoutMinutes`,
 * and the counter starts again once the lock ends.
 */
export function registerFailure(
  state: LockState,
  now: Date,
  maxAttempts: number,
  lockoutMinutes: number,
): LockState & { justLocked: boolean } {
  // a lock that has already ended starts a fresh count
  const base = state.lockedUntil && !isLocked(state, now) ? 0 : state.failedAttempts;
  const failedAttempts = base + 1;
  if (failedAttempts >= maxAttempts) {
    return { failedAttempts: 0, lockedUntil: new Date(now.getTime() + lockoutMinutes * 60_000), justLocked: true };
  }
  return { failedAttempts, lockedUntil: null, justLocked: false };
}

/** True when the last activity is older than the idle limit. */
export function isIdle(lastSeenMs: number | null, nowMs: number, idleMinutes: number): boolean {
  if (lastSeenMs === null || Number.isNaN(lastSeenMs)) return false;
  return nowMs - lastSeenMs > idleMinutes * 60_000;
}

/** Screens that poll in the background (alerts bell, queue refresh) must not keep an idle session alive. */
export function isPassivePath(pathname: string): boolean {
  return pathname === '/api/ping' || pathname === '/api/alerts' || pathname.startsWith('/api/passive/');
}
