import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ExpiryBadge, LevelBadge } from '@/components/pharmacy-ui';
import { buttonClass } from '@/components/ui/button';
import { can } from '@/lib/auth/session';
import { expiryState, formatQty, isUsableBatch, MOVEMENT_TYPES, stockLevel } from '@/lib/domain/pharmacy/stock';
import { env } from '@/lib/env';
import { adjustStock, toggleQuarantine, updateItem } from '@/lib/pharmacy/actions';
import { requirePharmacy } from '@/lib/pharmacy/access';
import { displayName, getItem, itemBatches, itemCategories, listMovements, monthlyUsage } from '@/lib/pharmacy/queries';
import { formatDateTime, todayIso } from '@/lib/time';
import { BatchActions } from '../../_components/batch-actions';
import { ItemForm } from '../../_components/item-form';

export const metadata: Metadata = { title: 'Stock item' };

export default async function ItemPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ done?: string }> }) {
  const session = await requirePharmacy('pharmacy.view');
  const [{ id: raw }, { done }] = await Promise.all([params, searchParams]);
  const id = Number.parseInt(raw, 10);
  if (!Number.isInteger(id) || id < 1) notFound();
  const schoolId = session.user.schoolId;
  const item = await getItem(schoolId, id);
  if (!item) notFound();
  const tz = env().CLINIC_TIMEZONE;
  const today = todayIso();
  const [batches, movements, usage, categories] = await Promise.all([itemBatches(schoolId, id), listMovements(schoolId, { type: '', item: id, from: '', to: '', page: 1 }, tz, 15), monthlyUsage(schoolId, id, tz), itemCategories(schoolId)]);
  const usable = batches.filter((b) => isUsableBatch({ id: b.id, quantityRemaining: b.remaining, isQuarantined: b.quarantined, expiresOn: b.expiresOn }, today)).reduce((n, b) => n + b.remaining, 0);
  const onHand = batches.reduce((n, b) => n + b.remaining, 0);
  const reorder = Number(item.reorderLevel);
  const canAdjust = can(session, 'pharmacy.adjust');
  const maxUsed = Math.max(1, ...usage.map((u) => u.used));

  return (
    <div className="space-y-5">
      <Link href="/pharmacy/stock" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Stock overview</Link>
      {done === 'created' ? <p role="status" className="rounded-xl bg-success-soft px-4 py-3 text-sm text-success">Added to the catalogue. Receive stock to make it available.</p> : null}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">{displayName(item)}</h1>
          <p className="mt-1 text-sm text-muted">{item.brandName ? `${item.brandName} · ` : ''}{item.category ?? 'No category'} · counted in {item.unit}{item.shelfLocation ? ` · shelf ${item.shelfLocation}` : ''}{item.isActive ? '' : ' · not in use'}</p>
        </div>
        {can(session, 'pharmacy.receive') ? <Link href={`/pharmacy/receive?item=${id}`} className={buttonClass('primary')}>Receive stock</Link> : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-card bg-surface p-5 shadow-card"><p className="text-sm text-muted">Usable now</p><p className="mt-1 font-display text-3xl font-semibold tabular-nums">{formatQty(usable)} <span className="text-base font-normal text-muted">{item.unit}</span></p><div className="mt-2"><LevelBadge level={stockLevel(usable, reorder)} /></div></div>
        <div className="rounded-card bg-surface p-5 shadow-card"><p className="text-sm text-muted">On hand (all batches)</p><p className="mt-1 font-display text-3xl font-semibold tabular-nums">{formatQty(onHand)}</p></div>
        <div className="rounded-card bg-surface p-5 shadow-card"><p className="text-sm text-muted">Reorder level</p><p className="mt-1 font-display text-3xl font-semibold tabular-nums">{reorder > 0 ? formatQty(reorder) : '–'}</p></div>
      </div>

      <section aria-labelledby="batches-title" className="space-y-3">
        <h2 id="batches-title" className="font-display text-lg font-semibold">Batches</h2>
        <div className="overflow-x-auto rounded-card bg-surface shadow-card">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <caption className="sr-only">Batches</caption>
            <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">Batch</th>
                <th scope="col" className="px-4 py-3 font-semibold">Expires</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">Left</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">Received</th>
                <th scope="col" className="px-4 py-3 font-semibold">Supplier</th>
                <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {batches.map((b) => (
                <tr key={b.id} className={`align-top ${b.remaining > 0 ? '' : 'opacity-50'}`}>
                  <td className="px-4 py-3 font-medium">{b.batchNo}{b.quarantined ? <span className="ml-2 rounded-full bg-warning-soft px-2 py-0.5 text-xs font-semibold text-warning">Quarantined</span> : null}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-muted">{b.expiresOn ?? '–'}{b.remaining > 0 ? <ExpiryBadge state={expiryState(b.expiresOn, today)} /> : null}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatQty(b.remaining)}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-muted">{formatQty(b.received)}</td>
                  <td className="px-4 py-3 text-muted">{b.supplier ?? '–'}</td>
                  <td className="px-4 py-3">{b.remaining > 0 ? <BatchActions batchNo={b.batchNo} quarantined={b.quarantined} canAdjust={canAdjust} adjust={adjustStock.bind(null, b.id)} quarantine={toggleQuarantine.bind(null, b.id)} /> : null}</td>
                </tr>
              ))}
              {batches.length === 0 ? <tr><td colSpan={6} className="px-4 py-10 text-center text-muted">No stock has been received yet.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section aria-labelledby="usage-title" className="space-y-3">
          <h2 id="usage-title" className="font-display text-lg font-semibold">Dispensed, last six months</h2>
          <div className="flex h-40 items-end gap-3 rounded-card bg-surface p-5 shadow-card" role="img" aria-label={`Dispensed per month: ${usage.map((u) => `${u.month} ${formatQty(u.used)}`).join(', ') || 'none'}`}>
            {usage.length === 0 ? <p className="m-auto text-sm text-muted">Nothing dispensed yet.</p> : usage.map((u) => (
              <div key={u.month} className="flex flex-1 flex-col items-center justify-end gap-1">
                <span className="text-xs tabular-nums text-muted">{formatQty(u.used)}</span>
                <div className="w-full rounded-t-md bg-brand-500" style={{ height: `${Math.max(4, (u.used / maxUsed) * 100)}px` }} />
                <span className="text-xs text-muted">{u.month.slice(5)}</span>
              </div>
            ))}
          </div>
        </section>
        <section aria-labelledby="moves-title" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 id="moves-title" className="font-display text-lg font-semibold">Recent movements</h2>
            <Link href={`/pharmacy/movements?item=${id}`} className="text-sm text-brand-text hover:underline">See all</Link>
          </div>
          <ul className="divide-y divide-line rounded-card bg-surface shadow-card">
            {movements.rows.map((m) => (
              <li key={m.id} className="flex items-start justify-between gap-3 px-4 py-2.5 text-sm">
                <span>
                  {MOVEMENT_TYPES[m.type as keyof typeof MOVEMENT_TYPES] ?? m.type}
                  <span className="block text-xs text-muted">{formatDateTime(m.at, tz)} · {m.by ?? 'System'}{m.batchNo ? ` · batch ${m.batchNo}` : ''}</span>
                </span>
                <span className={`font-medium tabular-nums ${m.quantity < 0 ? 'text-warning' : 'text-success'}`}>{m.quantity > 0 ? '+' : ''}{formatQty(m.quantity)}</span>
              </li>
            ))}
            {movements.rows.length === 0 ? <li className="px-4 py-8 text-center text-sm text-muted">No movements yet.</li> : null}
          </ul>
        </section>
      </div>

      {can(session, 'pharmacy.catalogue') ? (
        <section aria-labelledby="edit-title" className="space-y-3">
          <h2 id="edit-title" className="font-display text-lg font-semibold">Catalogue entry</h2>
          <div className="rounded-card bg-surface p-6 shadow-card">
            <ItemForm
              mode="edit"
              action={updateItem.bind(null, id)}
              categories={categories}
              defaults={{ type: item.type, genericName: item.genericName, brandName: item.brandName, form: item.form, strength: item.strength, unit: item.unit, category: item.category, drugClass: item.drugClass, strengthMg: item.strengthMg, maxSingleMgPerKg: item.maxSingleMgPerKg, maxDailyMgPerKg: item.maxDailyMgPerKg, reorderLevel: String(Number(item.reorderLevel)), unitCost: String(Number(item.unitCost)), shelfLocation: item.shelfLocation, trackExpiry: item.trackExpiry, isActive: item.isActive }}
            />
          </div>
        </section>
      ) : null}
    </div>
  );
}
