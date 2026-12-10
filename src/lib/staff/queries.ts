import 'server-only';
import { and, asc, count, eq, ilike, isNull, or, type SQL } from 'drizzle-orm';
import { db } from '@/lib/db';
import { houses, permissionRole, permissions, roles, schoolClasses, users } from '@/lib/db/schema';
import { SUPER_ADMIN_SLUG } from '@/lib/domain/staff/rules';

export interface StaffRow {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  jobTitle: string | null;
  status: string;
  roleId: number | null;
  roleName: string | null;
  roleSlug: string | null;
  lastLoginAt: string | null;
  lockedUntil: string | null;
  classId: number | null;
  houseId: number | null;
  mustChangePassword: boolean;
}

const columns = {
  id: users.id,
  name: users.name,
  email: users.email,
  phone: users.phone,
  jobTitle: users.jobTitle,
  status: users.status,
  roleId: users.roleId,
  roleName: roles.name,
  roleSlug: roles.slug,
  lastLoginAt: users.lastLoginAt,
  lockedUntil: users.lockedUntil,
  classId: users.assignedClassId,
  houseId: users.assignedHouseId,
  mustChangePassword: users.mustChangePassword,
};

export async function listStaff(schoolId: number, filter: { q?: string; status?: string }): Promise<StaffRow[]> {
  const c: SQL[] = [eq(users.schoolId, schoolId), isNull(users.deletedAt)];
  if (filter.status === 'active' || filter.status === 'suspended') c.push(eq(users.status, filter.status));
  if (filter.q) {
    const like = `%${filter.q.replace(/[\\%_]/g, '\\$&')}%`;
    c.push(or(ilike(users.name, like), ilike(users.email, like), ilike(users.jobTitle, like))!);
  }
  return db.select(columns).from(users).leftJoin(roles, eq(roles.id, users.roleId)).where(and(...c)).orderBy(asc(users.name));
}

export async function getStaff(schoolId: number, id: number): Promise<StaffRow | null> {
  const [row] = await db.select(columns).from(users).leftJoin(roles, eq(roles.id, users.roleId)).where(and(eq(users.id, id), eq(users.schoolId, schoolId), isNull(users.deletedAt))).limit(1);
  return row ?? null;
}

export async function activeSuperAdmins(schoolId: number): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(users)
    .innerJoin(roles, eq(roles.id, users.roleId))
    .where(and(eq(users.schoolId, schoolId), eq(roles.slug, SUPER_ADMIN_SLUG), eq(users.status, 'active'), isNull(users.deletedAt)));
  return row?.n ?? 0;
}

export interface RoleOption { id: number; name: string; slug: string; description: string | null }

export async function listRoles(schoolId: number): Promise<RoleOption[]> {
  return db.select({ id: roles.id, name: roles.name, slug: roles.slug, description: roles.description }).from(roles).where(eq(roles.schoolId, schoolId)).orderBy(asc(roles.id));
}

export async function getRole(schoolId: number, id: number): Promise<RoleOption | null> {
  const [row] = await db.select({ id: roles.id, name: roles.name, slug: roles.slug, description: roles.description }).from(roles).where(and(eq(roles.id, id), eq(roles.schoolId, schoolId))).limit(1);
  return row ?? null;
}

/** Each role with how many people hold it and how many permissions it has. */
export async function rolesOverview(schoolId: number): Promise<(RoleOption & { members: number; permissionCount: number })[]> {
  const [list, members, perms] = await Promise.all([
    listRoles(schoolId),
    db.select({ roleId: users.roleId, n: count() }).from(users).where(and(eq(users.schoolId, schoolId), isNull(users.deletedAt))).groupBy(users.roleId),
    db.select({ roleId: permissionRole.roleId, n: count() }).from(permissionRole).groupBy(permissionRole.roleId),
  ]);
  const m = new Map(members.map((r) => [r.roleId, r.n]));
  const p = new Map(perms.map((r) => [r.roleId, r.n]));
  return list.map((r) => ({ ...r, members: m.get(r.id) ?? 0, permissionCount: p.get(r.id) ?? 0 }));
}

export async function permissionKeysOf(roleId: number): Promise<string[]> {
  const rows = await db.select({ key: permissions.key }).from(permissionRole).innerJoin(permissions, eq(permissions.id, permissionRole.permissionId)).where(eq(permissionRole.roleId, roleId));
  return rows.map((r) => r.key);
}

export async function staffFormOptions(schoolId: number): Promise<{ classes: { id: number; name: string }[]; houses: { id: number; name: string }[] }> {
  const [classes, hs] = await Promise.all([
    db.select({ id: schoolClasses.id, name: schoolClasses.name }).from(schoolClasses).where(and(eq(schoolClasses.schoolId, schoolId), eq(schoolClasses.isActive, true))).orderBy(asc(schoolClasses.level), asc(schoolClasses.name)),
    db.select({ id: houses.id, name: houses.name }).from(houses).where(and(eq(houses.schoolId, schoolId), eq(houses.isActive, true))).orderBy(asc(houses.name)),
  ]);
  return { classes, houses: hs };
}

