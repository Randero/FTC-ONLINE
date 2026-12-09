import type { Metadata } from 'next';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { buttonClass } from '@/components/ui/button';
import { can, requirePermission } from '@/lib/auth/session';
import { getTerms } from '@/lib/terminology';
import { todayIso } from '@/lib/time';
import { getQueue } from '@/lib/visits/queries';
import { QueueBoard } from './queue-board';

export const metadata: Metadata = { title: 'Visit queue' };

export default async function QueuePage({ searchParams }: { searchParams: Promise<{ signedIn?: string; frequent?: string; cancelled?: string }> }) {
  const session = await requirePermission('visits.view');
  const [flags, terms, snapshot] = await Promise.all([searchParams, getTerms(session.user.schoolId), getQueue(session.user.schoolId, session.restrictedAccess, new Date(), todayIso())]);
  const timeZone = process.env.CLINIC_TIMEZONE || 'Africa/Lagos';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Visit queue</h1>
          <p className="mt-1 text-sm text-muted">Emergencies first, then urgent, then routine. Longest waiting first within each.</p>
        </div>
        {can(session, 'visits.create') ? (
          <Link href="/clinic/visits/new" className={buttonClass('primary')}>
            <Plus className="h-4 w-4" aria-hidden="true" /> {terms.t('Sign in a {person}')}
          </Link>
        ) : null}
      </div>

      {flags.signedIn ? (
        <p role="status" className="rounded-xl bg-success-soft px-4 py-3 text-sm text-success">
          {flags.signedIn} was signed in.{flags.frequent ? terms.t(` Frequent visitor: visit ${flags.frequent} this {period}.`) : ''}
        </p>
      ) : null}
      {flags.cancelled ? (
        <p role="status" className="rounded-xl bg-success-soft px-4 py-3 text-sm text-success">
          Visit cancelled.
        </p>
      ) : null}

      <QueueBoard initial={snapshot} timeZone={timeZone} canCall={can(session, 'visits.triage')} />
    </div>
  );
}
