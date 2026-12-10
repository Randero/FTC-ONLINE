import Link from 'next/link';
import { buttonClass } from '@/components/ui/button';
import { inputClass } from '@/components/ui/field';
import type { AuditRow } from '@/lib/audit/queries';
import { AUDIT_EVENTS, AUDIT_EVENT_LABELS, auditEventLabel, auditSubject, auditTone, type AuditFilters, type AuditTone } from '@/lib/domain/audit/rules';
import { formatDateTime } from '@/lib/time';

const TONE_STYLE: Record<AuditTone, string> = {
  neutral: 'bg-surface-2 text-muted',
  good: 'bg-success-soft text-success',
  change: 'bg-brand-600/10 text-brand-text',
  warn: 'bg-warning-soft text-warning',
};

/** The filter bar: a plain form that sends the choices in the address, so a filtered list can be bookmarked or shared. */
export function AuditFilterBar({ action, filters, hiddenUser = false }: { action: string; filters: AuditFilters; hiddenUser?: boolean }) {
  return (
    <form action={action} method="get" className="grid gap-3 rounded-card bg-surface p-4 shadow-card sm:grid-cols-2 lg:grid-cols-[1fr_11rem_10rem_10rem_auto]">
      {hiddenUser && filters.userId ? <input type="hidden" name="user" value={filters.userId} /> : null}
      <div>
        <label htmlFor="q" className="mb-1 block text-xs font-medium text-muted">Search what was done</label>
        <input id="q" name="q" defaultValue={filters.q} maxLength={80} placeholder="Name, record or words" className={inputClass} />
      </div>
      <div>
        <label htmlFor="event" className="mb-1 block text-xs font-medium text-muted">Kind of action</label>
        <select id="event" name="event" defaultValue={filters.event ?? ''} className={inputClass}>
          <option value="">Everything</option>
          {AUDIT_EVENTS.map((e) => (
            <option key={e} value={e}>{AUDIT_EVENT_LABELS[e]}</option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="from" className="mb-1 block text-xs font-medium text-muted">From</label>
        <input id="from" name="from" type="date" defaultValue={filters.from ?? ''} className={inputClass} />
      </div>
      <div>
        <label htmlFor="to" className="mb-1 block text-xs font-medium text-muted">To</label>
        <input id="to" name="to" type="date" defaultValue={filters.to ?? ''} className={inputClass} />
      </div>
      <div className="flex items-end gap-2">
        <button type="submit" className={buttonClass('primary', 'h-11')}>Show</button>
        <Link href={action} className={buttonClass('secondary', 'h-11')}>Clear</Link>
      </div>
    </form>
  );
}

export function AuditTable({ rows, timeZone, showUser, detailHref, emptyText = 'Nothing recorded for these choices.' }: { rows: AuditRow[]; timeZone: string; showUser: boolean; detailHref?: (id: number) => string; emptyText?: string }) {
  return (
    <div className="overflow-x-auto rounded-card bg-surface shadow-card">
      <table className="w-full min-w-[46rem] text-left text-sm">
        <caption className="sr-only">Activity</caption>
        <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
          <tr>
            <th scope="col" className="px-4 py-3 font-semibold">When</th>
            {showUser ? <th scope="col" className="px-4 py-3 font-semibold">Who</th> : null}
            <th scope="col" className="px-4 py-3 font-semibold">Action</th>
            <th scope="col" className="px-4 py-3 font-semibold">Details</th>
            <th scope="col" className="px-4 py-3 font-semibold">From</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r) => (
            <tr key={r.id} className="align-top transition hover:bg-surface-2">
              <td className="whitespace-nowrap px-4 py-3 text-muted">
                {detailHref ? <Link href={detailHref(r.id)} className="hover:text-brand-text hover:underline">{formatDateTime(r.at, timeZone)}</Link> : formatDateTime(r.at, timeZone)}
              </td>
              {showUser ? (
                <td className="whitespace-nowrap px-4 py-3 font-medium">
                  {r.userId ? <Link href={`/admin/audit/user/${r.userId}`} className="hover:text-brand-text hover:underline">{r.userName ?? `User ${r.userId}`}</Link> : <span className="text-muted">{r.userName ?? 'Not signed in'}</span>}
                </td>
              ) : null}
              <td className="whitespace-nowrap px-4 py-3">
                <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONE_STYLE[auditTone(r.event)]}`}>{auditEventLabel(r.event)}</span>
              </td>
              <td className="px-4 py-3">
                <p>{r.description ?? '–'}</p>
                {r.type ? <p className="text-xs text-muted">{auditSubject(r.type)}{r.recordId ? ` #${r.recordId}` : ''}</p> : null}
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-xs text-muted">
                {r.computer ?? '–'}
                {r.ip ? <span className="block">{r.ip}</span> : null}
              </td>
            </tr>
          ))}
          {rows.length === 0 ? (
            <tr>
              <td colSpan={showUser ? 5 : 4} className="px-4 py-12 text-center text-muted">{emptyText}</td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}

export function Pager({ page, pageCount, href }: { page: number; pageCount: number; href: (page: number) => string }) {
  if (pageCount <= 1) return null;
  return (
    <div className="flex items-center justify-end gap-2 text-sm text-muted">
      {page > 1 ? <Link href={href(page - 1)} className={buttonClass('secondary', 'h-9')}>Previous</Link> : null}
      <span>Page {page} of {pageCount}</span>
      {page < pageCount ? <Link href={href(page + 1)} className={buttonClass('secondary', 'h-9')}>Next</Link> : null}
    </div>
  );
}
