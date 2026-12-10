import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonClass } from '@/components/ui/button';
import { requireSession } from '@/lib/auth/session';
import { env } from '@/lib/env';
import { KIND_INFO, isKind } from '@/lib/domain/notifications/rules';
import { markAllRead, markRead } from '@/lib/notifications/actions';
import { listAlerts } from '@/lib/notifications/queries';
import { formatDateTime } from '@/lib/time';

export const metadata: Metadata = { title: 'Alerts' };

export default async function AlertsPage() {
  const session = await requireSession();
  const rows = await listAlerts(session.user.id, { limit: 100 });
  const tz = env().CLINIC_TIMEZONE;
  const unread = rows.filter((r) => !r.read).length;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Alerts</h1>
          <p className="mt-1 text-sm text-muted">{unread ? `${unread} unread` : 'You are up to date.'} Newest first.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/account/notifications" className={buttonClass('secondary')}>Alert settings</Link>
          <Link href="/notifications/compose" className={buttonClass('primary')}>Send a message</Link>
        </div>
      </div>

      {unread > 0 ? (
        <form action={markAllRead}>
          <button type="submit" className="text-sm font-semibold text-brand-text hover:underline">Mark all as read</button>
        </form>
      ) : null}

      <ul className="divide-y divide-line overflow-hidden rounded-card bg-surface shadow-card">
        {rows.length === 0 ? <li className="px-5 py-12 text-center text-sm text-muted">No alerts yet.</li> : null}
        {rows.map((r) => (
          <li key={r.id} className={`flex items-start gap-4 px-5 py-4 ${r.read ? '' : 'bg-nav-active/30'}`}>
            <span aria-hidden="true" className={`mt-2 h-2 w-2 shrink-0 rounded-full ${r.read ? 'bg-line-strong' : r.priority === 'urgent' ? 'bg-danger' : 'bg-brand-500'}`} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">
                {r.priority === 'urgent' ? <span className="mr-2 rounded bg-danger-soft px-1.5 py-0.5 text-[10px] font-bold uppercase text-danger">Urgent</span> : null}
                {r.title}
              </p>
              {r.body ? <p className="mt-1 whitespace-pre-line text-sm text-muted">{r.body}</p> : null}
              <p className="mt-2 text-xs text-subtle">
                {isKind(r.kind) ? KIND_INFO[r.kind].label : r.kind}
                {r.sender ? ` · from ${r.sender}` : ''} · {formatDateTime(r.createdAt, tz)}
                {r.emailStatus === 'sent' ? ' · emailed' : r.emailStatus === 'failed' ? ' · email failed' : ''}
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1.5 text-xs font-semibold">
              {r.href ? <Link href={r.href} className="text-brand-text hover:underline">Open</Link> : null}
              {!r.read ? (
                <form action={markRead.bind(null, r.id)}>
                  <button type="submit" className="text-muted hover:text-ink hover:underline">Mark read</button>
                </form>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
