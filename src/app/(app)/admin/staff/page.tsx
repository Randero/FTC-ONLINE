import { Plus } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonClass } from '@/components/ui/button';
import { inputClass } from '@/components/ui/field';
import { requirePermission } from '@/lib/auth/session';
import { isStaffLocked } from '@/lib/domain/staff/rules';
import { env } from '@/lib/env';
import { listStaff } from '@/lib/staff/queries';
import { formatDateTime } from '@/lib/time';

export const metadata: Metadata = { title: 'Staff accounts' };

export default async function StaffListPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const session = await requirePermission('users.manage');
  const { q = '', status = '' } = await searchParams;
  const people = await listStaff(session.user.schoolId, { q: q.trim().slice(0, 80), status });
  const tz = env().CLINIC_TIMEZONE;
  const now = new Date();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Staff accounts</h1>
          <p className="mt-1 text-sm text-muted">Who can sign in, and as what. Accounts are suspended, never deleted, so the audit trail keeps its names.</p>
        </div>
        <Link href="/admin/staff/new" className={buttonClass('primary')}><Plus className="h-4 w-4" aria-hidden="true" /> Add a staff account</Link>
      </div>

      <form method="get" className="flex flex-wrap items-end gap-3 rounded-card bg-surface p-4 shadow-card">
        <div className="min-w-56 flex-1">
          <label htmlFor="q" className="mb-1 block text-xs font-medium text-muted">Search</label>
          <input id="q" name="q" defaultValue={q} maxLength={80} placeholder="Name, email or job title" className={inputClass} />
        </div>
        <div>
          <label htmlFor="status" className="mb-1 block text-xs font-medium text-muted">Status</label>
          <select id="status" name="status" defaultValue={status} className={inputClass}>
            <option value="">All</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>
        </div>
        <button type="submit" className={buttonClass('primary', 'h-11')}>Show</button>
        <Link href="/admin/staff" className={buttonClass('secondary', 'h-11')}>Clear</Link>
      </form>

      <div className="overflow-x-auto rounded-card bg-surface shadow-card">
        <table className="w-full min-w-[44rem] text-left text-sm">
          <caption className="sr-only">Staff accounts</caption>
          <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Name</th>
              <th scope="col" className="px-4 py-3 font-semibold">Role</th>
              <th scope="col" className="px-4 py-3 font-semibold">Status</th>
              <th scope="col" className="px-4 py-3 font-semibold">Last signed in</th>
              <th scope="col" className="px-4 py-3"><span className="sr-only">Open</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {people.map((p) => (
              <tr key={p.id} className="transition hover:bg-surface-2">
                <td className="px-4 py-3">
                  <Link href={`/admin/staff/${p.id}`} className="font-medium hover:text-brand-text">{p.name}</Link>
                  <span className="block text-xs text-muted">{p.email}{p.jobTitle ? ` · ${p.jobTitle}` : ''}</span>
                </td>
                <td className="px-4 py-3 text-muted">{p.roleName ?? '–'}</td>
                <td className="px-4 py-3">
                  <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${p.status === 'active' ? 'bg-success-soft text-success' : 'bg-surface-2 text-muted'}`}>{p.status === 'active' ? 'Active' : 'Suspended'}</span>
                  {isStaffLocked(p.lockedUntil, now) ? <span className="ml-2 text-xs font-semibold text-warning">Locked</span> : null}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-muted">{p.lastLoginAt ? formatDateTime(p.lastLoginAt, tz) : 'Not yet'}</td>
                <td className="px-4 py-3 text-right"><Link href={`/admin/staff/${p.id}`} className={buttonClass('secondary', 'h-8 px-3 text-xs')}>Open</Link></td>
              </tr>
            ))}
            {people.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-muted">No staff match.</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
