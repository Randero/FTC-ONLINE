import type { Metadata } from 'next';
import Link from 'next/link';
import { ExpiryBadge } from '@/components/pharmacy-ui';
import { buttonClass } from '@/components/ui/button';
import { inputClass } from '@/components/ui/field';
import { can } from '@/lib/auth/session';
import { expiryState, formatQty } from '@/lib/domain/pharmacy/stock';
import { adjustStock, toggleQuarantine, writeOffExpiredStock } from '@/lib/pharmacy/actions';
import { requirePharmacy } from '@/lib/pharmacy/access';
import { listBatches } from '@/lib/pharmacy/queries';
import { todayIso } from '@/lib/time';
import { BatchActions, RunButton } from '../_components/batch-actions';

export const metadata: Metadata = { title: 'Batches and expiry' };

const BANDS = [['', 'All with stock'], ['expired', 'Expired'], ['d30', 'Within 30 days'], ['d60', 'Within 60 days'], ['d90', 'Within 90 days'], ['quarantined', 'Quarantined']] as const;

export default async function BatchesPage({ searchParams }: { searchParams: Promise<{ q?: string; band?: string; page?: string }> }) {
  const session = await requirePharmacy('pharmacy.view');
  const q = await searchParams;
  const band = BANDS.some(([k]) => k === q.band) ? q.band! : '';
  const search = (q.q ?? '').trim().slice(0, 80);
  const page = Math.max(1, Number.parseInt(q.page ?? '1', 10) || 1);
  const today = todayIso();
  const { rows, total, pageCount, expiredCount } = await listBatches(session.user.schoolId, { q: search, band, page }, today);
  const canAdjust = can(session, 'pharmacy.adjust');
  const link = (over: Record<string, string>) => {
    const p = new URLSearchParams({ ...(search ? { q: search } : {}), ...(band ? { band } : {}), ...over });
    for (const [k, v] of [...p]) if (!v) p.delete(k);
    const s = p.toString();
    return `/pharmacy/batches${s ? `?${s}` : ''}`;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Batches and expiry</h1>
          <p className="mt-1 text-sm text-muted">Every batch that still has stock, earliest expiry first. Expired or quarantined batches are never dispensed. {total} shown.</p>
        </div>
        {canAdjust && expiredCount > 0 ? <RunButton label={`Write off ${expiredCount} expired`} busy="Writing off…" variant="danger" confirm="Write off every expired batch? Their remaining stock is removed and recorded as expired." run={writeOffExpiredStock} /> : null}
      </div>

      <nav aria-label="Expiry filter" className="flex flex-wrap gap-2 text-sm">
        {BANDS.map(([key, label]) => (
          <Link key={key} href={link({ band: key, page: '' })} aria-current={band === key ? 'page' : undefined} className={`rounded-full px-3.5 py-1.5 font-medium transition ${band === key ? 'bg-brand-600 text-white shadow-brand' : 'bg-surface text-muted shadow-card hover:text-ink'}`}>{label}</Link>
        ))}
      </nav>
      <form method="get" className="flex flex-wrap items-end gap-3 rounded-card bg-surface p-4 shadow-card">
        {band ? <input type="hidden" name="band" value={band} /> : null}
        <div className="min-w-56 flex-1">
          <label htmlFor="q" className="mb-1 block text-xs font-medium text-muted">Search</label>
          <input id="q" name="q" defaultValue={search} maxLength={80} placeholder="Item or batch number" className={inputClass} />
        </div>
        <button type="submit" className={buttonClass('primary', 'h-11')}>Show</button>
        <Link href="/pharmacy/batches" className={buttonClass('secondary', 'h-11')}>Clear</Link>
      </form>

      <div className="overflow-x-auto rounded-card bg-surface shadow-card">
        <table className="w-full min-w-[46rem] text-left text-sm">
          <caption className="sr-only">Batches</caption>
          <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Item</th>
              <th scope="col" className="px-4 py-3 font-semibold">Batch</th>
              <th scope="col" className="px-4 py-3 font-semibold">Expires</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Left</th>
              <th scope="col" className="px-4 py-3 font-semibold">Supplier</th>
              <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((b) => (
              <tr key={b.id} className="align-top transition hover:bg-surface-2">
                <td className="px-4 py-3"><Link href={`/pharmacy/stock/${b.itemId}`} className="font-medium hover:text-brand-text">{b.itemName}</Link></td>
                <td className="px-4 py-3">{b.batchNo}{b.quarantined ? <span className="ml-2 rounded-full bg-warning-soft px-2 py-0.5 text-xs font-semibold text-warning">Quarantined</span> : null}</td>
                <td className="whitespace-nowrap px-4 py-3 text-muted">{b.expiresOn ?? '–'}<ExpiryBadge state={expiryState(b.expiresOn, today)} /></td>
                <td className="px-4 py-3 text-right tabular-nums">{formatQty(b.remaining)} <span className="text-xs text-muted">{b.unit}</span></td>
                <td className="px-4 py-3 text-muted">{b.supplier ?? '–'}</td>
                <td className="px-4 py-3"><BatchActions batchNo={b.batchNo} quarantined={b.quarantined} canAdjust={canAdjust} adjust={adjustStock.bind(null, b.id)} quarantine={toggleQuarantine.bind(null, b.id)} /></td>
              </tr>
            ))}
            {rows.length === 0 ? <tr><td colSpan={6} className="px-4 py-12 text-center text-muted">No batches here.</td></tr> : null}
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
