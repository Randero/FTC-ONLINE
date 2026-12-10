import { Bell, History, KeyRound } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { requireSession } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'My account' };

const LINKS = [
  { href: '/account/activity', label: 'My activity', text: 'What you have done in the system. Only you and the administrator can see it.', Icon: History },
  { href: '/account/notifications', label: 'Alert settings', text: 'Choose which alerts reach you, by bell or email, and when to be left alone.', Icon: Bell },
  { href: '/account/password', label: 'Change password', text: 'Pick a new password for signing in.', Icon: KeyRound },
] as const;

export default async function AccountPage() {
  const session = await requireSession();
  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">My account</h1>
        <p className="mt-1 text-sm text-muted">{session.user.name} · {session.role?.name ?? 'No role'} · {session.user.email}</p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {LINKS.map(({ href, label, text, Icon }) => (
          <li key={href}>
            <Link href={href} className="flex h-full gap-4 rounded-card bg-surface p-5 shadow-card transition hover:-translate-y-0.5 hover:shadow-pop">
              <Icon className="mt-0.5 h-5 w-5 shrink-0 text-brand-text" aria-hidden="true" />
              <span>
                <span className="block font-semibold">{label}</span>
                <span className="mt-1 block text-sm text-muted">{text}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
