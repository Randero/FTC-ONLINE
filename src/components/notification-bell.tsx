'use client';

import { Bell, BellRing } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { markAllRead, markRead } from '@/lib/notifications/actions';

export interface BellItem {
  id: number;
  title: string;
  body: string | null;
  href: string | null;
  read: boolean;
  urgent: boolean;
  when: string;
  sender: string | null;
}

/** The bell in the top bar: the unread count, and the latest few alerts. */
export function NotificationBell({ unread, urgentUnread, items }: { unread: number; urgentUnread: number; items: BellItem[] }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', away);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  const go = (item: BellItem) =>
    start(async () => {
      if (!item.read) await markRead(item.id);
      setOpen(false);
      router.push(item.href ?? '/notifications');
    });

  const Icon = urgentUnread > 0 ? BellRing : Bell;

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={unread ? `${unread} unread alerts` : 'Alerts'}
        aria-expanded={open}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl text-white/85 transition hover:bg-white/15 hover:text-white focus-visible:outline-2 focus-visible:outline-white"
      >
        <Icon className={`h-[18px] w-[18px] ${urgentUnread > 0 ? 'animate-pulse' : ''}`} aria-hidden="true" />
        {unread > 0 ? (
          <span className={`absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white/40 ${urgentUnread > 0 ? 'bg-danger' : 'bg-brand-700'}`}>
            {unread > 99 ? '99+' : unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute right-0 top-11 z-30 w-[22rem] max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl border border-line bg-surface text-ink shadow-pop">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="font-display text-sm font-semibold">Alerts</p>
            {unread > 0 ? (
              <button type="button" disabled={pending} onClick={() => start(async () => { await markAllRead(); })} className="text-xs font-semibold text-brand-text hover:underline disabled:opacity-50">
                Mark all read
              </button>
            ) : null}
          </div>
          <ul className="max-h-[22rem] divide-y divide-line overflow-y-auto scroll-thin">
            {items.length === 0 ? <li className="px-4 py-8 text-center text-sm text-muted">Nothing yet. New alerts will appear here.</li> : null}
            {items.map((item) => (
              <li key={item.id}>
                <button type="button" onClick={() => go(item)} className={`flex w-full gap-3 px-4 py-3 text-left transition hover:bg-nav-hover ${item.read ? '' : 'bg-nav-active/40'}`}>
                  <span aria-hidden="true" className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${item.read ? 'bg-transparent' : item.urgent ? 'bg-danger' : 'bg-brand-500'}`} />
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate text-sm ${item.read ? 'font-medium' : 'font-semibold'}`}>
                      {item.urgent ? <span className="mr-1.5 rounded bg-danger-soft px-1.5 py-0.5 text-[10px] font-bold uppercase text-danger">Urgent</span> : null}
                      {item.title}
                    </span>
                    {item.body ? <span className="mt-0.5 line-clamp-2 block text-xs text-muted">{item.body}</span> : null}
                    <span className="mt-1 block text-[11px] text-subtle">{item.sender ? `${item.sender} · ` : ''}{item.when}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between gap-2 border-t border-line bg-surface-2 px-4 py-2.5 text-xs font-semibold text-brand-text">
            <Link href="/notifications" onClick={() => setOpen(false)} className="hover:underline">All alerts</Link>
            <Link href="/notifications/compose" onClick={() => setOpen(false)} className="hover:underline">Send a message</Link>
            <Link href="/account/notifications" onClick={() => setOpen(false)} className="hover:underline">Alert settings</Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
