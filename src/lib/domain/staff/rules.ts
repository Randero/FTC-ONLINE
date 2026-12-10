import { z } from 'zod';

/** Rules for staff accounts. Pure functions: nothing here touches the database. */

export const STAFF_STATUSES = ['active', 'suspended'] as const;
export type StaffStatus = (typeof STAFF_STATUSES)[number];
export const SUPER_ADMIN_SLUG = 'super_admin';

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use at most ${max} characters.`)
    .optional()
    .transform((v) => (v ? v : null));

const optionalId = z
  .string()
  .optional()
  .transform((v) => (v && /^\d+$/.test(v) ? Number(v) : null));

export const staffInputSchema = z.object({
  name: z.string().trim().min(2, 'Enter the full name.').max(120, 'Use at most 120 characters.'),
  email: z.string().trim().toLowerCase().max(190, 'That address is too long.').pipe(z.email('Enter a valid email address.')),
  phone: optionalText(30),
  jobTitle: optionalText(120),
  roleId: z.string().regex(/^\d+$/, 'Choose a role.').transform(Number),
  classId: optionalId,
  houseId: optionalId,
});
export type StaffInput = z.infer<typeof staffInputSchema>;
/** When editing, the email cannot change: it is the person's sign-in identity. */
export const staffEditSchema = staffInputSchema.omit({ email: true });

const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWER = 'abcdefghijkmnopqrstuvwxyz';
const DIGITS = '23456789';
const SYMBOLS = '!#$%*+-=?@';

/**
 * A one-time password for a new or reset account: 14 characters with upper and lower case, digits and symbols,
 * leaving out look-alike characters (0/O, 1/l/I) so it can be read out or copied by hand. `pick(n)` must return a
 * uniformly random integer below n (crypto.randomInt in production).
 */
export function generateTemporaryPassword(pick: (below: number) => number): string {
  const from = (set: string) => set[pick(set.length)]!;
  const all = UPPER + LOWER + DIGITS + SYMBOLS;
  const chars = [from(UPPER), from(LOWER), from(DIGITS), from(SYMBOLS)];
  while (chars.length < 14) chars.push(from(all));
  for (let i = chars.length - 1; i > 0; i--) {
    const j = pick(i + 1);
    [chars[i], chars[j]] = [chars[j]!, chars[i]!];
  }
  return chars.join('');
}

export interface StaffChange {
  actorId: number;
  actorIsSuperAdmin: boolean;
  targetId: number;
  targetIsSuperAdmin: boolean;
  /** the role the account will have afterwards (the same one when the role is not being changed) */
  newRoleIsSuperAdmin: boolean;
  newStatus: StaffStatus;
  /** how many active super admins there are right now, the target included */
  activeSuperAdmins: number;
}

/** Why a change to a staff account must be refused, or null when it is fine. */
export function staffChangeProblem(c: StaffChange): string | null {
  if ((c.targetIsSuperAdmin || c.newRoleIsSuperAdmin) && !c.actorIsSuperAdmin) return 'Only a super admin can manage a super admin account.';
  if (c.actorId === c.targetId) {
    if (c.newStatus !== 'active') return 'You cannot suspend your own account.';
    if (c.targetIsSuperAdmin !== c.newRoleIsSuperAdmin) return 'You cannot change your own role.';
  }
  const losesSuperAdmin = c.targetIsSuperAdmin && (!c.newRoleIsSuperAdmin || c.newStatus !== 'active');
  if (losesSuperAdmin && c.activeSuperAdmins <= 1) return 'There must always be at least one active super admin.';
  return null;
}

/** True while an account is locked after too many wrong passwords. */
export function isStaffLocked(lockedUntil: string | null, now: Date): boolean {
  return lockedUntil !== null && new Date(lockedUntil).getTime() > now.getTime();
}
