import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonClass } from '@/components/ui/button';
import { inputClass } from '@/components/ui/field';
import { formatQty, MOVEMENT_TYPES } from '@/lib/domain/pharmacy/stock';
import { env } from '@/lib/env';
import { requirePharmacy } from '@/lib/pharmacy/access';
import { activeItems, displayName, listMovements } from '@/lib/pharmacy/queries';
import { formatDateTime } from '@/lib/time';

export const metadata: Metadata = { title: 'Stock movements' };

const isDate = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');

export default async function MovementsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const session = await requirePharmacy('pharmacy.view');
  const q = await searchParams;
  const item = Number.parseInt(q.item ?? '', 10);
  const f = { type: q.type && q.type in MOVEMENT_TYPES ? q.type : '', item: Number.isInteger(item) && item > 0 ? item : null, from: isDate(q.from), to: isDate(q.to), page: Math.max(1, Number.parseInt(q.page ?? '1', 10) || 1) };
  const tz = env().CLINIC_TIMEZONE;
  const [{ rows, total, pageCount }, catalogue] = await Promise.all([listMovements(session.user.schoolId, f, tz), activeItems(session.user.schoolId)]);
  const link = (page: number) => {
    const p = new URLSearchParams({ ...(f.type ? { type: f.type } : {}), ...(f.item ? { item: String(f.item) } : {}), ...(f.from ? { from: f.from } : {}), ...(f.to ? { to: f.to } : {}), ...(page > 1 ? { page: String(page) } : {}) });
    const s = p.toString();
    return `/pharmacy/movements${s ? `?${s}` : ''}`;
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Stock movements</h1>
        <p className="mt-1 text-sm text-muted">The ledger: every receipt, dispensing and adjustment, with the balance after it. {total} {total === 1 ? 'line' : 'lines'}.</p>
      </div>
      <form method="get" className="grid gap-3 rounded-card bg-surface p-4 shadow-card sm:grid-cols-2 lg:grid-cols-[1fr_11rem_10rem_10rem_auto]">
        <div>
          <label htmlFor="item" className="mb-1 block text-xs font-medium text-muted">Item</label>
          <select id="item" name="item" defaultValue={f.item ?? ''} className={inputClass}>
            <option value="">All items</option>
            {catalogue.map((i) => <option key={i.id} value={i.id}>{displayName(i)}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="type" className="mb-1 block text-xs font-medium text-muted">Kind</label>
          <select id="type" name="type" defaultValue={f.type} className={inputClass}>
            <option value="">Everything</option>
            {Object.entries(MOVEMENT_TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div><label htmlFor="from" className="mb-1 block text-xs font-medium text-muted">From</label><input id="from" name="from" type="date" defaultValue={f.from} className={inputClass} /></div>
        <div><label htmlFor="to" className="mb-1 block text-xs font-medium text-muted">To</label><input id="to" name="to" type="date" defaultValue={f.to} className={inputClass} /></div>
        <div className="flex items-end gap-2">
          <button type="submit" className={buttonClass('primary', 'h-11')}>Show</button>
          <Link href="/pharmacy/movements" className={buttonClass('secondary', 'h-11')}>Clear</Link>
        </div>
      </form>
      <div className="overflow-x-auto rounded-card bg-surface shadow-card">
        <table className="w-full min-w-[46rem] text-left text-sm">
          <caption className="sr-only">Stock movements</caption>
          <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">When</th>
              <th scope="col" className="px-4 py-3 font-semibold">Item</th>
              <th scope="col" className="px-4 py-3 font-semibold">Kind</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Change</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Balance</th>
              <th scope="col" className="px-4 py-3 font-semibold">Note</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((m) => (
              <tr key={m.id} className="align-top transition hover:bg-surface-2">
                <td className="whitespace-nowrap px-4 py-3 text-muted">{formatDateTime(m.at, tz)}<span className="block text-xs">{m.by ?? 'System'}</span></td>
                <td className="px-4 py-3"><Link href={`/pharmacy/stock/${m.itemId}`} className="font-medium hover:text-brand-text">{m.itemName}</Link>{m.batchNo ? <span className="block text-xs text-muted">batch {m.batchNo}</span> : null}</td>
                <td className="px-4 py-3">{MOVEMENT_TYPES[m.type as keyof typeof MOVEMENT_TYPES] ?? m.type}</td>
                <td className={`px-4 py-3 text-right font-medium tabular-nums ${m.quantity < 0 ? 'text-warning' : 'text-success'}`}>{m.quantity > 0 ? '+' : ''}{formatQty(m.quantity)}</td>
                <td className="px-4 py-3 text-right tabular-nums text-muted">{m.balanceAfter === null ? '–' : formatQty(m.balanceAfter)}</td>
                <td className="max-w-[18rem] px-4 py-3 text-muted">{m.reason ?? '–'}</td>
              </tr>
            ))}
            {rows.length === 0 ? <tr><td colSpan={6} className="px-4 py-12 text-center text-muted">No movements for these choices.</td></tr> : null}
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
