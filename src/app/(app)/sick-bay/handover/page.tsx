import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requirePermission } from '@/lib/auth/session';
import { suggestedShift } from '@/lib/domain/sickbay/rules';
import { env } from '@/lib/env';
import { acknowledgeHandover, saveHandover } from '@/lib/sickbay/actions';
import { handoverBoard } from '@/lib/sickbay/queries';
import { getTerms } from '@/lib/terminology';
import { formatDateTime } from '@/lib/time';
import { AcknowledgeButton, HandoverForm } from '../_components/forms';

export const metadata: Metadata = { title: 'Shift handover' };

export default async function HandoverPage() {
  const session = await requirePermission('sickbay.manage');
  const terms = await getTerms(session.user.schoolId);
  if (!terms.features.sickBay) notFound();
  const { handovers, admitted } = await handoverBoard(session.user.schoolId);
  const tz = env().CLINIC_TIMEZONE;
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', hour12: false }).format(new Date())) % 24;
  const suggested = admitted.map((a) => `• ${a.name} (${a.bed ?? 'no bed'}): ${a.reason}`).join('\n');
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Shift handover</h1>
        <p className="mt-1 text-sm text-muted">Notes passed from one shift to the next. The list of who is in is filled in for you; add what the next shift needs to know.</p>
      </div>
      <section aria-labelledby="new-title" className="space-y-3 rounded-card bg-surface p-6 shadow-card">
        <h2 id="new-title" className="font-display text-lg font-semibold">Write a handover note</h2>
        <HandoverForm action={saveHandover} shift={suggestedShift(hour)} suggested={suggested} />
      </section>
      <section aria-labelledby="past-title" className="space-y-3">
        <h2 id="past-title" className="font-display text-lg font-semibold">Recent notes</h2>
        {handovers.length === 0 ? <p className="rounded-card bg-surface px-5 py-10 text-center text-sm text-muted shadow-card">No handover notes yet.</p> : null}
        <ul className="space-y-3">
          {handovers.map((h) => (
            <li key={h.id} className="rounded-card bg-surface p-5 shadow-card">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <p className="font-medium">{h.shift === 'night' ? 'Night' : 'Day'} shift · {h.author ?? 'unknown'}<span className="ml-2 font-normal text-muted">{formatDateTime(h.handoverAt, tz)}</span></p>
                {h.acknowledgedAt ? <p className="text-xs text-success">Acknowledged by {h.acknowledger ?? 'someone'} · {formatDateTime(h.acknowledgedAt, tz)}</p> : <AcknowledgeButton run={acknowledgeHandover.bind(null, h.id)} />}
              </div>
              <p className="mt-3 whitespace-pre-line text-sm">{h.notes}</p>
              {h.pendingTasks ? <p className="mt-3 whitespace-pre-line rounded-xl bg-warning-soft px-4 py-3 text-sm"><strong>Still to do:</strong> {h.pendingTasks}</p> : null}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
