import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { and, eq, isNull } from 'drizzle-orm';
import { db } from '@/lib/db';
import { permissionRole, permissions, roles, userRestrictedAccess, users } from '@/lib/db/schema';
import { createSupabaseServer } from '@/lib/supabase/server';
import { PERMISSION_KEYS, type PermissionKey } from './permissions.generated';

export interface StaffSession {
  authUserId: string;
  user: {
    id: number;
    schoolId: number;
    name: string;
    email: string;
    status: string;
    mustChangePassword: boolean;
    roleId: number | null;
    assignedClassId: number | null;
    assignedHouseId: number | null;
  };
  role: { id: number; slug: string; name: string } | null;
  /** every permission key the user holds (all of them for a super admin) */
  permissions: ReadonlySet<PermissionKey>;
  isSuperAdmin: boolean;
  /** restricted visit categories (counselling, reproductive health) this person has been named for */
  restrictedAccess: ReadonlySet<string>;
}

/**
 * The signed-in staff member, or null. The auth token is verified with Supabase on every request, then the staff
 * profile (role, status) is read from our own table. Cached for the length of one request.
 */
export const getSession = cache(async (): Promise<StaffSession | null> => {
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;

  const [row] = await db
    .select({
      id: users.id,
      schoolId: users.schoolId,
      name: users.name,
      email: users.email,
      status: users.status,
      mustChangePassword: users.mustChangePassword,
      roleId: users.roleId,
      assignedClassId: users.assignedClassId,
      assignedHouseId: users.assignedHouseId,
      roleSlug: roles.slug,
      roleName: roles.name,
    })
    .from(users)
    .leftJoin(roles, eq(roles.id, users.roleId))
    .where(and(eq(users.authUserId, data.user.id), isNull(users.deletedAt)))
    .limit(1);

  // a valid login without a staff profile, or a suspended profile, has no access
  if (!row || row.status !== 'active') return null;

  const isSuperAdmin = row.roleSlug === 'super_admin';
  let held: PermissionKey[] = [];
  if (isSuperAdmin) {
    held = [...PERMISSION_KEYS];
  } else if (row.roleId) {
    const rows = await db
      .select({ key: permissions.key })
      .from(permissionRole)
      .innerJoin(permissions, eq(permissions.id, permissionRole.permissionId))
      .where(eq(permissionRole.roleId, row.roleId));
    held = rows.map((r) => r.key as PermissionKey).filter((k) => (PERMISSION_KEYS as readonly string[]).includes(k));
  }

  const named = await db.select({ category: userRestrictedAccess.category }).from(userRestrictedAccess).where(eq(userRestrictedAccess.userId, row.id));

  return {
    authUserId: data.user.id,
    user: {
      id: row.id,
      schoolId: row.schoolId,
      name: row.name,
      email: row.email,
      status: row.status,
      mustChangePassword: row.mustChangePassword,
      roleId: row.roleId,
      assignedClassId: row.assignedClassId,
      assignedHouseId: row.assignedHouseId,
    },
    role: row.roleId && row.roleSlug ? { id: row.roleId, slug: row.roleSlug, name: row.roleName ?? row.roleSlug } : null,
    permissions: new Set(held),
    isSuperAdmin,
    restrictedAccess: new Set(named.map((n) => n.category)),
  };
});

/** Pages and actions that need a signed-in user. Sends everyone else to the sign-in page. */
export async function requireSession(options: { allowPasswordChange?: boolean } = {}): Promise<StaffSession> {
  const session = await getSession();
  if (!session) redirect('/login');
  // a new or reset account must choose its own password before using anything else
  if (session.user.mustChangePassword && !options.allowPasswordChange) redirect('/account/password');
  return session;
}

/** True when the user holds ANY of the listed permissions. */
export function can(session: StaffSession, ...keys: PermissionKey[]): boolean {
  return keys.some((k) => session.permissions.has(k));
}

/**
 * The gate in front of every page, server action and route handler:
 * sign-in required, then at least one of the listed permissions, otherwise the "no access" page.
 */
export async function requirePermission(...keys: PermissionKey[]): Promise<StaffSession> {
  const session = await requireSession();
  if (!can(session, ...keys)) redirect('/forbidden');
  return session;
}
