import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { receiveGoods } from '@/lib/pharmacy/actions';
import { requirePharmacy } from '@/lib/pharmacy/access';
import { activeItems, activeSuppliers, fullLabel } from '@/lib/pharmacy/queries';
import { todayIso } from '@/lib/time';
import { ReceiveForm } from '../_components/receive-form';

export const metadata: Metadata = { title: 'Receive stock' };

export default async function ReceivePage({ searchParams }: { searchParams: Promise<{ item?: string }> }) {
  const session = await requirePharmacy('pharmacy.receive');
  const { item } = await searchParams;
  const [catalogue, suppliers] = await Promise.all([activeItems(session.user.schoolId), activeSuppliers(session.user.schoolId)]);
  const wanted = Number.parseInt(item ?? '', 10);
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <Link href="/pharmacy/receipts" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Receipts</Link>
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Receive stock</h1>
        <p className="mt-1 text-sm text-muted">Record a delivery. Each line becomes a batch with its own expiry date. Stock that has already expired cannot be received.</p>
      </div>
      <ReceiveForm
        action={receiveGoods}
        today={todayIso()}
        preselect={Number.isInteger(wanted) && catalogue.some((i) => i.id === wanted) ? wanted : null}
        suppliers={suppliers}
        items={catalogue.map((i) => ({ id: i.id, name: fullLabel(i), unit: i.unit, cost: i.unitCost, trackExpiry: i.trackExpiry }))}
      />
    </div>
  );
}
