import type { Metadata } from 'next';
import Link from 'next/link';
import { requirePharmacy } from '@/lib/pharmacy/access';
import { beginStocktake } from '@/lib/pharmacy/stocktake-actions';
import { listStocktakes } from '@/lib/pharmacy/stocktake';
import { todayIso } from '@/lib/time';
import { StartStocktakeForm } from '../_components/stocktake-forms';

export const metadata: Metadata = { title: 'Stock-take' };

export default async function StocktakesPage() {
  const session = await requirePharmacy('pharmacy.stocktake');
  const list = await listStocktakes(session.user.schoolId);
  const open = list.find((s) => s.status === 'draft');
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Stock-take</h1>
        <p className="mt-1 text-sm text-muted">Count what is on the shelves, compare it with the system, then finish to correct the stock. One count can be open at a time.</p>
      </div>

      {open ? (
        <section className="rounded-card bg-warning-soft p-5 shadow-card">
          <p className="text-sm font-medium">A count is in progress: {open.reference}, {open.title}.</p>
          <Link href={`/pharmacy/stock-take/${open.id}`} className="mt-1 inline-block text-sm font-medium underline underline-offset-2">Carry on counting</Link>
        </section>
      ) : (
        <section aria-labelledby="start-title" className="space-y-3 rounded-card bg-surface p-6 shadow-card">
          <h2 id="start-title" className="font-display text-lg font-semibold">Start a count</h2>
          <p className="text-sm text-muted">Every batch with stock on the system is put on the count sheet.</p>
          <StartStocktakeForm action={beginStocktake} today={todayIso()} />
        </section>
      )}

      <div className="overflow-x-auto rounded-card bg-surface shadow-card">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <caption className="sr-only">Stock-takes</caption>
          <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Reference</th>
              <th scope="col" className="px-4 py-3 font-semibold">Title</th>
              <th scope="col" className="px-4 py-3 font-semibold">Counted on</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Batches</th>
              <th scope="col" className="px-4 py-3 font-semibold">Status</th>
              <th scope="col" className="px-4 py-3 font-semibold">Started by</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {list.map((s) => (
              <tr key={s.id} className="transition hover:bg-surface-2">
                <td className="px-4 py-3"><Link href={`/pharmacy/stock-take/${s.id}`} className="font-medium hover:text-brand-text">{s.reference}</Link></td>
                <td className="px-4 py-3">{s.title}</td>
                <td className="whitespace-nowrap px-4 py-3 text-muted">{s.countedOn}</td>
                <td className="px-4 py-3 text-right tabular-nums">{s.lines}</td>
                <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${s.status === 'draft' ? 'bg-warning-soft text-warning' : 'bg-success-soft text-success'}`}>{s.status === 'draft' ? 'In progress' : 'Finished'}</span></td>
                <td className="px-4 py-3 text-muted">{s.creator ?? '–'}</td>
              </tr>
            ))}
            {list.length === 0 ? <tr><td colSpan={6} className="px-4 py-12 text-center text-muted">No stock-takes yet.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
