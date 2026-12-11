import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { buttonClass } from '@/components/ui/button';
import { inputClass } from '@/components/ui/field';
import { requirePermission } from '@/lib/auth/session';
import { ADMISSION_STATUSES, hoursAdmitted, lengthLabel, parseAdmissionFilters } from '@/lib/domain/sickbay/rules';
import { env } from '@/lib/env';
import { listAdmissions } from '@/lib/sickbay/queries';
import { getTerms } from '@/lib/terminology';
import { formatDateTime } from '@/lib/time';

export const metadata: Metadata = { title: 'Admissions' };

export default async function AdmissionsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const session = await requirePermission('sickbay.manage');
  const terms = await getTerms(session.user.schoolId);
  if (!terms.features.sickBay) notFound();
  const f = parseAdmissionFilters(await searchParams);
  const { rows, total, pageCount } = await listAdmissions(session.user.schoolId, f, terms);
  const tz = env().CLINIC_TIMEZONE;
  const now = new Date();
  const link = (page: number) => {
    const p = new URLSearchParams({ ...(f.status ? { status: f.status } : {}), ...(f.from ? { from: f.from } : {}), ...(f.to ? { to: f.to } : {}), ...(f.q ? { q: f.q } : {}), ...(page > 1 ? { page: String(page) } : {}) });
    return `/sick-bay/admissions${p.size ? `?${p}` : ''}`;
  };
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Admissions</h1>
        <p className="mt-1 text-sm text-muted">Everyone who has been kept in the {terms.one('sickbay').toLowerCase()}, newest first. {total} in all.</p>
      </div>
      <form method="get" className="grid gap-3 rounded-card bg-surface p-4 shadow-card sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr_auto]">
        <div><label htmlFor="q" className="mb-1 block text-xs font-medium text-muted">Person or number</label><input id="q" name="q" defaultValue={f.q} maxLength={80} className={inputClass} /></div>
        <div><label htmlFor="status" className="mb-1 block text-xs font-medium text-muted">Status</label><select id="status" name="status" defaultValue={f.status} className={inputClass}><option value="">All</option>{Object.entries(ADMISSION_STATUSES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
        <div><label htmlFor="from" className="mb-1 block text-xs font-medium text-muted">From</label><input id="from" name="from" type="date" defaultValue={f.from} className={inputClass} /></div>
        <div><label htmlFor="to" className="mb-1 block text-xs font-medium text-muted">To</label><input id="to" name="to" type="date" defaultValue={f.to} className={inputClass} /></div>
        <div className="flex items-end gap-2"><button type="submit" className={buttonClass('primary', 'h-11')}>Show</button><Link href="/sick-bay/admissions" className={buttonClass('secondary', 'h-11')}>Clear</Link></div>
      </form>
      <div className="overflow-x-auto rounded-card bg-surface shadow-card">
        <table className="w-full min-w-[46rem] text-left text-sm">
          <caption className="sr-only">Admissions</caption>
          <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Admission</th>
              <th scope="col" className="px-4 py-3 font-semibold">Who</th>
              <th scope="col" className="px-4 py-3 font-semibold">Admitted</th>
              <th scope="col" className="px-4 py-3 font-semibold">Bed</th>
              <th scope="col" className="px-4 py-3 font-semibold">Stay</th>
              <th scope="col" className="px-4 py-3 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.id} className="transition hover:bg-surface-2">
                <td className="px-4 py-3"><Link href={`/sick-bay/admissions/${r.id}`} className="font-medium hover:text-brand-text">{r.admissionNo}</Link></td>
                <td className="px-4 py-3">{r.name}<span className="block text-xs text-muted">{r.group}</span></td>
                <td className="whitespace-nowrap px-4 py-3 text-muted">{formatDateTime(r.admittedAt, tz)}</td>
                <td className="px-4 py-3 text-muted">{r.bed ? `${r.bed} (${r.ward})` : '–'}</td>
                <td className="px-4 py-3 text-muted">{lengthLabel(hoursAdmitted(r.admittedAt, r.dischargedAt, now))}</td>
                <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${r.status === 'admitted' ? 'bg-warning-soft text-warning' : 'bg-surface-2 text-muted'}`}>{ADMISSION_STATUSES[r.status as keyof typeof ADMISSION_STATUSES] ?? r.status}</span></td>
              </tr>
            ))}
            {rows.length === 0 ? <tr><td colSpan={6} className="px-4 py-12 text-center text-muted">No admissions found.</td></tr> : null}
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
