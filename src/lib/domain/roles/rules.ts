import { PERMISSION_KEYS, type PermissionKey } from '@/lib/auth/permissions.generated';

/** Rules for editing what a role may do. Pure functions. */

const KNOWN = new Set<string>(PERMISSION_KEYS);

/** Keeps only real permission keys, once each, in the system's own order. */
export function cleanPermissionKeys(raw: readonly FormDataEntryValue[]): PermissionKey[] {
  const wanted = new Set(raw.filter((v): v is string => typeof v === 'string' && KNOWN.has(v)));
  return PERMISSION_KEYS.filter((k) => wanted.has(k));
}

export interface RoleEdit {
  actorIsSuperAdmin: boolean;
  actorRoleId: number | null;
  actorPermissions: ReadonlySet<string>;
  roleId: number;
  roleIsSuperAdmin: boolean;
  before: ReadonlySet<string>;
  after: readonly string[];
}

/**
 * Why an edit to a role must be refused, or null when it is fine. Nobody can give out more power than they hold
 * themselves, and nobody can edit the role they belong to, so a person with "edit roles" cannot make themselves a super admin.
 */
export function roleEditProblem(e: RoleEdit): string | null {
  if (e.roleIsSuperAdmin) return 'The super admin role always holds every permission and cannot be changed.';
  if (e.actorIsSuperAdmin) return null;
  if (e.actorRoleId === e.roleId) return 'You cannot change the permissions of your own role.';
  const beyond = e.after.filter((k) => !e.before.has(k) && !e.actorPermissions.has(k));
  if (beyond.length > 0) return 'You can only give a role permissions that you hold yourself.';
  const removedBeyond = [...e.before].filter((k) => !e.after.includes(k) && !e.actorPermissions.has(k));
  if (removedBeyond.length > 0) return 'You cannot take away permissions that you do not hold yourself.';
  return null;
}
