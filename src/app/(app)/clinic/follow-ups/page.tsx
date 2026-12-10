import { Check, Phone } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonClass } from '@/components/ui/button';
import { requirePermission } from '@/lib/auth/session';
import { daysLate, FOLLOW_UP_FILTERS, followUpState, parseFollowUpFilter } from '@/lib/domain/follow-ups/rules';
import { getTerms } from '@/lib/terminology';
import { formatDateTime, todayIso } from '@/lib/time';
import { markFollowUpDone } from '@/lib/visits/follow-up-actions';
import { listFollowUps } from '@/lib/visits/follow-ups';

export const metadata: Metadata = { title: 'Follow-ups' };

const STATE_STYLE = { done: 'bg-success-soft text-success', overdue: 'bg-danger-soft text-danger', today: 'bg-warning-soft text-warning', upcoming: 'bg-surface-2 text-muted' } as const;

export default async function FollowUpsPage({ searchParams }: { searchParams: Promise<{ show?: string; page?: string }> }) {
  const session = await requirePermission('visits.view');
  const q = await searchParams;
  const filter = parseFollowUpFilter(q.show);
  const page = Math.max(1, Number.parseInt(q.page ?? '1', 10) || 1);
  const today = todayIso();
  const timeZone = process.env.CLINIC_TIMEZONE || 'Africa/Lagos';
  const terms = await getTerms(session.user.schoolId);
  const { rows, total, pageCount } = await listFollowUps(session.user.schoolId, filter, page, today, session.restrictedAccess, terms);
  const link = (show: string, p = 1) => `/clinic/follow-ups?show=${show}${p > 1 ? `&page=${p}` : ''}`;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Follow-ups</h1>
        <p className="mt-1 text-sm text-muted">{terms.t('{Persons}')} asked to come back for review. Overdue ones are flagged. {total} {total === 1 ? 'entry' : 'entries'} here.</p>
      </div>

      <nav aria-label="Filter" className="flex flex-wrap gap-2 text-sm">
        {Object.entries(FOLLOW_UP_FILTERS).map(([key, label]) => (
          <Link key={key} href={link(key)} aria-current={filter === key ? 'page' : undefined} className={`rounded-full px-3.5 py-1.5 font-medium transition ${filter === key ? 'bg-brand-600 text-white shadow-brand' : 'bg-surface text-muted shadow-card hover:text-ink'}`}>
            {label}
          </Link>
        ))}
      </nav>

      <div className="overflow-x-auto rounded-card bg-surface shadow-card">
        <table className="w-full min-w-[52rem] text-left text-sm">
          <caption className="sr-only">Follow-ups</caption>
          <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Due</th>
              <th scope="col" className="px-4 py-3 font-semibold">{terms.t('{Person}')}</th>
              <th scope="col" className="px-4 py-3 font-semibold">Original visit</th>
              <th scope="col" className="px-4 py-3 font-semibold">Instruction</th>
              <th scope="col" className="px-4 py-3 font-semibold">{terms.t('{Guardian}')}</th>
              <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => {
              const state = followUpState(r.dueDate, r.doneAt, today);
              return (
                <tr key={r.visitId} className="transition hover:bg-surface-2">
                  <td className="whitespace-nowrap px-4 py-3">
                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATE_STYLE[state]}`}>{state === 'done' ? 'Done' : state === 'today' ? 'Today' : r.dueDate}</span>
                    {state === 'overdue' ? <span className="ml-2 text-xs font-semibold text-danger">{daysLate(r.dueDate, today)}d late</span> : null}
                    {state === 'done' && r.doneAt ? <span className="mt-1 block text-xs text-muted">{formatDateTime(r.doneAt, timeZone)}</span> : null}
                  </td>
                  <td className="px-4 py-3">
                    <Link href={`/patients/${r.patientId}`} className="font-medium hover:text-brand-text">{r.patientName}</Link>
                    <span className="block text-xs text-muted">{r.groupLabel}</span>
                  </td>
                  <td className="px-4 py-3 text-muted">{r.arrivedAt.slice(0, 10)} · {r.hidden ? <em>Restricted</em> : r.complaint}</td>
                  <td className="max-w-[16rem] truncate px-4 py-3 text-muted" title={r.notes ?? undefined}>{r.notes ?? '–'}</td>
                  <td className="px-4 py-3">
                    {r.contactPhone ? (
                      <a href={`tel:${r.contactPhone.replace(/[^\d+]/g, '')}`} className="inline-flex items-center gap-1.5 text-brand-text hover:underline">
                        <Phone className="h-3.5 w-3.5" aria-hidden="true" /> {r.contactName} · {r.contactPhone}
                      </a>
                    ) : (
                      <span className="text-subtle">–</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      {!r.hidden ? <Link href={`/clinic/visits/${r.visitId}`} className={buttonClass('secondary', 'h-8 px-3 text-xs')}>Visit</Link> : null}
                      {!r.doneAt ? (
                        <form action={markFollowUpDone.bind(null, r.visitId)}>
                          <button type="submit" className={buttonClass('primary', 'h-8 px-3 text-xs')}><Check className="h-3.5 w-3.5" aria-hidden="true" /> Done</button>
                        </form>
                      ) : null}
                    </div>
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-muted">No follow-ups here.</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {pageCount > 1 ? (
        <div className="flex items-center justify-end gap-2 text-sm text-muted">
          {page > 1 ? <Link href={link(filter, page - 1)} className={buttonClass('secondary', 'h-9')}>Previous</Link> : null}
          <span>Page {page} of {pageCount}</span>
          {page < pageCount ? <Link href={link(filter, page + 1)} className={buttonClass('secondary', 'h-9')}>Next</Link> : null}
        </div>
      ) : null}
    </div>
  );
}
