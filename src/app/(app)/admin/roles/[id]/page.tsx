import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DEFAULT_ROLES, PERMISSION_GROUPS, PERMISSION_KEYS } from '@/lib/auth/permissions.generated';
import { requirePermission } from '@/lib/auth/session';
import { SUPER_ADMIN_SLUG } from '@/lib/domain/staff/rules';
import { resetRolePermissions, saveRolePermissions } from '@/lib/staff/actions';
import { getRole, permissionKeysOf } from '@/lib/staff/queries';
import { RoleForm } from './role-form';

export const metadata: Metadata = { title: 'Edit a role' };

export default async function RolePage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePermission('roles.manage');
  const id = Number.parseInt((await params).id, 10);
  if (!Number.isInteger(id) || id < 1) notFound();
  const role = await getRole(session.user.schoolId, id);
  if (!role) notFound();
  const everything = role.slug === SUPER_ADMIN_SLUG;
  const held = everything ? [...PERMISSION_KEYS] : await permissionKeysOf(id);
  const ownRole = !session.isSuperAdmin && session.user.roleId === id;
  const groups = Object.entries(PERMISSION_GROUPS).map(([name, items]) => ({ name, items: Object.entries(items).map(([key, label]) => ({ key, label: label as string })) }));
  // nobody can give out more than they hold; a super admin can give anything
  const canGive = session.isSuperAdmin ? [...PERMISSION_KEYS] : [...session.permissions];
  const hasBuiltIn = DEFAULT_ROLES.some((r) => r.slug === role.slug && r.permissions);

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <Link href="/admin/roles" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Roles and permissions</Link>
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">{role.name}</h1>
        <p className="mt-1 text-sm text-muted">{role.description}</p>
        {everything ? <p className="mt-2 rounded-xl bg-surface-2 px-4 py-2 text-sm">The super admin role always holds every permission and cannot be changed.</p> : null}
        {ownRole ? <p className="mt-2 rounded-xl bg-surface-2 px-4 py-2 text-sm">This is your own role. Ask a super admin to change it.</p> : null}
      </div>
      <RoleForm action={saveRolePermissions.bind(null, id)} reset={hasBuiltIn && !everything && !ownRole ? resetRolePermissions.bind(null, id) : null} groups={groups} held={held} canGive={canGive} readOnly={everything || ownRole} />
    </div>
  );
}
