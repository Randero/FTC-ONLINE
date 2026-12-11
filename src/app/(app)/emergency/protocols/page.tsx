import { ArrowRight } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Icon } from '@/components/icon';
import { buttonClass } from '@/components/ui/button';
import { can, requirePermission } from '@/lib/auth/session';
import { stringList } from '@/lib/domain/emergency/rules';
import { listProtocols } from '@/lib/emergency/queries';
import { getTerms } from '@/lib/terminology';

export const metadata: Metadata = { title: 'Emergency protocols' };

export default async function ProtocolsPage() {
  const session = await requirePermission('protocols.view');
  const terms = await getTerms(session.user.schoolId);
  if (!terms.features.emergency) notFound();
  const protocols = await listProtocols(session.user.schoolId);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Emergency protocols</h1>
          <p className="mt-1 text-sm text-muted">Quick reference for the emergencies most likely to happen. Open one, follow the steps, then record what was done.</p>
        </div>
        {can(session, 'emergencies.manage') ? <Link href="/emergency/records/new" className={buttonClass('danger')}><Icon name="siren" className="h-4 w-4" /> Record an emergency</Link> : null}
      </div>
      {protocols.length === 0 ? <p className="rounded-card bg-surface px-5 py-12 text-center text-sm text-muted shadow-card">No protocols have been added yet.</p> : null}
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {protocols.map((p) => (
          <li key={p.id}>
            <Link href={`/emergency/protocols/${p.id}`} className="group flex h-full flex-col rounded-card bg-surface p-5 shadow-card transition hover:-translate-y-0.5">
              <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-danger-soft text-danger"><Icon name={p.icon ?? 'siren'} className="h-6 w-6" /></span>
              <h2 className="font-display text-lg font-semibold group-hover:text-brand-text">{p.title}</h2>
              <p className="mt-1 flex-1 text-sm text-muted">{p.summary}</p>
              <p className="mt-4 flex items-center gap-1.5 text-sm font-semibold text-brand-text">{stringList(p.steps).length} steps <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" aria-hidden="true" /></p>
            </Link>
          </li>
        ))}
      </ul>
      <p role="note" className="rounded-xl bg-warning-soft px-4 py-3 text-sm text-warning"><strong>For guidance only.</strong> These protocols summarise standard first aid. They do not replace clinical judgement or the instructions of the doctor. Call the ambulance early when in doubt.</p>
    </div>
  );
}
