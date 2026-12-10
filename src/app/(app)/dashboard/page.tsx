import { ArrowDownRight, ArrowUpRight, Bell, BellRing, CalendarClock, ClipboardPlus, Siren, Stethoscope, Timer, UserPlus, Users } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { DailyBars, Doughnut, HorizontalBars, Sparkline } from '@/components/charts';
import { PriorityBadge, StatusBadge } from '@/components/ui/badge';
import { can, requirePermission } from '@/lib/auth/session';
import { getBranding } from '@/lib/branding';
import { getDashboardStats, getLiveQueue } from '@/lib/dashboard/stats';
import { env } from '@/lib/env';
import { buildAttention } from '@/lib/domain/dashboard/attention';
import { labCounts } from '@/lib/laboratory/queries';
import { pharmacyAlertCounts } from '@/lib/pharmacy/queries';
import { waitingPrescriptionCount } from '@/lib/pharmacy/rx-queries';
import { getBell, listAlerts } from '@/lib/notifications/queries';
import { formatDateTime, formatTime, todayIso } from '@/lib/time';

export const metadata: Metadata = { title: 'Dashboard' };

const greeting = (hour: number) => (hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening');

function Card({ title, subtitle, action, children, className = '' }: { title: string; subtitle?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-card bg-surface p-5 shadow-card ${className}`}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold">{title}</h2>
          {subtitle ? <p className="mt-0.5 text-xs text-muted">{subtitle}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

const TONES = {
  brand: { chip: 'bg-brand-500/12 text-brand-600', bar: 'from-brand-500 to-sky-400', line: 'text-brand-500' },
  amber: { chip: 'bg-warning-soft text-warning', bar: 'from-amber-500 to-yellow-300', line: 'text-warning' },
  violet: { chip: 'bg-violet-soft text-violet', bar: 'from-violet-500 to-fuchsia-300', line: 'text-violet' },
  green: { chip: 'bg-success-soft text-success', bar: 'from-emerald-500 to-teal-300', line: 'text-success' },
  red: { chip: 'bg-danger-soft text-danger', bar: 'from-red-500 to-rose-300', line: 'text-danger' },
  sky: { chip: 'bg-info-soft text-info', bar: 'from-sky-500 to-cyan-300', line: 'text-info' },
} as const;

function Stat({ label, value, hint, tone, icon: Icon, href, spark }: { label: string; value: string | number; hint?: string; tone: keyof typeof TONES; icon: typeof Users; href?: string; spark?: number[] }) {
  const t = TONES[tone];
  const body = (
    <div className="group relative h-full overflow-hidden rounded-card bg-surface p-5 shadow-card transition hover:-translate-y-0.5 hover:shadow-pop">
      <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${t.bar}`} aria-hidden="true" />
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
          <p className="mt-2 font-display text-3xl font-semibold tabular-nums tracking-tight">{value}</p>
        </div>
        <span className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${t.chip}`}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
      </div>
      <div className="mt-3 flex items-end justify-between gap-3">
        <p className="text-xs text-muted">{hint}</p>
        {spark ? <Sparkline values={spark} className={t.line} /> : null}
      </div>
    </div>
  );
  return href ? <Link href={href} className="block h-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-400 rounded-card">{body}</Link> : body;
}

export default async function DashboardPage() {
  const session = await requirePermission('dashboard.view');
  const brand = await getBranding();
  const terms = brand.terms;
  const tz = env().CLINIC_TIMEZONE;
  const seesVisits = can(session, 'visits.view');

  const seesLab = can(session, 'lab.view') && terms.features.laboratory;
  const seesPharmacy = can(session, 'pharmacy.view') && terms.features.pharmacy;
  const seesRx = can(session, 'pharmacy.dispense') && terms.features.pharmacy;
  const [stats, queue, alerts, bell, lab, stock, rxWaiting] = await Promise.all([
    seesVisits ? getDashboardStats(session.user.schoolId, tz) : null,
    seesVisits ? getLiveQueue(session.user.schoolId) : [],
    listAlerts(session.user.id, { limit: 5 }),
    getBell(session.user.id),
    seesLab ? labCounts(session.user.schoolId) : null,
    seesPharmacy ? pharmacyAlertCounts(session.user.schoolId, todayIso(new Date(), tz)) : null,
    seesRx ? waitingPrescriptionCount(session.user.schoolId) : null,
  ]);
  const attention = buildAttention({
    emergenciesOpen: stats?.emergenciesOpen ?? 0,
    longWaiting: stats?.longWaiting ?? 0,
    longWaitMinutes: 30,
    followUpsOverdue: stats?.followUpsOverdue ?? 0,
    urgentAlertsUnread: bell.urgentUnread,
    alertsUnread: bell.unread,
    labOpen: lab?.open ?? null,
    labUrgentOpen: lab?.urgentOpen ?? 0,
    lowStock: stock?.lowStock ?? null,
    expiringSoon: stock?.expiringSoon ?? null,
    rxWaiting,
  });

  const now = new Date();
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', hourCycle: 'h23' }).format(now));
  const dateLabel = new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(now);
  const firstName = session.user.name.split(' ')[0];
  const dayLabels = stats ? stats.daily.map((d) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${d.day}T00:00:00Z`))) : [];
  const total14 = stats ? stats.daily.reduce((s, d) => s + d.total, 0) : 0;
  const change = stats && stats.previousTotal > 0 ? Math.round(((total14 - stats.previousTotal) / stats.previousTotal) * 100) : null;
  const spark = stats?.daily.map((d) => d.total);
  const unreadAlerts = alerts.filter((a) => !a.read).length;
  const today = todayIso(now, tz);

  const priorityOrder = ['emergency', 'urgent', 'routine'] as const;
  const priorityStyle = { emergency: { label: 'Emergency', dot: 'bg-danger', color: '#dc2626' }, urgent: { label: 'Urgent', dot: 'bg-warning', color: '#f59e0b' }, routine: { label: 'Routine', dot: 'bg-brand-500', color: '#2a78d6' } };
  const slices = stats
    ? priorityOrder.map((p) => ({ label: priorityStyle[p].label, value: stats.byPriority.find((x) => x.priority === p)?.total ?? 0, dot: priorityStyle[p].dot, color: priorityStyle[p].color }))
    : [];
  const sliceTotal = slices.reduce((s, x) => s + x.value, 0);

  return (
    <div className="space-y-6">
      {/* greeting and the quick actions */}
      <section className="relative overflow-hidden rounded-card bg-gradient-to-br from-[#1b5fb8] via-[#2f86e6] to-[#5cc0f7] p-6 text-white shadow-pop sm:p-8">
        <div className="pointer-events-none absolute -right-10 -top-16 h-64 w-64 rounded-full bg-white/15 blur-2xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-24 right-24 h-56 w-56 rounded-full bg-sky-200/20 blur-3xl" aria-hidden="true" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/75">{dateLabel}</p>
            <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">
              {greeting(hour)}, {firstName}
            </h1>
            <p className="mt-2 max-w-xl text-sm text-white/85">
              {stats
                ? stats.waiting + stats.withClinician === 0
                  ? `The queue is clear. ${stats.seenToday} ${stats.seenToday === 1 ? 'visit' : 'visits'} completed today.`
                  : `${stats.waiting} waiting and ${stats.withClinician} with a clinician right now.`
                : `Signed in as ${session.role?.name ?? 'staff'}.`}
              {unreadAlerts > 0 ? ` You have ${unreadAlerts} unread ${unreadAlerts === 1 ? 'alert' : 'alerts'}.` : ''}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {can(session, 'visits.create') ? (
              <Link href="/clinic/visits/new" className="inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-[#14498f] shadow-lg transition hover:bg-sky-50">
                <ClipboardPlus className="h-4 w-4" aria-hidden="true" /> Sign in a {terms.t('{person}')}
              </Link>
            ) : null}
            {can(session, 'patients.create') ? (
              <Link href="/patients/new" className="inline-flex h-10 items-center gap-2 rounded-xl bg-white/15 px-4 text-sm font-semibold ring-1 ring-white/40 backdrop-blur transition hover:bg-white/25">
                <UserPlus className="h-4 w-4" aria-hidden="true" /> Register
              </Link>
            ) : null}
            {seesVisits ? (
              <Link href="/clinic/queue" className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-amber-300 to-orange-300 px-4 text-sm font-bold text-amber-950 shadow-lg shadow-amber-900/20 transition hover:from-amber-200 hover:to-orange-200">
                <Stethoscope className="h-4 w-4" aria-hidden="true" /> Open the queue
                {stats && stats.waiting + stats.withClinician > 0 ? <span className="rounded-full bg-amber-950/85 px-2 py-0.5 text-xs font-bold text-amber-100">{stats.waiting + stats.withClinician}</span> : null}
              </Link>
            ) : null}
          </div>
        </div>
      </section>

      {attention.length > 0 ? (
        <section aria-labelledby="attention-title" className="rounded-card border border-amber-400/40 bg-gradient-to-r from-amber-400/10 to-orange-400/5 p-5 shadow-card">
          <h2 id="attention-title" className="mb-3 flex items-center gap-2 font-display text-base font-semibold"><BellRing className="h-4 w-4 text-warning" aria-hidden="true" /> Needs your attention</h2>
          <ul className="grid gap-2 md:grid-cols-2">
            {attention.map((a) => (
              <li key={a.key}>
                <Link href={a.href} className="flex items-center gap-3 rounded-xl bg-surface px-4 py-3 text-sm font-medium shadow-card transition hover:-translate-y-0.5 hover:shadow-pop">
                  <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${a.tone === 'high' ? 'animate-pulse bg-danger' : a.tone === 'medium' ? 'bg-warning' : 'bg-brand-500'}`} />
                  {a.text}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {stats ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
            <Stat label="Waiting" value={stats.waiting} hint="Not yet seen" tone="amber" icon={Timer} href="/clinic/queue" />
            <Stat label="With clinician" value={stats.withClinician} hint="Being seen now" tone="violet" icon={Stethoscope} href="/clinic/queue" />
            <Stat label="Arrived today" value={stats.arrivedToday} hint={`${stats.seenToday} completed`} tone="brand" icon={Users} spark={spark} />
            <Stat label="Emergencies today" value={stats.emergenciesToday} hint={stats.emergenciesToday ? 'Signed in as emergency' : 'None so far'} tone="red" icon={Siren} href="/clinic/visits" />
            <Stat label="Follow-ups due" value={stats.followUpsDue} hint="Due today or overdue" tone="sky" icon={CalendarClock} href="/clinic/follow-ups?show=overdue" />
            <Stat label={`${terms.t('{Persons}')} on register`} value={stats.patientsTotal} hint={stats.avgWaitMinutes === null ? 'Active records' : `Average wait ${stats.avgWaitMinutes} min`} tone="green" icon={Users} href="/patients" />
          </div>

          <div className="grid gap-6 xl:grid-cols-3">
            <Card
              title="Visits, last 14 days"
              subtitle={`${total14} ${total14 === 1 ? 'visit' : 'visits'} in total`}
              className="xl:col-span-2"
              action={
                change !== null ? (
                  <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${change > 0 ? 'bg-warning-soft text-warning' : 'bg-success-soft text-success'}`}>
                    {change > 0 ? <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" /> : <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />}
                    {change > 0 ? '+' : ''}
                    {change}% on the 14 days before
                  </span>
                ) : null
              }
            >
              {total14 === 0 ? <p className="py-12 text-center text-sm text-muted">No visits in the last 14 days yet. The chart fills as {terms.t('{persons}')} are signed in.</p> : <DailyBars data={stats.daily} labels={dayLabels} />}
            </Card>

            <Card title="How urgent" subtitle="Last 30 days">
              <Doughnut slices={slices} centre={String(sliceTotal)} caption={sliceTotal === 1 ? 'visit' : 'visits'} />
            </Card>
          </div>

          <div className="grid gap-6 xl:grid-cols-3">
            <Card title="Live queue" subtitle="Most urgent first" action={<Link href="/clinic/queue" className="text-xs font-semibold text-brand-text hover:underline">Open queue</Link>}>
              {queue.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted">No one is waiting.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {queue.map((v) => (
                    <li key={v.id}>
                      <Link href={`/clinic/visits/${v.id}`} className="flex items-center gap-3 py-3 transition hover:bg-nav-hover">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">{v.firstName} {v.lastName}</span>
                          <span className="block truncate text-xs text-muted">{v.restricted ? 'Details restricted' : v.complaint} · {formatTime(v.arrivedAt, tz)}</span>
                        </span>
                        <span className="flex flex-col items-end gap-1">
                          <PriorityBadge priority={v.priority} />
                          <StatusBadge status={v.status} />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card title="Most common reasons" subtitle="Last 30 days">
              <HorizontalBars rows={stats.topComplaints} empty="Reasons will show here once visits are recorded." />
            </Card>

            <Card title={`By ${terms.t('{group}')}`} subtitle="Visits in the last 30 days">
              <HorizontalBars rows={stats.byGroup} empty={`Visits grouped by ${terms.t('{group}')} will show here.`} />
            </Card>
          </div>
        </>
      ) : (
        <p className="rounded-card bg-surface p-6 text-sm text-muted shadow-card">Your account does not include the visit queue. Use the menu to open the parts you work with.</p>
      )}

      <Card
        title="Your alerts"
        subtitle={unreadAlerts ? `${unreadAlerts} unread` : 'You are up to date'}
        action={
          <div className="flex gap-3 text-xs font-semibold text-brand-text">
            <Link href="/notifications" className="hover:underline">All alerts</Link>
            <Link href="/notifications/compose" className="hover:underline">Send a message</Link>
          </div>
        }
      >
        {alerts.length === 0 ? (
          <p className="flex items-center justify-center gap-2 py-6 text-sm text-muted"><Bell className="h-4 w-4" aria-hidden="true" /> Nothing yet. Alerts from colleagues and the system appear here.</p>
        ) : (
          <ul className="divide-y divide-line">
            {alerts.map((a) => (
              <li key={a.id}>
                <Link href={a.href ?? '/notifications'} className="flex items-start gap-3 py-3 transition hover:bg-nav-hover">
                  <span aria-hidden="true" className={`mt-2 h-2 w-2 shrink-0 rounded-full ${a.read ? 'bg-line-strong' : a.priority === 'urgent' ? 'bg-danger' : 'bg-brand-500'}`} />
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate text-sm ${a.read ? 'font-medium' : 'font-semibold'}`}>{a.title}</span>
                    {a.body ? <span className="block truncate text-xs text-muted">{a.body}</span> : null}
                  </span>
                  <span className="shrink-0 text-xs text-subtle">{formatDateTime(a.createdAt, tz)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <p className="sr-only">Figures use the clinic&rsquo;s own clock. Today is {today}.</p>
    </div>
  );
}
