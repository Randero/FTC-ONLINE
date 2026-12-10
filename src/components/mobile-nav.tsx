'use client';

import { Menu, X } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { SidebarNav } from '@/components/sidebar-nav';
import type { MenuEntry } from '@/lib/menu';

/** The menu on small screens: a button in the top bar that slides the sidebar in. Closes when a page is chosen. */
export function MobileNav({ entries, title, subtitle, logo }: { entries: MenuEntry[]; title: string; subtitle: string; logo: React.ReactNode }) {
  const pathname = usePathname();
  // open for one page only: moving to another page closes it without any effect
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpenOn(null);
    document.addEventListener('keydown', esc);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', esc);
      document.body.style.overflow = '';
    };
  }, [open]);

  return (
    <div className="lg:hidden print:hidden">
      <button
        type="button"
        onClick={() => setOpenOn(pathname)}
        aria-label="Open the menu"
        aria-expanded={open}
        className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-white/90 transition hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
      >
        <Menu className="h-5 w-5" aria-hidden="true" />
      </button>
      {open ? (
        <div className="fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" aria-label="Close the menu" onClick={() => setOpenOn(null)} className="absolute inset-0 bg-slate-950/50 backdrop-blur-[2px]" />
          <div className="absolute inset-y-0 left-0 flex w-[19rem] max-w-[85vw] flex-col border-r border-sidebar-line bg-sidebar text-ink shadow-pop">
            <div className="flex items-center gap-3 px-5 py-5">
              {logo}
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-[15px] font-semibold leading-tight">{title}</p>
                <p className="truncate text-xs text-muted">{subtitle}</p>
              </div>
              <button type="button" onClick={() => setOpenOn(null)} aria-label="Close the menu" className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-muted hover:bg-nav-hover hover:text-ink">
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 pb-6">
              <SidebarNav entries={entries} />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
