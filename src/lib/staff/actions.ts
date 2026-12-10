'use server';

import { randomInt } from 'node:crypto';
import { and, eq, isNull } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { recordAudit } from '@/lib/audit';
import { requirePermission, type StaffSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { houses, permissionRole, permissions, schoolClasses, users } from '@/lib/db/schema';
import { DEFAULT_ROLES } from '@/lib/auth/permissions.generated';
import { cleanPermissionKeys, roleEditProblem } from '@/lib/domain/roles/rules';
import { generateTemporaryPassword, staffChangeProblem, staffEditSchema, staffInputSchema, SUPER_ADMIN_SLUG, type StaffStatus } from '@/lib/domain/staff/rules';
import { createSupabaseAdmin } from '@/lib/supabase/admin';
import { activeSuperAdmins, getRole, getStaff, permissionKeysOf, type RoleOption } from './queries';

export interface StaffFormState {
  errors?: Record<string, string>;
  message?: string;
  saved?: string;
  /** shown once to the administrator, never stored */
  tempPassword?: { email: string; password: string };
}

const firstIssues = (issues: { path: PropertyKey[]; message: string }[]) => {
  const errors: Record<string, string> = {};
  for (const issue of issues) errors[String(issue.path[0])] ??= issue.message;
  return errors;
};

const formObject = (form: FormData) => Object.fromEntries([...form.entries()].filter(([k, v]) => typeof v === 'string' && !k.startsWith('$ACTION'))) as Record<string, string>;
const newPassword = () => generateTemporaryPassword((n) => randomInt(n));
const actor = (s: StaffSession) => ({ schoolId: s.user.schoolId, userId: s.user.id, userName: s.user.name });

/** The role must belong to this school, and only a super admin may hand out the super admin role. */
async function usableRole(session: StaffSession, roleId: number): Promise<{ role: RoleOption; error: null } | { role: null; error: string }> {
  const role = await getRole(session.user.schoolId, roleId);
  if (!role) return { role: null, error: 'Choose a role from the list.' };
  if (role.slug === SUPER_ADMIN_SLUG && !session.isSuperAdmin) return { role: null, error: 'Only a super admin can give the super admin role.' };
  return { role, error: null };
}

/** The class and house must be this school's own, whatever the form says. */
async function ownGroupIds(schoolId: number, classId: number | null, houseId: number | null) {
  const [c, h] = await Promise.all([
    classId ? db.select({ id: schoolClasses.id }).from(schoolClasses).where(and(eq(schoolClasses.id, classId), eq(schoolClasses.schoolId, schoolId))).limit(1) : Promise.resolve([{ id: null }]),
    houseId ? db.select({ id: houses.id }).from(houses).where(and(eq(houses.id, houseId), eq(houses.schoolId, schoolId))).limit(1) : Promise.resolve([{ id: null }]),
  ]);
  return { classId: c[0]?.id ?? null, houseId: h[0]?.id ?? null };
}

// ------------------------------------------------------------------------------------------------- accounts

export async function createStaff(_previous: StaffFormState, form: FormData): Promise<StaffFormState> {
  const session = await requirePermission('users.manage');
  const parsed = staffInputSchema.safeParse(formObject(form));
  if (!parsed.success) return { errors: firstIssues(parsed.error.issues) };
  const d = parsed.data;
  const schoolId = session.user.schoolId;

  const picked = await usableRole(session, d.roleId);
  if (!picked.role) return { errors: { roleId: picked.error } };
  const [taken] = await db.select({ id: users.id }).from(users).where(eq(users.email, d.email)).limit(1);
  if (taken) return { errors: { email: 'Someone already has an account with this email address.' } };
  const groups = await ownGroupIds(schoolId, d.classId, d.houseId);

  const password = newPassword();
  const admin = createSupabaseAdmin();
  const created = await admin.auth.admin.createUser({ email: d.email, password, email_confirm: true });
  if (created.error || !created.data.user) return { message: `The sign-in could not be created: ${created.error?.message ?? 'unknown problem'}` };
  const authId = created.data.user.id;

  try {
    const now = new Date().toISOString();
    const [row] = await db
      .insert(users)
      .values({ schoolId, roleId: picked.role.id, name: d.name, email: d.email, phone: d.phone, jobTitle: d.jobTitle, status: 'active', mustChangePassword: true, authUserId: authId, assignedClassId: groups.classId, assignedHouseId: groups.houseId, createdAt: now, updatedAt: now })
      .returning({ id: users.id });
    await recordAudit({ event: 'create', ...actor(session), type: 'users', id: row!.id, description: `Created the ${picked.role.name} account of ${d.name} (${d.email})` });
    revalidatePath('/admin/staff');
    return { saved: `${d.name} can now sign in.`, tempPassword: { email: d.email, password } };
  } catch (error) {
    // do not leave a sign-in without a profile behind
    await admin.auth.admin.deleteUser(authId).catch(() => undefined);
    console.error('Creating a staff profile failed', error);
    return { message: 'The account could not be saved. Nothing was created; please try again.' };
  }
}

export async function updateStaff(id: number, _previous: StaffFormState, form: FormData): Promise<StaffFormState> {
  const session = await requirePermission('users.manage');
  const schoolId = session.user.schoolId;
  const target = await getStaff(schoolId, id);
  if (!target) return { message: 'That account no longer exists.' };
  const parsed = staffEditSchema.safeParse(formObject(form));
  if (!parsed.success) return { errors: firstIssues(parsed.error.issues) };
  const d = parsed.data;

  const picked = await usableRole(session, d.roleId);
  if (!picked.role) return { errors: { roleId: picked.error } };
  const problem = staffChangeProblem({
    actorId: session.user.id,
    actorIsSuperAdmin: session.isSuperAdmin,
    targetId: target.id,
    targetIsSuperAdmin: target.roleSlug === SUPER_ADMIN_SLUG,
    newRoleIsSuperAdmin: picked.role.slug === SUPER_ADMIN_SLUG,
    newStatus: target.status as StaffStatus,
    activeSuperAdmins: await activeSuperAdmins(schoolId),
  });
  if (problem) return { message: problem };
  const groups = await ownGroupIds(schoolId, d.classId, d.houseId);

  await db
    .update(users)
    .set({ name: d.name, phone: d.phone, jobTitle: d.jobTitle, roleId: picked.role.id, assignedClassId: groups.classId, assignedHouseId: groups.houseId, updatedAt: new Date().toISOString() })
    .where(and(eq(users.id, id), eq(users.schoolId, schoolId)));
  const was = { name: target.name, phone: target.phone, jobTitle: target.jobTitle, role: target.roleName, class: target.classId, house: target.houseId };
  const now = { name: d.name, phone: d.phone, jobTitle: d.jobTitle, role: picked.role.name, class: groups.classId, house: groups.houseId };
  await recordAudit({ event: target.roleId !== picked.role.id ? 'permission' : 'update', ...actor(session), type: 'users', id, description: `Updated the account of ${d.name}${target.roleId !== picked.role.id ? ` (role ${target.roleName ?? 'none'} → ${picked.role.name})` : ''}`, old: was, new: now });
  revalidatePath('/admin/staff');
  revalidatePath(`/admin/staff/${id}`);
  return { saved: 'Saved.' };
}

export async function setStaffStatus(id: number, status: StaffStatus): Promise<StaffFormState> {
  const session = await requirePermission('users.manage');
  const schoolId = session.user.schoolId;
  const target = await getStaff(schoolId, id);
  if (!target) return { message: 'That account no longer exists.' };
  const problem = staffChangeProblem({
    actorId: session.user.id,
    actorIsSuperAdmin: session.isSuperAdmin,
    targetId: target.id,
    targetIsSuperAdmin: target.roleSlug === SUPER_ADMIN_SLUG,
    newRoleIsSuperAdmin: target.roleSlug === SUPER_ADMIN_SLUG,
    newStatus: status,
    activeSuperAdmins: await activeSuperAdmins(schoolId),
  });
  if (problem) return { message: problem };

  await db.update(users).set({ status, updatedAt: new Date().toISOString() }).where(and(eq(users.id, id), eq(users.schoolId, schoolId)));
  const authId = (await db.select({ a: users.authUserId }).from(users).where(eq(users.id, id)).limit(1))[0]?.a;
  // a suspended person is refused on every request already; banning the sign-in as well stops a new one being started
  if (authId) await createSupabaseAdmin().auth.admin.updateUserById(authId, { ban_duration: status === 'active' ? 'none' : '876000h' }).catch((e) => console.error('Ban update failed', e));
  await recordAudit({ event: 'update', ...actor(session), type: 'users', id, description: `${status === 'active' ? 'Reactivated' : 'Suspended'} the account of ${target.name}`, old: { status: target.status }, new: { status } });
  revalidatePath('/admin/staff');
  revalidatePath(`/admin/staff/${id}`);
  return { saved: status === 'active' ? 'The account is active again.' : 'The account is suspended. They are signed out of every new request.' };
}

export async function resetStaffPassword(id: number): Promise<StaffFormState> {
  const session = await requirePermission('users.manage');
  const schoolId = session.user.schoolId;
  const target = await getStaff(schoolId, id);
  if (!target) return { message: 'That account no longer exists.' };
  if (target.roleSlug === SUPER_ADMIN_SLUG && !session.isSuperAdmin) return { message: 'Only a super admin can reset a super admin password.' };
  const [row] = await db.select({ a: users.authUserId }).from(users).where(and(eq(users.id, id), eq(users.schoolId, schoolId), isNull(users.deletedAt))).limit(1);
  if (!row?.a) return { message: 'This account has no sign-in to reset.' };

  const password = newPassword();
  const result = await createSupabaseAdmin().auth.admin.updateUserById(row.a, { password });
  if (result.error) return { message: `The password could not be reset: ${result.error.message}` };
  await db.update(users).set({ mustChangePassword: true, failedLoginAttempts: 0, lockedUntil: null, updatedAt: new Date().toISOString() }).where(eq(users.id, id));
  await recordAudit({ event: 'permission', ...actor(session), type: 'users', id, description: `Reset the password of ${target.name}` });
  revalidatePath(`/admin/staff/${id}`);
  return { saved: 'A new one-time password is ready.', tempPassword: { email: target.email, password } };
}

export async function unlockStaff(id: number): Promise<StaffFormState> {
  const session = await requirePermission('users.manage');
  const target = await getStaff(session.user.schoolId, id);
  if (!target) return { message: 'That account no longer exists.' };
  await db.update(users).set({ failedLoginAttempts: 0, lockedUntil: null }).where(and(eq(users.id, id), eq(users.schoolId, session.user.schoolId)));
  await recordAudit({ event: 'update', ...actor(session), type: 'users', id, description: `Unlocked the account of ${target.name}` });
  revalidatePath('/admin/staff');
  revalidatePath(`/admin/staff/${id}`);
  return { saved: 'The account is unlocked.' };
}

// ------------------------------------------------------------------------------------------------- roles

export async function saveRolePermissions(roleId: number, _previous: StaffFormState, form: FormData): Promise<StaffFormState> {
  const session = await requirePermission('roles.manage');
  const role = await getRole(session.user.schoolId, roleId);
  if (!role) return { message: 'That role no longer exists.' };
  const keys = cleanPermissionKeys(form.getAll('permission'));
  const before = new Set(await permissionKeysOf(roleId));
  const problem = roleEditProblem({ actorIsSuperAdmin: session.isSuperAdmin, actorRoleId: session.user.roleId, actorPermissions: session.permissions, roleId, roleIsSuperAdmin: role.slug === SUPER_ADMIN_SLUG, before, after: keys });
  if (problem) return { message: problem };
  return applyPermissions(session, role.id, role.name, before, keys);
}

/** Puts a built-in role back to the permissions it had when the system was installed. */
export async function resetRolePermissions(roleId: number): Promise<StaffFormState> {
  const session = await requirePermission('roles.manage');
  const role = await getRole(session.user.schoolId, roleId);
  if (!role) return { message: 'That role no longer exists.' };
  const preset = DEFAULT_ROLES.find((r) => r.slug === role.slug);
  if (!preset?.permissions) return { message: 'This role has no built-in settings to go back to.' };
  const keys = [...preset.permissions];
  const before = new Set(await permissionKeysOf(roleId));
  const problem = roleEditProblem({ actorIsSuperAdmin: session.isSuperAdmin, actorRoleId: session.user.roleId, actorPermissions: session.permissions, roleId, roleIsSuperAdmin: false, before, after: keys });
  if (problem) return { message: problem };
  return applyPermissions(session, role.id, role.name, before, keys, 'Put back to the built-in permissions');
}

async function applyPermissions(session: StaffSession, roleId: number, roleName: string, before: ReadonlySet<string>, keys: readonly string[], saved = 'Saved.'): Promise<StaffFormState> {
  const rows = await db.select({ id: permissions.id, key: permissions.key }).from(permissions);
  const wanted = rows.filter((r) => keys.includes(r.key));
  await db.transaction(async (tx) => {
    await tx.delete(permissionRole).where(eq(permissionRole.roleId, roleId));
    if (wanted.length) await tx.insert(permissionRole).values(wanted.map((r) => ({ roleId, permissionId: r.id })));
  });
  const added = keys.filter((k) => !before.has(k));
  const removed = [...before].filter((k) => !keys.includes(k));
  await recordAudit({
    event: 'permission',
    ...actor(session),
    type: 'roles',
    id: roleId,
    description: `Changed what the ${roleName} role may do (${added.length} added, ${removed.length} removed)`,
    old: { removed: removed.join(', ') || null },
    new: { added: added.join(', ') || null },
  });
  revalidatePath('/admin/roles');
  revalidatePath(`/admin/roles/${roleId}`);
  return { saved };
}

