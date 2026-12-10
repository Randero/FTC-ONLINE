import { TriangleAlert, Zap } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonClass } from '@/components/ui/button';
import { inputClass } from '@/components/ui/field';
import { can } from '@/lib/auth/session';
import { requireLaboratory } from '@/lib/laboratory/access';
import { getBranding } from '@/lib/branding';
import { LAB_FILTERS, LAB_STATUSES, parseLabFilter } from '@/lib/domain/laboratory/rules';
import { labCounts, listLabRequests } from '@/lib/laboratory/queries';
import { formatDateTime } from '@/lib/time';

export const metadata: Metadata = { title: 'Laboratory' };

const STATUS_STYLE: Record<string, string> = { requested: 'bg-warning-soft text-warning', collected: 'bg-info-soft text-info', completed: 'bg-success-soft text-success', cancelled: 'bg-surface-2 text-muted' };
const DONE: Record<string, string> = { cancelled: 'Request cancelled.' };

export default async function LaboratoryPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; page?: string; done?: string }> }) {
  const session = await requireLaboratory('lab.view');
  const sp = await searchParams;
  const brand = await getBranding();
  const filter = parseLabFilter(sp.status);
  const q = (sp.q ?? '').slice(0, 80);
  const page = Math.max(1, Number.parseInt(sp.page ?? '1', 10) || 1);
  const timeZone = process.env.CLINIC_TIMEZONE || 'Africa/Lagos';
  const [{ rows, total, pageCount }, counts] = await Promise.all([listLabRequests(session.user.schoolId, { filter, q, page }, brand.terms), labCounts(session.user.schoolId)]);
  const link = (status: string, p = 1) => `/laboratory?status=${status}${q ? `&q=${encodeURIComponent(q)}` : ''}${p > 1 ? `&page=${p}` : ''}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Laboratory</h1>
          <p className="mt-1 text-sm text-muted">Tests waiting for a sample or a result, and the finished ones.</p>
        </div>
        {can(session, 'lab.request') ? <Link href="/laboratory/new" className={buttonClass('primary')}>New request</Link> : null}
      </div>

      {sp.done && DONE[sp.done] ? <p role="status" className="rounded-xl bg-success-soft px-4 py-3 text-sm text-success">{DONE[sp.done]}</p> : null}

      <div className="flex flex-wrap items-center gap-2 text-sm">
        {Object.entries(LAB_FILTERS).map(([key, label]) => (
          <Link key={key} href={link(key)} aria-current={filter === key ? 'page' : undefined} className={`rounded-full px-3.5 py-1.5 font-medium transition ${filter === key ? 'bg-brand-600 text-white shadow-brand' : 'bg-surface text-muted shadow-card hover:text-ink'}`}>
            {label} <span className="opacity-70">{counts[key as keyof typeof counts]}</span>
          </Link>
        ))}
        <form method="get" className="ml-auto">
          <input type="hidden" name="status" value={filter} />
          <input type="search" name="q" defaultValue={q} placeholder="Request number or name" aria-label="Search" className={`${inputClass} h-10 w-64`} />
        </form>
      </div>

      <div className="overflow-x-auto rounded-card bg-surface shadow-card">
        <table className="w-full min-w-[52rem] text-left text-sm">
          <caption className="sr-only">Laboratory requests, {total} found</caption>
          <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Request</th>
              <th scope="col" className="px-4 py-3 font-semibold">{brand.terms.t('{Person}')}</th>
              <th scope="col" className="px-4 py-3 font-semibold">Tests</th>
              <th scope="col" className="px-4 py-3 font-semibold">Requested</th>
              <th scope="col" className="px-4 py-3 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.id} className="transition hover:bg-surface-2">
                <td className="whitespace-nowrap px-4 py-3">
                  <Link href={`/laboratory/${r.id}`} className="font-mono text-xs text-brand-text hover:underline">{r.requestNo}</Link>
                  {r.priority === 'urgent' ? <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-danger-soft px-2 py-0.5 text-[11px] font-bold uppercase text-danger"><Zap className="h-3 w-3" aria-hidden="true" /> Urgent</span> : null}
                </td>
                <td className="px-4 py-3"><span className="font-medium">{r.patientName}</span><span className="block text-xs text-muted">{r.groupLabel}</span></td>
                <td className="max-w-[18rem] px-4 py-3 text-muted">
                  <span className="block truncate" title={r.tests.join(', ')}>{r.tests.join(', ')}</span>
                  <span className="text-xs">{r.resulted} of {r.tests.length} resulted</span>
                  {r.abnormal ? <span className="ml-2 inline-flex items-center gap-1 text-xs font-semibold text-danger"><TriangleAlert className="h-3 w-3" aria-hidden="true" /> Abnormal</span> : null}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-muted">{formatDateTime(r.requestedAt, timeZone)}<span className="block text-xs">{r.requester ?? ''}</span></td>
                <td className="px-4 py-3"><span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[r.status] ?? ''}`}>{LAB_STATUSES[r.status as keyof typeof LAB_STATUSES] ?? r.status}</span></td>
              </tr>
            ))}
            {rows.length === 0 ? <tr><td colSpan={5} className="px-4 py-12 text-center text-muted">No requests here.</td></tr> : null}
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
