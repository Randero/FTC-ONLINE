import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonClass } from '@/components/ui/button';
import { PERMISSION_KEYS } from '@/lib/auth/permissions.generated';
import { requirePermission } from '@/lib/auth/session';
import { SUPER_ADMIN_SLUG } from '@/lib/domain/staff/rules';
import { rolesOverview } from '@/lib/staff/queries';

export const metadata: Metadata = { title: 'Roles and permissions' };

export default async function RolesPage() {
  const session = await requirePermission('roles.manage');
  const roles = await rolesOverview(session.user.schoolId);
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Roles and permissions</h1>
        <p className="mt-1 text-sm text-muted">Each role decides which pages and actions a staff member gets. Every change is written to the audit log.</p>
      </div>
      <ul className="grid gap-4 md:grid-cols-2">
        {roles.map((r) => {
          const everything = r.slug === SUPER_ADMIN_SLUG;
          return (
            <li key={r.id} className="flex flex-col justify-between gap-4 rounded-card bg-surface p-5 shadow-card">
              <div>
                <h2 className="font-display text-lg font-semibold">{r.name}</h2>
                <p className="mt-1 text-sm text-muted">{r.description}</p>
                <p className="mt-3 text-xs text-muted">
                  {r.members} {r.members === 1 ? 'person' : 'people'} · {everything ? 'every permission' : `${r.permissionCount} of ${PERMISSION_KEYS.length} permissions`}
                </p>
              </div>
              <Link href={`/admin/roles/${r.id}`} className={buttonClass('secondary', 'self-start')}>{everything ? 'See permissions' : 'Edit permissions'}</Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
