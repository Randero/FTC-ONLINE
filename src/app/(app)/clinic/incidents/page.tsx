import { Plus } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonClass } from '@/components/ui/button';
import { inputClass } from '@/components/ui/field';
import { requirePermission } from '@/lib/auth/session';
import { INCIDENT_SEVERITIES, INCIDENT_TYPES, parseIncidentFilters } from '@/lib/domain/incidents/rules';
import { env } from '@/lib/env';
import { listIncidents } from '@/lib/incidents/queries';
import { formatDateTime } from '@/lib/time';
import { getTerms } from '@/lib/terminology';
import { notFound } from 'next/navigation';

export const metadata: Metadata = { title: 'Injuries and incidents' };

const SEVERITY_STYLE: Record<string, string> = { severe: 'bg-danger-soft text-danger', moderate: 'bg-warning-soft text-warning', mild: 'bg-surface-2 text-muted' };

export default async function IncidentsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const session = await requirePermission('incidents.manage');
  if (!(await getTerms(session.user.schoolId)).features.incidents) notFound();
  const f = parseIncidentFilters(await searchParams);
  const { rows, total, pageCount } = await listIncidents(session.user.schoolId, f);
  const tz = env().CLINIC_TIMEZONE;
  const link = (page: number) => {
    const p = new URLSearchParams({ ...(f.type ? { type: f.type } : {}), ...(f.severity ? { severity: f.severity } : {}), ...(f.location ? { location: f.location } : {}), ...(page > 1 ? { page: String(page) } : {}) });
    return `/clinic/incidents${p.size ? `?${p}` : ''}`;
  };
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Injuries and incidents</h1>
          <p className="mt-1 text-sm text-muted">Reports of injuries, falls, fights and burns, newest first. {total} in all.</p>
        </div>
        <Link href="/clinic/incidents/new" className={buttonClass('primary')}><Plus className="h-4 w-4" aria-hidden="true" /> Report an incident</Link>
      </div>
      <form method="get" className="grid gap-3 rounded-card bg-surface p-4 shadow-card sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto]">
        <div><label htmlFor="type" className="mb-1 block text-xs font-medium text-muted">Kind</label><select id="type" name="type" defaultValue={f.type} className={inputClass}><option value="">All</option>{Object.entries(INCIDENT_TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
        <div><label htmlFor="severity" className="mb-1 block text-xs font-medium text-muted">Severity</label><select id="severity" name="severity" defaultValue={f.severity} className={inputClass}><option value="">All</option>{Object.entries(INCIDENT_SEVERITIES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
        <div><label htmlFor="location" className="mb-1 block text-xs font-medium text-muted">Where</label><input id="location" name="location" defaultValue={f.location} maxLength={80} className={inputClass} /></div>
        <div className="flex items-end gap-2"><button type="submit" className={buttonClass('primary', 'h-11')}>Show</button><Link href="/clinic/incidents" className={buttonClass('secondary', 'h-11')}>Clear</Link></div>
      </form>
      <div className="overflow-x-auto rounded-card bg-surface shadow-card">
        <table className="w-full min-w-[44rem] text-left text-sm">
          <caption className="sr-only">Incidents</caption>
          <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Report</th>
              <th scope="col" className="px-4 py-3 font-semibold">When</th>
              <th scope="col" className="px-4 py-3 font-semibold">Who</th>
              <th scope="col" className="px-4 py-3 font-semibold">Kind</th>
              <th scope="col" className="px-4 py-3 font-semibold">Where</th>
              <th scope="col" className="px-4 py-3 font-semibold">Severity</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.id} className="transition hover:bg-surface-2">
                <td className="px-4 py-3"><Link href={`/clinic/incidents/${r.id}`} className="font-medium hover:text-brand-text">{r.incidentNo}</Link></td>
                <td className="whitespace-nowrap px-4 py-3 text-muted">{formatDateTime(r.occurredAt, tz)}</td>
                <td className="px-4 py-3">{r.patientName ?? <span className="text-muted">No one named</span>}{r.clinicNo ? <span className="block text-xs text-muted">{r.clinicNo}</span> : null}</td>
                <td className="px-4 py-3">{INCIDENT_TYPES[r.type as keyof typeof INCIDENT_TYPES] ?? r.type}</td>
                <td className="px-4 py-3 text-muted">{r.location}</td>
                <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${SEVERITY_STYLE[r.severity] ?? SEVERITY_STYLE.mild}`}>{INCIDENT_SEVERITIES[r.severity as keyof typeof INCIDENT_SEVERITIES] ?? r.severity}</span></td>
              </tr>
            ))}
            {rows.length === 0 ? <tr><td colSpan={6} className="px-4 py-12 text-center text-muted">No incidents reported.</td></tr> : null}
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
