import { Printer, Trash2 } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { buttonClass } from '@/components/ui/button';
import { inputClass } from '@/components/ui/field';
import { requirePermission } from '@/lib/auth/session';
import { withdrawExcuseSlip } from '@/lib/excuse-slips/actions';
import { EXCUSE_TYPES, isActiveOn } from '@/lib/domain/excuse-slips/rules';
import { listExcuseSlips } from '@/lib/excuse-slips/queries';
import { getTerms } from '@/lib/terminology';
import { todayIso } from '@/lib/time';

export const metadata: Metadata = { title: 'Excuse slips' };

export default async function ExcuseSlipsPage({ searchParams }: { searchParams: Promise<{ show?: string; q?: string; page?: string }> }) {
  const session = await requirePermission('visits.outcome');
  const terms = await getTerms(session.user.schoolId);
  if (!terms.features.excuseSlips) notFound();
  const sp = await searchParams;
  const current = sp.show !== 'all';
  const q = (sp.q ?? '').slice(0, 80);
  const page = Math.max(1, Number.parseInt(sp.page ?? '1', 10) || 1);
  const today = todayIso();
  const { rows, total, pageCount } = await listExcuseSlips(session.user.schoolId, { current, q, page, today }, terms);
  const link = (show: string, p = 1) => `/clinic/excuse-slips?show=${show}${q ? `&q=${encodeURIComponent(q)}` : ''}${p > 1 ? `&page=${p}` : ''}`;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Excuse slips</h1>
        <p className="mt-1 text-sm text-muted">Notes excusing {terms.t('{persons}')} from class, sports or prep. Teachers see the dates, never the diagnosis. {total} {total === 1 ? 'slip' : 'slips'} here.</p>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        {[['current', 'In force today'], ['all', 'All']].map(([key, label]) => (
          <Link key={key} href={link(key)} aria-current={(key === 'current') === current ? 'page' : undefined} className={`rounded-full px-3.5 py-1.5 font-medium transition ${(key === 'current') === current ? 'bg-brand-600 text-white shadow-brand' : 'bg-surface text-muted shadow-card hover:text-ink'}`}>
            {label}
          </Link>
        ))}
        <form method="get" className="ml-auto">
          <input type="hidden" name="show" value={current ? 'current' : 'all'} />
          <input type="search" name="q" defaultValue={q} placeholder={`Search ${terms.t('{person}')} or slip number`} aria-label="Search" className={`${inputClass} h-10 w-64`} />
        </form>
      </div>

      <div className="overflow-x-auto rounded-card bg-surface shadow-card">
        <table className="w-full min-w-[48rem] text-left text-sm">
          <caption className="sr-only">Excuse slips</caption>
          <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Slip</th>
              <th scope="col" className="px-4 py-3 font-semibold">{terms.t('{Person}')}</th>
              <th scope="col" className="px-4 py-3 font-semibold">Excused from</th>
              <th scope="col" className="px-4 py-3 font-semibold">Dates</th>
              <th scope="col" className="px-4 py-3 font-semibold">Issued by</th>
              <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((s) => (
              <tr key={s.id} className="transition hover:bg-surface-2">
                <td className="px-4 py-3 font-mono text-xs">{s.slipNo}</td>
                <td className="px-4 py-3">
                  <Link href={`/patients/${s.patientId}`} className="font-medium hover:text-brand-text">{s.patientName}</Link>
                  <span className="block text-xs text-muted">{s.groupLabel}</span>
                </td>
                <td className="px-4 py-3">{EXCUSE_TYPES[s.type as keyof typeof EXCUSE_TYPES] ?? s.type}</td>
                <td className="whitespace-nowrap px-4 py-3">
                  {s.fromDate}{s.toDate !== s.fromDate ? ` to ${s.toDate}` : ''}
                  {isActiveOn(s, today) ? <span className="ml-2 rounded-full bg-success-soft px-2 py-0.5 text-xs font-semibold text-success">In force</span> : null}
                </td>
                <td className="px-4 py-3 text-muted">{s.issuer ?? '–'}</td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-2">
                    <Link href={`/clinic/excuse-slips/${s.id}/print`} className={buttonClass('secondary', 'h-8 px-3 text-xs')}><Printer className="h-3.5 w-3.5" aria-hidden="true" /> Print</Link>
                    <form action={withdrawExcuseSlip.bind(null, s.id)}>
                      <button type="submit" aria-label={`Withdraw slip ${s.slipNo}`} title="Withdraw" className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-subtle transition hover:bg-danger-soft hover:text-danger"><Trash2 className="h-4 w-4" aria-hidden="true" /></button>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-12 text-center text-muted">No excuse slips here.</td></tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {pageCount > 1 ? (
        <div className="flex items-center justify-end gap-2 text-sm text-muted">
          {page > 1 ? <Link href={link(current ? 'current' : 'all', page - 1)} className={buttonClass('secondary', 'h-9')}>Previous</Link> : null}
          <span>Page {page} of {pageCount}</span>
          {page < pageCount ? <Link href={link(current ? 'current' : 'all', page + 1)} className={buttonClass('secondary', 'h-9')}>Next</Link> : null}
        </div>
      ) : null}
    </div>
  );
}
