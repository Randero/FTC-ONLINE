import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { buttonClass } from '@/components/ui/button';
import { can, requirePermission } from '@/lib/auth/session';
import { isStaffLocked, SUPER_ADMIN_SLUG } from '@/lib/domain/staff/rules';
import { env } from '@/lib/env';
import { resetStaffPassword, setStaffStatus, unlockStaff, updateStaff } from '@/lib/staff/actions';
import { getStaff, listRoles, staffFormOptions } from '@/lib/staff/queries';
import { getTerms } from '@/lib/terminology';
import { formatDateTime } from '@/lib/time';
import { StaffForm } from '../staff-form';
import { StatusActions } from '../status-actions';

export const metadata: Metadata = { title: 'Staff account' };

export default async function StaffPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePermission('users.manage');
  const id = Number.parseInt((await params).id, 10);
  if (!Number.isInteger(id) || id < 1) notFound();
  const schoolId = session.user.schoolId;
  const person = await getStaff(schoolId, id);
  if (!person) notFound();
  const [terms, roles, options] = await Promise.all([getTerms(schoolId), listRoles(schoolId), staffFormOptions(schoolId)]);
  const tz = env().CLINIC_TIMEZONE;
  const isSuper = person.roleSlug === SUPER_ADMIN_SLUG;
  const mayManage = session.isSuperAdmin || !isSuper;
  const assignable = roles.filter((r) => session.isSuperAdmin || r.slug !== SUPER_ADMIN_SLUG);
  const locked = isStaffLocked(person.lockedUntil, new Date());

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link href="/admin/staff" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Staff accounts</Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">{person.name}</h1>
          <p className="mt-1 text-sm text-muted">
            {person.roleName ?? 'No role'} · {person.status === 'active' ? 'Active' : 'Suspended'}{locked ? ' · Locked after wrong passwords' : ''} · {person.lastLoginAt ? `last signed in ${formatDateTime(person.lastLoginAt, tz)}` : 'has not signed in yet'}
            {person.mustChangePassword ? ' · has not yet chosen their own password' : ''}
          </p>
        </div>
        {can(session, 'audit.view') ? <Link href={`/admin/audit/user/${person.id}`} className={buttonClass('secondary')}>See everything they did</Link> : null}
      </div>

      {mayManage ? (
        <>
          <div className="rounded-card bg-surface p-6 shadow-card">
            <StaffForm
              mode="edit"
              action={updateStaff.bind(null, id)}
              defaults={{ name: person.name, email: person.email, phone: person.phone, jobTitle: person.jobTitle, roleId: person.roleId, classId: person.classId, houseId: person.houseId }}
              roles={assignable}
              classes={terms.features.groups ? options.classes : null}
              houses={terms.features.houses ? options.houses : null}
              classLabel={terms.t('{Group}')}
              houseLabel={terms.t('{House}')}
            />
          </div>
          <section aria-labelledby="account-title" className="space-y-3 rounded-card bg-surface p-6 shadow-card">
            <h2 id="account-title" className="font-display text-lg font-semibold">Account</h2>
            <StatusActions
              active={person.status === 'active'}
              locked={locked}
              name={person.name}
              setActive={setStaffStatus.bind(null, id, 'active')}
              setSuspended={setStaffStatus.bind(null, id, 'suspended')}
              reset={resetStaffPassword.bind(null, id)}
              unlock={unlockStaff.bind(null, id)}
            />
          </section>
        </>
      ) : (
        <p className="rounded-card bg-surface p-6 text-sm text-muted shadow-card">Only a super admin can change this account.</p>
      )}
    </div>
  );
}
