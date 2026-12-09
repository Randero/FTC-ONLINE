'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useTerms } from '@/components/terms-provider';
import { PriorityBadge, StatusBadge } from '@/components/ui/badge';
import { formatMinutes } from '@/lib/domain/visits/rules';
import { formatTime } from '@/lib/time';
import type { QueueSnapshot } from '@/lib/visits/queries';

const POLL_MS = 20_000;

/** The live queue. Refreshes itself every 20 seconds without counting as activity for the idle timeout. */
export function QueueBoard({ initial, timeZone, canCall }: { initial: QueueSnapshot; timeZone: string; canCall: boolean }) {
  const terms = useTerms();
  const [snapshot, setSnapshot] = useState(initial);
  const [problem, setProblem] = useState<string | null>(null);
  const [tick, setTick] = useState(() => Date.parse(initial.generatedAt));

  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/passive/queue', { cache: 'no-store' });
      if (res.status === 401) {
        setProblem('You have been signed out. Reload the page to sign in again.');
        return;
      }
      if (!res.ok) throw new Error(String(res.status));
      setSnapshot((await res.json()) as QueueSnapshot);
      setTick(Date.now());
      setProblem(null);
    } catch {
      setProblem('Could not refresh the queue. Showing the last list; trying again shortly.');
    }
  }, []);

  useEffect(() => {
    const poll = setInterval(() => {
      if (document.visibilityState === 'visible') void refresh();
    }, POLL_MS);
    const clock = setInterval(() => setTick(Date.now()), 30_000);
    return () => {
      clearInterval(poll);
      clearInterval(clock);
    };
  }, [refresh]);

  const { entries, stats } = snapshot;
  const stat = (label: string, value: number, tone: string) => (
    <div className="rounded-card bg-surface p-4 shadow-card">
      <p className={`font-display text-3xl font-semibold ${tone}`}>{value}</p>
      <p className="text-sm text-muted">{label}</p>
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stat('Waiting', stats.waiting, 'text-warning')}
        {stat('In triage', stats.triage, 'text-info')}
        {stat('With clinician', stats.clinician, 'text-violet')}
        {stat('Done today', stats.done, 'text-success')}
      </div>

      {problem ? (
        <p role="status" className="rounded-xl bg-warning-soft px-4 py-3 text-sm text-warning">
          {problem}
        </p>
      ) : null}

      <ul className="space-y-2" aria-live="polite" aria-label="Patients in the queue">
        {entries.map((e) => {
          const minutes = e.status === 'waiting' ? Math.max(0, Math.floor((tick - Date.parse(e.arrivedAt)) / 60_000)) : e.waitingMinutes;
          const stripe = e.priority === 'emergency' ? 'border-l-danger' : e.priority === 'urgent' ? 'border-l-warning' : 'border-l-line-strong';
          return (
            <li key={e.id} className={`flex flex-wrap items-center gap-x-4 gap-y-2 rounded-card border-l-4 bg-surface p-4 shadow-card ${stripe}`}>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2">
                  <Link href={`/clinic/visits/${e.id}`} className="font-display font-semibold hover:text-brand-text">
                    {e.patientName}
                  </Link>
                  <PriorityBadge priority={e.priority} />
                  <StatusBadge status={e.status} />
                  {e.frequent ? <span className="rounded-full bg-violet-soft px-2.5 py-0.5 text-xs font-semibold text-violet">{terms.t(`Visit ${e.termVisits} this {period}`)}</span> : null}
                </p>
                <p className="mt-0.5 text-sm text-muted">
                  {e.classLabel} · <span className="font-mono text-xs">{e.clinicNo}</span> · {e.hidden ? <em>Restricted visit</em> : e.complaint}
                </p>
              </div>
              <div className="text-right text-sm text-muted">
                <p>
                  Arrived {formatTime(e.arrivedAt, timeZone)} · {e.status === 'waiting' ? `waiting ${formatMinutes(minutes)}` : `waited ${formatMinutes(e.waitingMinutes)}`}
                </p>
                {e.attendedBy ? <p>With {e.attendedBy}</p> : null}
              </div>
              <Link href={`/clinic/visits/${e.id}`} className="inline-flex h-9 items-center rounded-xl border border-line px-3 text-sm font-semibold hover:bg-surface-2">
                {canCall && e.status === 'waiting' ? 'Open' : 'Open visit'}
              </Link>
            </li>
          );
        })}
        {entries.length === 0 ? <li className="rounded-card bg-surface px-4 py-12 text-center text-muted shadow-card">Nobody is waiting.</li> : null}
      </ul>
      <p className="text-xs text-subtle">Updated {formatTime(snapshot.generatedAt, timeZone)}. The list refreshes by itself.</p>
    </div>
  );
}
