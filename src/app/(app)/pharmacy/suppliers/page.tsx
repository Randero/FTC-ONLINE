import type { Metadata } from 'next';
import { buttonClass } from '@/components/ui/button';
import { inputClass } from '@/components/ui/field';
import Link from 'next/link';
import { archiveSupplier, saveSupplier } from '@/lib/pharmacy/actions';
import { requirePharmacy } from '@/lib/pharmacy/access';
import { listSuppliers } from '@/lib/pharmacy/queries';
import { ArchiveButton, SupplierForm } from '../_components/supplier-forms';

export const metadata: Metadata = { title: 'Suppliers' };

export default async function SuppliersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const session = await requirePharmacy('pharmacy.suppliers');
  const q = ((await searchParams).q ?? '').trim().slice(0, 80);
  const suppliers = await listSuppliers(session.user.schoolId, q);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Suppliers</h1>
        <p className="mt-1 text-sm text-muted">Who the pharmacy buys from. An archived supplier keeps its purchase history.</p>
      </div>

      <section aria-labelledby="add-title" className="space-y-3 rounded-card bg-surface p-6 shadow-card">
        <h2 id="add-title" className="font-display text-lg font-semibold">Add a supplier</h2>
        <SupplierForm existing={false} action={saveSupplier.bind(null, null)} />
      </section>

      <form method="get" className="flex flex-wrap items-end gap-3 rounded-card bg-surface p-4 shadow-card">
        <div className="min-w-56 flex-1">
          <label htmlFor="q" className="mb-1 block text-xs font-medium text-muted">Search</label>
          <input id="q" name="q" defaultValue={q} maxLength={80} placeholder="Supplier name" className={inputClass} />
        </div>
        <button type="submit" className={buttonClass('primary', 'h-11')}>Show</button>
        <Link href="/pharmacy/suppliers" className={buttonClass('secondary', 'h-11')}>Clear</Link>
      </form>

      <ul className="space-y-3">
        {suppliers.map((s) => (
          <li key={s.id} className="rounded-card bg-surface shadow-card">
            <details>
              <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-3 px-5 py-4">
                <span>
                  <span className="font-medium">{s.name}</span>
                  {!s.isActive ? <span className="ml-2 rounded-full bg-surface-2 px-2 py-0.5 text-xs text-muted">Not supplying</span> : null}
                  <span className="block text-xs text-muted">{[s.contactPerson, s.phone, s.email].filter(Boolean).join(' · ') || 'No contact details'}</span>
                </span>
                <span className="text-xs text-muted">{s.receipts} {s.receipts === 1 ? 'delivery' : 'deliveries'} · {s.spend.toLocaleString('en-NG', { maximumFractionDigits: 2 })}</span>
              </summary>
              <div className="space-y-4 border-t border-line p-5">
                <SupplierForm existing action={saveSupplier.bind(null, s.id)} defaults={s} />
                <div className="flex justify-end"><ArchiveButton name={s.name} run={archiveSupplier.bind(null, s.id)} /></div>
              </div>
            </details>
          </li>
        ))}
        {suppliers.length === 0 ? <li className="rounded-card bg-surface px-5 py-10 text-center text-sm text-muted shadow-card">No suppliers yet.</li> : null}
      </ul>
    </div>
  );
}
