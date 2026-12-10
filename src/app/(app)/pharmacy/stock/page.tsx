import { Plus } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { LevelBadge, ExpiryBadge } from '@/components/pharmacy-ui';
import { buttonClass } from '@/components/ui/button';
import { inputClass } from '@/components/ui/field';
import { can } from '@/lib/auth/session';
import { expiryState, formatQty, ITEM_TYPES } from '@/lib/domain/pharmacy/stock';
import { requirePharmacy } from '@/lib/pharmacy/access';
import { itemCategories, listItems, PAGE, displayName } from '@/lib/pharmacy/queries';
import { todayIso } from '@/lib/time';

export const metadata: Metadata = { title: 'Stock overview' };

const TABS = [['', 'All'], ['low', 'Low'], ['out', 'Out of stock'], ['expiring', 'Expiring soon']] as const;

export default async function StockPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const session = await requirePharmacy('pharmacy.view');
  const q = await searchParams;
  const f = { q: (q.q ?? '').trim().slice(0, 80), type: q.type && q.type in ITEM_TYPES ? q.type : '', category: (q.category ?? '').slice(0, 60), stock: ['low', 'out', 'expiring', 'ok'].includes(q.show ?? '') ? q.show! : '', inactive: q.inactive === '1' };
  const page = Math.max(1, Number.parseInt(q.page ?? '1', 10) || 1);
  const today = todayIso();
  const [{ rows, counts, value }, categories] = await Promise.all([listItems(session.user.schoolId, f, today), itemCategories(session.user.schoolId)]);
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE));
  const shown = rows.slice((page - 1) * PAGE, page * PAGE);
  const link = (over: Record<string, string>) => {
    const p = new URLSearchParams({ ...(f.q ? { q: f.q } : {}), ...(f.type ? { type: f.type } : {}), ...(f.category ? { category: f.category } : {}), ...(f.stock ? { show: f.stock } : {}), ...(f.inactive ? { inactive: '1' } : {}), ...over });
    for (const [k, v] of [...p]) if (!v) p.delete(k);
    const s = p.toString();
    return `/pharmacy/stock${s ? `?${s}` : ''}`;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Stock overview</h1>
          <p className="mt-1 text-sm text-muted">{counts.all} items · stock on hand is worth {value.toLocaleString('en-NG', { maximumFractionDigits: 2 })}. Expired or quarantined stock is not counted as usable.</p>
        </div>
        {can(session, 'pharmacy.catalogue') ? <Link href="/pharmacy/stock/new" className={buttonClass('primary')}><Plus className="h-4 w-4" aria-hidden="true" /> Add an item</Link> : null}
      </div>

      <nav aria-label="Stock filter" className="flex flex-wrap gap-2 text-sm">
        {TABS.map(([key, label]) => {
          const n = key === 'low' ? counts.low : key === 'out' ? counts.out : key === 'expiring' ? counts.expiring : counts.all;
          return (
            <Link key={key} href={link({ show: key, page: '' })} aria-current={f.stock === key ? 'page' : undefined} className={`rounded-full px-3.5 py-1.5 font-medium transition ${f.stock === key ? 'bg-brand-600 text-white shadow-brand' : 'bg-surface text-muted shadow-card hover:text-ink'}`}>
              {label} <span className="opacity-75">{n}</span>
            </Link>
          );
        })}
      </nav>

      <form method="get" className="flex flex-wrap items-end gap-3 rounded-card bg-surface p-4 shadow-card">
        {f.stock ? <input type="hidden" name="show" value={f.stock} /> : null}
        <div className="min-w-56 flex-1">
          <label htmlFor="q" className="mb-1 block text-xs font-medium text-muted">Search</label>
          <input id="q" name="q" defaultValue={f.q} maxLength={80} placeholder="Name, brand, category or class" className={inputClass} />
        </div>
        <div>
          <label htmlFor="type" className="mb-1 block text-xs font-medium text-muted">Type</label>
          <select id="type" name="type" defaultValue={f.type} className={inputClass}>
            <option value="">All</option>
            {Object.entries(ITEM_TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="category" className="mb-1 block text-xs font-medium text-muted">Category</label>
          <select id="category" name="category" defaultValue={f.category} className={inputClass}>
            <option value="">All</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <label className="flex h-11 items-center gap-2 text-sm"><input type="checkbox" name="inactive" value="1" defaultChecked={f.inactive} className="h-4 w-4 accent-brand-600" /> Include items not in use</label>
        <button type="submit" className={buttonClass('primary', 'h-11')}>Show</button>
        <Link href="/pharmacy/stock" className={buttonClass('secondary', 'h-11')}>Clear</Link>
      </form>

      <div className="overflow-x-auto rounded-card bg-surface shadow-card">
        <table className="w-full min-w-[48rem] text-left text-sm">
          <caption className="sr-only">Stock</caption>
          <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Item</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Usable</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">On hand</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Reorder at</th>
              <th scope="col" className="px-4 py-3 font-semibold">Next expiry</th>
              <th scope="col" className="px-4 py-3 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {shown.map((i) => (
              <tr key={i.id} className={`transition hover:bg-surface-2 ${i.isActive ? '' : 'opacity-60'}`}>
                <td className="px-4 py-3">
                  <Link href={`/pharmacy/stock/${i.id}`} className="font-medium hover:text-brand-text">{displayName(i)}</Link>
                  <span className="block text-xs text-muted">{ITEM_TYPES[i.type as keyof typeof ITEM_TYPES] ?? i.type}{i.category ? ` · ${i.category}` : ''}{i.shelfLocation ? ` · ${i.shelfLocation}` : ''}{i.isActive ? '' : ' · not in use'}</span>
                </td>
                <td className="px-4 py-3 text-right font-medium tabular-nums">{formatQty(i.usable)} <span className="text-xs font-normal text-muted">{i.unit}</span></td>
                <td className="px-4 py-3 text-right tabular-nums text-muted">{formatQty(i.onHand)}</td>
                <td className="px-4 py-3 text-right tabular-nums text-muted">{i.reorderLevel > 0 ? formatQty(i.reorderLevel) : '–'}</td>
                <td className="whitespace-nowrap px-4 py-3 text-muted">{i.nextExpiry ?? '–'}<ExpiryBadge state={expiryState(i.nextExpiry, today)} /></td>
                <td className="px-4 py-3"><LevelBadge level={i.level} /></td>
              </tr>
            ))}
            {shown.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-muted">{counts.all === 0 ? 'The catalogue is empty. Add the first item.' : 'Nothing matches.'}</td>
              </tr>
            ) : null}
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
