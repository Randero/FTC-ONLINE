import { BedDouble, Clock, Plus } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { buttonClass } from '@/components/ui/button';
import { requirePermission } from '@/lib/auth/session';
import { lengthLabel } from '@/lib/domain/sickbay/rules';
import { env } from '@/lib/env';
import { bedBoard } from '@/lib/sickbay/queries';
import { getSettings } from '@/lib/settings';
import { getTerms } from '@/lib/terminology';
import { formatTime } from '@/lib/time';
import { AutoRefresh } from './_components/forms';

export const metadata: Metadata = { title: 'Bed board' };

export default async function BedBoardPage({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  const session = await requirePermission('sickbay.manage');
  const schoolId = session.user.schoolId;
  const [terms, settings, { done }] = await Promise.all([getTerms(schoolId), getSettings(schoolId), searchParams]);
  if (!terms.features.sickBay) notFound();
  const now = new Date();
  const board = await bedBoard(schoolId, terms, Number(settings.sickbay_alert_hours) || 24, now);
  const tz = env().CLINIC_TIMEZONE;
  const { stats } = board;
  return (
    <div className="space-y-5">
      <AutoRefresh />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">{terms.t('{Bed} board')}</h1>
          <p className="mt-1 text-sm text-muted">Who is in which bed. This page refreshes itself every minute.</p>
        </div>
        <Link href="/sick-bay/admit" className={buttonClass('primary')}><Plus className="h-4 w-4" aria-hidden="true" /> Admit someone</Link>
      </div>
      {done === 'discharged' ? <p role="status" className="rounded-xl bg-success-soft px-4 py-3 text-sm text-success">Discharged.</p> : null}
      <dl className="grid gap-3 sm:grid-cols-4">
        {[['Beds', `${stats.occupied} of ${stats.beds} in use`], ['Staying long', String(stats.long)], ['Observation overdue', String(stats.overdue)], ['No bed yet', String(stats.unbedded)]].map(([label, value]) => (
          <div key={label} className="rounded-card bg-surface p-4 shadow-card">
            <dt className="text-xs font-medium uppercase tracking-wide text-muted">{label}</dt>
            <dd className="mt-1 font-display text-xl font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      {board.unbedded.length > 0 ? (
        <section aria-labelledby="nobed" className="rounded-card bg-warning-soft p-5 shadow-card">
          <h2 id="nobed" className="font-display text-base font-semibold">Admitted without a bed</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {board.unbedded.map((c) => <li key={c.id}><Link href={`/sick-bay/admissions/${c.id}`} className="font-medium underline underline-offset-2">{c.name}</Link> <span className="text-muted">· {c.reason}</span></li>)}
          </ul>
        </section>
      ) : null}

      {board.wards.length === 0 ? <p className="rounded-card bg-surface px-5 py-12 text-center text-sm text-muted shadow-card">No wards or beds are set up yet. Add them in the master lists.</p> : null}
      {board.wards.map((w) => (
        <section key={w.id} aria-labelledby={`w-${w.id}`} className="space-y-3">
          <h2 id={`w-${w.id}`} className="font-display text-lg font-semibold">{w.name} <span className="text-sm font-normal text-muted">{w.gender === 'mixed' ? '' : `· ${w.gender}`}</span></h2>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {w.beds.map((b) => (
              <li key={b.id} className={`rounded-card p-4 shadow-card ${b.occupant ? 'bg-surface' : 'bg-surface-2'}`}>
                <p className="flex items-center gap-2 text-sm font-semibold"><BedDouble className="h-4 w-4 text-muted" aria-hidden="true" /> {b.label}</p>
                {b.occupant ? (
                  <div className="mt-2 space-y-1 text-sm">
                    <Link href={`/sick-bay/admissions/${b.occupant.id}`} className="font-medium hover:text-brand-text">{b.occupant.name}</Link>
                    <p className="text-xs text-muted">{b.occupant.group} · {lengthLabel(b.occupant.hours)}</p>
                    <p className="line-clamp-2 text-xs text-muted">{b.occupant.reason}</p>
                    <p className={`flex items-center gap-1 text-xs ${b.occupant.overdue ? 'font-semibold text-danger' : 'text-muted'}`}><Clock className="h-3 w-3" aria-hidden="true" /> {b.occupant.due ? `${b.occupant.overdue ? 'Observation overdue since' : 'Next observation'} ${formatTime(b.occupant.due, tz)}` : ''}</p>
                    {b.occupant.longStay ? <p className="text-xs font-semibold text-warning">Long stay</p> : null}
                  </div>
                ) : <p className="mt-2 text-sm text-muted">Free</p>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
