import { LogOut } from 'lucide-react';
import Link from 'next/link';
import { BrandMark } from '@/components/brand-mark';
import { MobileNav } from '@/components/mobile-nav';
import { NotificationBell } from '@/components/notification-bell';
import { TermsProvider } from '@/components/terms-provider';
import { SidebarNav } from '@/components/sidebar-nav';
import { ThemeToggle } from '@/components/theme-toggle';
import { requireSession } from '@/lib/auth/session';
import { getBranding } from '@/lib/branding';
import { env } from '@/lib/env';
import { menuFor, onlyBuilt } from '@/lib/menu';
import { getBell } from '@/lib/notifications/queries';
import { formatDateTime } from '@/lib/time';
import { signOut } from '../(auth)/login/actions';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [session, brand] = await Promise.all([requireSession(), getBranding()]);
  const entries = onlyBuilt(menuFor(session.permissions, brand.terms));
  const bell = await getBell(session.user.id).catch(() => ({ unread: 0, urgentUnread: 0, latest: [] }));
  const tz = env().CLINIC_TIMEZONE;
  const bellItems = bell.latest.map((a) => ({ id: a.id, title: a.title, body: a.body, href: a.href, read: a.read, urgent: a.priority === 'urgent', when: formatDateTime(a.createdAt, tz), sender: a.sender }));

  return (
    <TermsProvider vocabulary={brand.terms.vocab}>
    <div className="min-h-dvh bg-page text-ink lg:grid lg:grid-cols-[17rem_1fr] print:block print:bg-white">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-brand-600 focus:px-3 focus:py-2 focus:text-white">
        Skip to content
      </a>
      <aside className="hidden print:hidden border-r border-sidebar-line bg-sidebar lg:block">
        <div className="sticky top-0 flex h-dvh flex-col">
          <div className="flex items-center gap-3 px-5 py-5">
            <BrandMark className="h-10 w-10 shrink-0" title={brand.systemName} />
            <div className="min-w-0">
              <p className="truncate font-display text-[15px] font-semibold leading-tight">{brand.systemName}</p>
              <p className="truncate text-xs text-muted">{brand.organisationName}</p>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto px-3 pb-6">
            <SidebarNav entries={entries} />
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="topbar print:hidden sticky top-0 z-20 flex h-14 items-center justify-between gap-3 px-4 text-white sm:px-6">
          <div className="flex items-center gap-2 lg:hidden">
            <MobileNav entries={entries} title={brand.systemName} subtitle={brand.organisationName} logo={<BrandMark className="h-10 w-10 shrink-0" title={brand.systemName} />} />
            <BrandMark className="h-8 w-8" title={brand.systemName} />
            <span className="font-display text-sm font-semibold text-white">{brand.systemName}</span>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <NotificationBell unread={bell.unread} urgentUnread={bell.urgentUnread} items={bellItems} />
            <ThemeToggle />
            <Link href="/account" title="My account and activity" className="hidden rounded-lg px-2 py-1 text-right transition hover:bg-white/15 sm:block">
              <p className="text-sm font-medium leading-tight">{session.user.name}</p>
              <p className="text-xs text-white/75">{session.role?.name ?? 'No role'}</p>
            </Link>
            <form action={signOut}>
              <button
                type="submit"
                aria-label="Sign out"
                title="Sign out"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-white/85 transition hover:bg-white/15 hover:text-white focus-visible:outline-2 focus-visible:outline-white"
              >
                <LogOut className="h-[18px] w-[18px]" aria-hidden="true" />
              </button>
            </form>
          </div>
        </header>
        <main id="main" className="flex-1 px-4 py-6 sm:px-6 lg:px-8 print:p-0">
          {children}
        </main>
        <footer className="border-t border-line px-6 py-3 text-xs text-subtle print:hidden">{brand.confidentialityNotice}</footer>
      </div>
    </div>
    </TermsProvider>
  );
}
