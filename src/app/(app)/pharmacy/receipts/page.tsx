import { Plus } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonClass } from '@/components/ui/button';
import { can } from '@/lib/auth/session';
import { requirePharmacy } from '@/lib/pharmacy/access';
import { listReceipts } from '@/lib/pharmacy/queries';

export const metadata: Metadata = { title: 'Receipts' };

export default async function ReceiptsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const session = await requirePharmacy('pharmacy.view');
  const page = Math.max(1, Number.parseInt((await searchParams).page ?? '1', 10) || 1);
  const { rows, total, pageCount } = await listReceipts(session.user.schoolId, page);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Receipts</h1>
          <p className="mt-1 text-sm text-muted">Goods received into the pharmacy, newest first. {total} in all.</p>
        </div>
        {can(session, 'pharmacy.receive') ? <Link href="/pharmacy/receive" className={buttonClass('primary')}><Plus className="h-4 w-4" aria-hidden="true" /> Receive stock</Link> : null}
      </div>
      <div className="overflow-x-auto rounded-card bg-surface shadow-card">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <caption className="sr-only">Receipts</caption>
          <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Receipt</th>
              <th scope="col" className="px-4 py-3 font-semibold">Received</th>
              <th scope="col" className="px-4 py-3 font-semibold">Supplier</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Lines</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Total cost</th>
              <th scope="col" className="px-4 py-3 font-semibold">By</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.id} className="transition hover:bg-surface-2">
                <td className="px-4 py-3"><Link href={`/pharmacy/receipts/${r.id}`} className="font-medium hover:text-brand-text">{r.receiptNo}</Link>{r.invoiceNo ? <span className="block text-xs text-muted">Invoice {r.invoiceNo}</span> : null}</td>
                <td className="whitespace-nowrap px-4 py-3 text-muted">{r.receivedOn}</td>
                <td className="px-4 py-3 text-muted">{r.supplier ?? '–'}</td>
                <td className="px-4 py-3 text-right tabular-nums">{r.lines}</td>
                <td className="px-4 py-3 text-right tabular-nums">{r.totalCost.toLocaleString('en-NG', { maximumFractionDigits: 2 })}</td>
                <td className="px-4 py-3 text-muted">{r.receiver ?? '–'}</td>
              </tr>
            ))}
            {rows.length === 0 ? <tr><td colSpan={6} className="px-4 py-12 text-center text-muted">Nothing has been received yet.</td></tr> : null}
          </tbody>
        </table>
      </div>
      {pageCount > 1 ? (
        <div className="flex items-center justify-end gap-2 text-sm text-muted">
          {page > 1 ? <Link href={`/pharmacy/receipts?page=${page - 1}`} className={buttonClass('secondary', 'h-9')}>Previous</Link> : null}
          <span>Page {page} of {pageCount}</span>
          {page < pageCount ? <Link href={`/pharmacy/receipts?page=${page + 1}`} className={buttonClass('secondary', 'h-9')}>Next</Link> : null}
        </div>
      ) : null}
    </div>
  );
}
