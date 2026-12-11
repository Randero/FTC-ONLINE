import { BedDouble, Clock, FileText } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requirePermission } from '@/lib/auth/session';
import { EXCUSE_TYPES } from '@/lib/domain/excuse-slips/rules';
import { NOTICE_WINDOWS, noticeScope, OUTCOME_TONES, parseWindow, windowStart } from '@/lib/domain/notices/rules';
import { outcomeLabel } from '@/lib/domain/visits/rules';
import { env } from '@/lib/env';
import { inSickBay, noticesFor, scopeName } from '@/lib/notices/queries';
import { getTerms } from '@/lib/terminology';
import { todayIso } from '@/lib/time';

export const metadata: Metadata = { title: 'Notices' };

const when = (iso: string, tz: string) => new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso));

export default async function NoticesPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const session = await requirePermission('notices.view');
  const terms = await getTerms(session.user.schoolId);
  if (!terms.features.notices) notFound();
  const days = parseWindow((await searchParams).days);
  const today = todayIso();
  const scope = noticeScope(session.user);
  const [notices, sickBay, name] = await Promise.all([noticesFor(session.user.schoolId, scope, windowStart(today, days), today, terms), inSickBay(session.user.schoolId, scope, terms), scopeName(scope)]);
  const tz = env().CLINIC_TIMEZONE;
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">{terms.t('{Group} notices')}</h1>
        <p className="mt-1 text-sm text-muted">Who from {name ?? `all ${terms.many('group').toLowerCase()}`} was seen at the clinic. Only how it ended is shown, never a diagnosis or clinical notes.</p>
      </div>
      <nav aria-label="Period" className="flex flex-wrap gap-2 text-sm">
        {(Object.entries(NOTICE_WINDOWS) as [string, string][]).map(([d, label]) => (
          <Link key={d} href={`/notices?days=${d}`} aria-current={Number(d) === days ? 'page' : undefined} className={`rounded-full px-3.5 py-1.5 font-medium transition ${Number(d) === days ? 'bg-brand-600 text-white' : 'bg-surface text-muted shadow-card hover:text-ink'}`}>{label}</Link>
        ))}
      </nav>

      {sickBay.length > 0 ? (
        <section aria-labelledby="sb-title" className="rounded-card bg-surface p-5 shadow-card">
          <h2 id="sb-title" className="flex items-center gap-2 font-display text-base font-semibold"><BedDouble className="h-5 w-5 text-brand-text" aria-hidden="true" /> Currently in the sick bay <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs">{sickBay.length}</span></h2>
          <ul className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {sickBay.map((a) => (
              <li key={a.id} className="rounded-xl bg-surface-2 px-4 py-3 text-sm"><span className="font-medium">{a.name}</span><span className="block text-xs text-muted">{a.group} · since {when(a.admittedAt, tz)}</span></li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="rounded-card bg-surface shadow-card">
        {notices.length === 0 ? (
          <p className="px-5 py-12 text-center text-sm text-muted">No one from your list has been seen at the clinic in this period.</p>
        ) : (
          <ul className="divide-y divide-line">
            {notices.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
                <div className="min-w-[14rem] flex-1"><p className="font-medium">{v.name}</p><p className="text-xs text-muted">{v.group}</p></div>
                <p className="flex items-center gap-1.5 text-sm text-muted"><Clock className="h-4 w-4" aria-hidden="true" /> Seen {when(v.arrivedAt, tz)}</p>
                {v.outcome ? <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${OUTCOME_TONES[v.outcome] ?? 'bg-surface-2 text-muted'}`}>{outcomeLabel(terms, v.outcome)}</span> : null}
                {v.slip ? <span className="inline-flex items-center gap-1 rounded-full bg-warning-soft px-2.5 py-0.5 text-xs font-semibold text-warning"><FileText className="h-3 w-3" aria-hidden="true" /> Excused: {EXCUSE_TYPES[v.slip.type as keyof typeof EXCUSE_TYPES] ?? v.slip.type} until {v.slip.toDate}</span> : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
