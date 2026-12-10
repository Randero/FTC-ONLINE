import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PrintButton } from '@/components/print-button';
import { formatQty } from '@/lib/domain/pharmacy/stock';
import { requirePharmacy } from '@/lib/pharmacy/access';
import { getReceipt } from '@/lib/pharmacy/queries';

export const metadata: Metadata = { title: 'Receipt' };

export default async function ReceiptPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ done?: string }> }) {
  const session = await requirePharmacy('pharmacy.view');
  const [{ id: raw }, { done }] = await Promise.all([params, searchParams]);
  const id = Number.parseInt(raw, 10);
  if (!Number.isInteger(id) || id < 1) notFound();
  const receipt = await getReceipt(session.user.schoolId, id);
  if (!receipt) notFound();
  const r = receipt.r;
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <Link href="/pharmacy/receipts" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink print:hidden"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Receipts</Link>
      {done === 'received' ? <p role="status" className="rounded-xl bg-success-soft px-4 py-3 text-sm text-success print:hidden">Stock received. Each line is now a batch in the pharmacy.</p> : null}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">{r.receiptNo}</h1>
          <p className="mt-1 text-sm text-muted">Received {r.receivedOn}{receipt.supplier ? ` from ${receipt.supplier}` : ''}{r.invoiceNo ? ` · invoice ${r.invoiceNo}` : ''} · by {receipt.receiver ?? 'unknown'}</p>
        </div>
        <PrintButton />
      </div>
      <div className="overflow-x-auto rounded-card bg-surface shadow-card">
        <table className="w-full min-w-[34rem] text-left text-sm">
          <caption className="sr-only">Lines received</caption>
          <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Item</th>
              <th scope="col" className="px-4 py-3 font-semibold">Batch</th>
              <th scope="col" className="px-4 py-3 font-semibold">Expires</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Quantity</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Cost each</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {receipt.batches.map((b) => (
              <tr key={b.id}>
                <td className="px-4 py-3 font-medium">{b.itemName}</td>
                <td className="px-4 py-3">{b.batchNo}</td>
                <td className="px-4 py-3 text-muted">{b.expiresOn ?? '–'}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatQty(b.received)} {b.unit}</td>
                <td className="px-4 py-3 text-right tabular-nums">{b.unitCost.toLocaleString('en-NG', { maximumFractionDigits: 2 })}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t border-line">
            <tr><td colSpan={4} className="px-4 py-3 text-right font-semibold">Total</td><td className="px-4 py-3 text-right font-semibold tabular-nums">{Number(r.totalCost).toLocaleString('en-NG', { maximumFractionDigits: 2 })}</td></tr>
          </tfoot>
        </table>
      </div>
      {r.notes ? <p className="rounded-card bg-surface p-4 text-sm shadow-card">{r.notes}</p> : null}
    </div>
  );
}
