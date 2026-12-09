import type { Metadata } from 'next';
import Link from 'next/link';
import { PriorityBadge, StatusBadge } from '@/components/ui/badge';
import { buttonClass } from '@/components/ui/button';
import { inputClass } from '@/components/ui/field';
import { requirePermission } from '@/lib/auth/session';
import { outcomeLabel, outcomeOptions, PRIORITIES, VISIT_STATUSES } from '@/lib/domain/visits/rules';
import { getPatientLookups } from '@/lib/patients/queries';
import { getTerms } from '@/lib/terminology';
import { formatDateTime, todayIso } from '@/lib/time';
import { listVisits, parseVisitFilters, type VisitFilters } from '@/lib/visits/queries';

export const metadata: Metadata = { title: 'Visit register' };

function href(f: VisitFilters, change: Record<string, string | number | undefined> = {}): string {
  const base: Record<string, string | number | undefined> = { from: f.from, to: f.to, status: f.status, priority: f.priority, outcome: f.outcome, class: f.class, q: f.q, page: f.page > 1 ? f.page : undefined };
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...base, ...change })) if (v !== undefined && v !== '') params.set(k, String(v));
  return `/clinic/visits?${params.toString()}`;
}

export default async function VisitRegisterPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requirePermission('visits.view');
  const timeZone = process.env.CLINIC_TIMEZONE || 'Africa/Lagos';
  const today = todayIso();
  const f = parseVisitFilters(await searchParams, today);
  const [{ rows, total, pageCount, summary }, lookups, terms] = await Promise.all([listVisits(session.user.schoolId, f, session.restrictedAccess, timeZone), getPatientLookups(session.user.schoolId), getTerms(session.user.schoolId)]);
  const select = (name: string, label: string, options: readonly [string | number, string][], current: unknown) => (
    <select name={name} aria-label={label} defaultValue={current === undefined ? '' : String(current)} className={`${inputClass} h-10`}>
      <option value="">{label}</option>
      {options.map(([value, text]) => (
        <option key={value} value={value}>
          {text}
        </option>
      ))}
    </select>
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Visit register</h1>
        <p className="mt-1 text-sm text-muted">
          {f.from === f.to ? (f.from === today ? 'Today' : f.from) : `${f.from} to ${f.to}`} · {total} {total === 1 ? 'visit' : 'visits'}
          {Object.entries(summary).map(([s, n]) => ` · ${n} ${VISIT_STATUSES[s as keyof typeof VISIT_STATUSES]?.toLowerCase() ?? s}`)}
        </p>
      </div>

      <form method="get" className="grid gap-2 rounded-card bg-surface p-4 shadow-card sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-sm">
          <span className="mb-1 block text-xs font-medium text-muted">From</span>
          <input type="date" name="from" defaultValue={f.from} className={`${inputClass} h-10`} />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-xs font-medium text-muted">To</span>
          <input type="date" name="to" defaultValue={f.to} className={`${inputClass} h-10`} />
        </label>
        <input type="search" name="q" defaultValue={f.q} placeholder="Patient, number or complaint" aria-label="Search" className={`${inputClass} h-10 self-end sm:col-span-2`} />
        {select('status', 'Any status', Object.entries(VISIT_STATUSES), f.status)}
        {select('priority', 'Any priority', Object.entries(PRIORITIES), f.priority)}
        {select('outcome', 'Any outcome', outcomeOptions(terms).map((o) => [o.value, o.label] as [string, string]), f.outcome)}
        {terms.features.groups ? select('class', terms.t('Any {group}'), lookups.classes.map((c) => [c.id, c.name] as [number, string]), f.class) : null}
        <div className="flex gap-2 sm:col-span-2 lg:col-span-4 lg:justify-end">
          <button type="submit" className={buttonClass('primary', 'h-10')}>Show</button>
          <Link href="/clinic/visits" className={buttonClass('secondary', 'h-10')}>Today</Link>
        </div>
      </form>

      <div className="overflow-x-auto rounded-card bg-surface shadow-card">
        <table className="w-full min-w-[48rem] text-left text-sm">
          <caption className="sr-only">Visits</caption>
          <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Arrived</th>
              <th scope="col" className="px-4 py-3 font-semibold">Visit</th>
              <th scope="col" className="px-4 py-3 font-semibold">Patient</th>
              <th scope="col" className="px-4 py-3 font-semibold">Complaint</th>
              <th scope="col" className="px-4 py-3 font-semibold">Priority</th>
              <th scope="col" className="px-4 py-3 font-semibold">Status</th>
              <th scope="col" className="px-4 py-3 font-semibold">Outcome</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((v) => (
              <tr key={v.id} className="transition hover:bg-surface-2">
                <td className="whitespace-nowrap px-4 py-3 text-muted">{formatDateTime(v.arrivedAt, timeZone)}</td>
                <td className="px-4 py-3 font-mono text-xs">{v.hidden ? v.visitNo : <Link href={`/clinic/visits/${v.id}`} className="text-brand-text hover:underline">{v.visitNo}</Link>}</td>
                <td className="px-4 py-3">
                  <span className="font-medium">{v.patientName}</span>
                  <span className="block text-xs text-muted">{v.classLabel}</span>
                </td>
                <td className="px-4 py-3">{v.hidden ? <em className="text-muted">Restricted visit</em> : v.complaint}</td>
                <td className="px-4 py-3"><PriorityBadge priority={v.priority} /></td>
                <td className="px-4 py-3"><StatusBadge status={v.status} /></td>
                <td className="px-4 py-3 text-muted">{v.outcome ? outcomeLabel(terms, v.outcome) : '–'}</td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-muted">No visits in this period.</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {pageCount > 1 ? (
        <div className="flex items-center justify-end gap-2 text-sm text-muted">
          {f.page > 1 ? <Link href={href(f, { page: f.page - 1 })} className={buttonClass('secondary', 'h-9')}>Previous</Link> : null}
          <span>Page {f.page} of {pageCount}</span>
          {f.page < pageCount ? <Link href={href(f, { page: f.page + 1 })} className={buttonClass('secondary', 'h-9')}>Next</Link> : null}
        </div>
      ) : null}
    </div>
  );
}
