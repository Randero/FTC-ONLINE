import type { Metadata } from 'next';
import Link from 'next/link';
import { AuditFilterBar, AuditTable, Pager } from '@/components/audit-table';
import { buttonClass } from '@/components/ui/button';
import { listAudit, staffActivity } from '@/lib/audit/queries';
import { requirePermission } from '@/lib/auth/session';
import { auditQuery, parseAuditFilters } from '@/lib/domain/audit/rules';
import { env } from '@/lib/env';
import { formatDateTime } from '@/lib/time';

export const metadata: Metadata = { title: 'Audit log' };

export default async function AuditPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const session = await requirePermission('audit.view');
  const filters = parseAuditFilters(await searchParams);
  const tz = env().CLINIC_TIMEZONE;
  const [{ rows, total, pageCount }, people] = await Promise.all([listAudit({ schoolId: session.user.schoolId }, filters, tz), staffActivity(session.user.schoolId, filters, tz)]);
  const range = filters.from || filters.to ? `${filters.from ?? 'the start'} to ${filters.to ?? 'today'}` : 'all time';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Audit log</h1>
        <p className="mt-1 text-sm text-muted">Every sign-in and every change, with who did it, when and from where. Records can be added to but never edited or removed. Shown: {range}.</p>
      </div>

      <section aria-labelledby="people-title" className="space-y-3">
        <h2 id="people-title" className="font-display text-lg font-semibold">By staff member</h2>
        <div className="overflow-x-auto rounded-card bg-surface shadow-card">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <caption className="sr-only">Activity by staff member</caption>
            <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">Staff member</th>
                <th scope="col" className="px-4 py-3 font-semibold">Role</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">Actions</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">Sign-ins</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">Changes</th>
                <th scope="col" className="px-4 py-3 font-semibold">Last active</th>
                <th scope="col" className="px-4 py-3"><span className="sr-only">See all</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {people.map((p) => (
                <tr key={p.userId} className="transition hover:bg-surface-2">
                  <td className="px-4 py-3 font-medium">
                    {p.name}
                    {p.status !== 'active' ? <span className="ml-2 rounded-full bg-surface-2 px-2 py-0.5 text-xs font-medium text-muted">{p.status}</span> : null}
                  </td>
                  <td className="px-4 py-3 text-muted">{p.role ?? '–'}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{p.actions}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{p.logins}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{p.changes}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-muted">{p.lastAt ? formatDateTime(p.lastAt, tz) : 'Nothing yet'}</td>
                  <td className="px-4 py-3 text-right">
                    <Link href={`/admin/audit/user/${p.userId}${auditQuery({ from: filters.from, to: filters.to })}`} className={buttonClass('secondary', 'h-8 px-3 text-xs')}>See everything {p.name.split(' ')[0]} did</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="all-title" className="space-y-3">
        <h2 id="all-title" className="font-display text-lg font-semibold">Everything, newest first <span className="text-sm font-normal text-muted">({total} {total === 1 ? 'entry' : 'entries'})</span></h2>
        <AuditFilterBar action="/admin/audit" filters={filters} hiddenUser />
        <AuditTable rows={rows} timeZone={tz} showUser detailHref={(id) => `/admin/audit/${id}`} />
        <Pager page={filters.page} pageCount={pageCount} href={(p) => `/admin/audit${auditQuery(filters, { page: p > 1 ? p : null })}`} />
      </section>
    </div>
  );
}
