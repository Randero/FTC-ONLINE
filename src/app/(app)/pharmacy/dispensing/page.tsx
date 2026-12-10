import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonClass } from '@/components/ui/button';
import { inputClass } from '@/components/ui/field';
import { PRESCRIPTION_STATUSES, parseRxFilter, RX_FILTERS } from '@/lib/domain/pharmacy/prescribing';
import { env } from '@/lib/env';
import { requirePharmacy } from '@/lib/pharmacy/access';
import { listPrescriptions } from '@/lib/pharmacy/rx-queries';
import { formatDateTime } from '@/lib/time';

export const metadata: Metadata = { title: 'Dispensing queue' };

export default async function DispensingPage({ searchParams }: { searchParams: Promise<{ show?: string; q?: string; page?: string }> }) {
  const session = await requirePharmacy('pharmacy.dispense', 'prescriptions.create');
  const q = await searchParams;
  const filter = parseRxFilter(q.show);
  const search = (q.q ?? '').trim().slice(0, 80);
  const page = Math.max(1, Number.parseInt(q.page ?? '1', 10) || 1);
  const { rows, total, pageCount, counts } = await listPrescriptions(session.user.schoolId, filter, search, page);
  const tz = env().CLINIC_TIMEZONE;
  const link = (over: Record<string, string>) => {
    const p = new URLSearchParams({ show: filter, ...(search ? { q: search } : {}), ...over });
    for (const [k, v] of [...p]) if (!v) p.delete(k);
    return `/pharmacy/dispensing?${p.toString()}`;
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Dispensing queue</h1>
        <p className="mt-1 text-sm text-muted">Prescriptions sent from the clinic. The oldest waiting one is first. {total} shown.</p>
      </div>
      <nav aria-label="Prescription status" className="flex flex-wrap gap-2 text-sm">
        {(Object.keys(RX_FILTERS) as (keyof typeof RX_FILTERS)[]).map((key) => (
          <Link key={key} href={link({ show: key, page: '' })} aria-current={filter === key ? 'page' : undefined} className={`rounded-full px-3.5 py-1.5 font-medium transition ${filter === key ? 'bg-brand-600 text-white shadow-brand' : 'bg-surface text-muted shadow-card hover:text-ink'}`}>
            {RX_FILTERS[key]} <span className="tabular-nums opacity-80">{counts[key]}</span>
          </Link>
        ))}
      </nav>
      <form method="get" className="flex flex-wrap items-end gap-3 rounded-card bg-surface p-4 shadow-card">
        <input type="hidden" name="show" value={filter} />
        <div className="min-w-56 flex-1">
          <label htmlFor="q" className="mb-1 block text-xs font-medium text-muted">Search</label>
          <input id="q" name="q" defaultValue={search} maxLength={80} placeholder="Patient name, clinic number or RX number" className={inputClass} />
        </div>
        <button type="submit" className={buttonClass('primary', 'h-11')}>Show</button>
        <Link href={`/pharmacy/dispensing?show=${filter}`} className={buttonClass('secondary', 'h-11')}>Clear</Link>
      </form>

      <div className="overflow-x-auto rounded-card bg-surface shadow-card">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <caption className="sr-only">Prescriptions</caption>
          <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Prescription</th>
              <th scope="col" className="px-4 py-3 font-semibold">Patient</th>
              <th scope="col" className="px-4 py-3 font-semibold">Sent</th>
              <th scope="col" className="px-4 py-3 font-semibold">By</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Drugs</th>
              <th scope="col" className="px-4 py-3 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.id} className="transition hover:bg-surface-2">
                <td className="px-4 py-3"><Link href={`/pharmacy/prescriptions/${r.id}`} className="font-medium hover:text-brand-text">{r.rxNo}</Link>{r.hasWarnings ? <span className="ml-2 rounded-full bg-warning-soft px-2 py-0.5 text-xs font-semibold text-warning">Safety warning</span> : null}</td>
                <td className="px-4 py-3">{r.patientName}<span className="block text-xs text-muted">{r.clinicNo}</span></td>
                <td className="whitespace-nowrap px-4 py-3 text-muted">{formatDateTime(r.createdAt, tz)}</td>
                <td className="px-4 py-3 text-muted">{r.prescriber ?? '–'}</td>
                <td className="px-4 py-3 text-right tabular-nums">{r.lines}</td>
                <td className="px-4 py-3">{PRESCRIPTION_STATUSES[r.status as keyof typeof PRESCRIPTION_STATUSES] ?? r.status}</td>
              </tr>
            ))}
            {rows.length === 0 ? <tr><td colSpan={6} className="px-4 py-12 text-center text-muted">{filter === 'open' ? 'Nothing is waiting to be dispensed.' : 'No prescriptions here.'}</td></tr> : null}
          </tbody>
        </table>
      </div>
      {pageCount > 1 ? (
        <div className="flex items-center justify-end gap-2 text-sm text-muted">
          {page > 1 ? <Link href={link({ page: String(page - 1) })} className={buttonClass('secondary', 'h-9')}>Previous</Link> : null}
          <span>Page {page} of {pageCount}</span>
          {page < pageCount ? <Link href={link({ page: String(page + 1) })} className={buttonClass('secondary', 'h-9')}>Next</Link> : null}
        </div>
      ) : null}
    </div>
  );
}
