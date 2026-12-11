import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Icon } from '@/components/icon';
import { buttonClass } from '@/components/ui/button';
import { inputClass } from '@/components/ui/field';
import { requirePermission } from '@/lib/auth/session';
import { EMERGENCY_TYPES, parseEmergencyFilters } from '@/lib/domain/emergency/rules';
import { listEmergencies } from '@/lib/emergency/queries';
import { env } from '@/lib/env';
import { getTerms } from '@/lib/terminology';
import { formatDateTime } from '@/lib/time';

export const metadata: Metadata = { title: 'Emergency records' };

export default async function EmergencyRecordsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const session = await requirePermission('emergencies.manage');
  const terms = await getTerms(session.user.schoolId);
  if (!terms.features.emergency) notFound();
  const f = parseEmergencyFilters(await searchParams);
  const { rows, total, pageCount } = await listEmergencies(session.user.schoolId, f, terms);
  const tz = env().CLINIC_TIMEZONE;
  const link = (page: number) => `/emergency/records?${new URLSearchParams({ ...(f.type ? { type: f.type } : {}), ...(page > 1 ? { page: String(page) } : {}) })}`;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Emergency records</h1>
          <p className="mt-1 text-sm text-muted">What happened, what was done and how it ended. {total} in all.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/emergency/protocols" className={buttonClass('secondary')}><Icon name="siren" className="h-4 w-4" /> Protocols</Link>
          <Link href="/emergency/records/new" className={buttonClass('danger')}><Icon name="siren" className="h-4 w-4" /> Record an emergency</Link>
        </div>
      </div>
      <form method="get" className="flex flex-wrap items-end gap-3 rounded-card bg-surface p-4 shadow-card">
        <div><label htmlFor="type" className="mb-1 block text-xs font-medium text-muted">Type</label><select id="type" name="type" defaultValue={f.type} className={`${inputClass} w-56`}><option value="">All</option>{Object.entries(EMERGENCY_TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
        <button type="submit" className={buttonClass('primary', 'h-11')}>Show</button>
        <Link href="/emergency/records" className={buttonClass('secondary', 'h-11')}>Clear</Link>
      </form>
      <div className="overflow-x-auto rounded-card bg-surface shadow-card">
        <table className="w-full min-w-[48rem] text-left text-sm">
          <caption className="sr-only">Emergency records, newest first</caption>
          <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
            <tr>{['Record', 'Type', 'What happened', 'Who', 'Outcome'].map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.id} className="transition hover:bg-surface-2">
                <td className="px-4 py-3"><Link href={`/emergency/records/${r.id}`} className="font-medium hover:text-brand-text">{r.emergencyNo}</Link><span className="block text-xs text-muted">{formatDateTime(r.occurredAt, tz)}</span></td>
                <td className="px-4 py-3">{EMERGENCY_TYPES[r.eventType as keyof typeof EMERGENCY_TYPES] ?? r.eventType}</td>
                <td className="max-w-[18rem] truncate px-4 py-3" title={r.event}>{r.event}</td>
                <td className="px-4 py-3">{r.name ?? <span className="text-muted">Not identified</span>}{r.group ? <span className="block text-xs text-muted">{r.group}</span> : null}</td>
                <td className="max-w-[14rem] truncate px-4 py-3 text-muted" title={r.outcome ?? ''}>{r.outcome ?? '–'}</td>
              </tr>
            ))}
            {rows.length === 0 ? <tr><td colSpan={5} className="px-4 py-12 text-center text-muted">No emergencies recorded.</td></tr> : null}
          </tbody>
        </table>
      </div>
      {pageCount > 1 ? (
        <div className="flex items-center justify-end gap-2 text-sm text-muted">
          {f.page > 1 ? <Link href={link(f.page - 1)} className={buttonClass('secondary', 'h-9')}>Previous</Link> : null}
          <span>Page {f.page} of {pageCount}</span>
          {f.page < pageCount ? <Link href={link(f.page + 1)} className={buttonClass('secondary', 'h-9')}>Next</Link> : null}
        </div>
      ) : null}
    </div>
  );
}
