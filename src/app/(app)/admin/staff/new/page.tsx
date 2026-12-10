import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { requirePermission } from '@/lib/auth/session';
import { SUPER_ADMIN_SLUG } from '@/lib/domain/staff/rules';
import { createStaff } from '@/lib/staff/actions';
import { listRoles, staffFormOptions } from '@/lib/staff/queries';
import { getTerms } from '@/lib/terminology';
import { StaffForm } from '../staff-form';

export const metadata: Metadata = { title: 'Add a staff account' };

export default async function NewStaffPage() {
  const session = await requirePermission('users.manage');
  const schoolId = session.user.schoolId;
  const [terms, roles, options] = await Promise.all([getTerms(schoolId), listRoles(schoolId), staffFormOptions(schoolId)]);
  const assignable = roles.filter((r) => session.isSuperAdmin || r.slug !== SUPER_ADMIN_SLUG);
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link href="/admin/staff" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Staff accounts</Link>
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Add a staff account</h1>
        <p className="mt-1 text-sm text-muted">They get a one-time password, shown once, and choose their own when they first sign in.</p>
      </div>
      <div className="rounded-card bg-surface p-6 shadow-card">
        <StaffForm mode="create" action={createStaff} roles={assignable} classes={terms.features.groups ? options.classes : null} houses={terms.features.houses ? options.houses : null} classLabel={terms.t('{Group}')} houseLabel={terms.t('{House}')} />
      </div>
    </div>
  );
}
