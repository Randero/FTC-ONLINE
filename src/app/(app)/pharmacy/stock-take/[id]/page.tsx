import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PrintButton } from '@/components/print-button';
import { requirePharmacy } from '@/lib/pharmacy/access';
import { submitCounts } from '@/lib/pharmacy/stocktake-actions';
import { getStocktake } from '@/lib/pharmacy/stocktake';
import { CountSheet } from '../../_components/stocktake-forms';

export const metadata: Metadata = { title: 'Stock-take' };

const money = (v: number) => v.toLocaleString('en-NG', { maximumFractionDigits: 2 });

export default async function StocktakePage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePharmacy('pharmacy.stocktake');
  const id = Number.parseInt((await params).id, 10);
  if (!Number.isInteger(id) || id < 1) notFound();
  const st = await getStocktake(session.user.schoolId, id);
  if (!st) notFound();
  const { summary } = st;
  const open = st.status === 'draft';
  return (
    <div className="space-y-5">
      <Link href="/pharmacy/stock-take" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink print:hidden"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Stock-takes</Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">{st.reference}: {st.title}</h1>
          <p className="mt-1 text-sm text-muted">Counted on {st.countedOn} · started by {st.creator ?? 'unknown'} · {open ? 'in progress' : 'finished'}</p>
          {st.notes ? <p className="mt-1 text-sm text-muted">{st.notes}</p> : null}
        </div>
        <div className="print:hidden"><PrintButton /></div>
      </div>
      <dl className="grid gap-3 sm:grid-cols-4">
        {[
          ['Counted', `${summary.counted} of ${summary.total}`],
          ['Different from the system', String(summary.variances)],
          ['Value missing', money(summary.shortage)],
          ['Value extra', money(summary.surplus)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-card bg-surface p-4 shadow-card">
            <dt className="text-xs font-medium uppercase tracking-wide text-muted">{label}</dt>
            <dd className="mt-1 font-display text-xl font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <CountSheet action={submitCounts.bind(null, st.id)} lines={st.lines} editable={open} />
    </div>
  );
}
