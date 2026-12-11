import { ArrowLeft, Ban, TriangleAlert } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Icon } from '@/components/icon';
import { PrintButton } from '@/components/print-button';
import { buttonClass } from '@/components/ui/button';
import { can, requirePermission } from '@/lib/auth/session';
import { stringList, typeForProtocol } from '@/lib/domain/emergency/rules';
import { getProtocol, listProtocols } from '@/lib/emergency/queries';
import { getTerms } from '@/lib/terminology';

export const metadata: Metadata = { title: 'Emergency protocol' };

export default async function ProtocolPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePermission('protocols.view');
  const schoolId = session.user.schoolId;
  const terms = await getTerms(schoolId);
  if (!terms.features.emergency) notFound();
  const id = Number.parseInt((await params).id, 10);
  if (!Number.isInteger(id) || id < 1) notFound();
  const [protocol, all] = await Promise.all([getProtocol(schoolId, id), listProtocols(schoolId)]);
  if (!protocol) notFound();
  const steps = stringList(protocol.steps);
  const signs = stringList(protocol.warningSigns);
  const dont = stringList(protocol.doNot);
  return (
    <div className="space-y-5">
      <Link href="/emergency/protocols" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink print:hidden"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> All protocols</Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">{protocol.title}</h1>
          <p className="mt-1 text-sm text-muted">{protocol.summary}</p>
        </div>
        <div className="flex gap-2 print:hidden">
          <PrintButton />
          {can(session, 'emergencies.manage') ? <Link href={`/emergency/records/new?type=${typeForProtocol(protocol.slug)}`} className={buttonClass('danger')}><Icon name="siren" className="h-4 w-4" /> Record this emergency</Link> : null}
        </div>
      </div>
      <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <section aria-labelledby="steps" className="rounded-card bg-surface p-5 shadow-card">
          <h2 id="steps" className="mb-4 font-display text-lg font-semibold">What to do, in order</h2>
          <ol className="space-y-4">
            {steps.map((step, i) => (
              <li key={i} className="flex gap-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">{i + 1}</span>
                <p className="pt-1.5 text-base leading-relaxed">{step}</p>
              </li>
            ))}
          </ol>
        </section>
        <div className="space-y-5">
          {signs.length ? (
            <section aria-labelledby="call" className="rounded-card bg-surface p-5 shadow-card">
              <h2 id="call" className="mb-3 font-display text-lg font-semibold">Call the ambulance if</h2>
              <ul className="space-y-2">{signs.map((s) => <li key={s} className="flex gap-2.5 rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm font-medium text-danger"><TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{s}</li>)}</ul>
            </section>
          ) : null}
          {dont.length ? (
            <section aria-labelledby="dont" className="rounded-card bg-surface p-5 shadow-card">
              <h2 id="dont" className="mb-3 font-display text-lg font-semibold">Do not</h2>
              <ul className="space-y-2">{dont.map((s) => <li key={s} className="flex gap-2.5 rounded-xl bg-warning-soft px-3.5 py-2.5 text-sm font-medium text-warning"><Ban className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{s}</li>)}</ul>
            </section>
          ) : null}
          <section aria-labelledby="others" className="rounded-card bg-surface p-5 shadow-card print:hidden">
            <h2 id="others" className="mb-3 font-display text-lg font-semibold">Other protocols</h2>
            <div className="flex flex-wrap gap-1.5">{all.filter((o) => o.id !== protocol.id).map((o) => <Link key={o.id} href={`/emergency/protocols/${o.id}`} className="rounded-full bg-surface-2 px-3 py-1 text-xs font-medium text-muted hover:text-ink">{o.title}</Link>)}</div>
          </section>
        </div>
      </div>
    </div>
  );
}
