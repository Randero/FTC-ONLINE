'use client';

import { ChevronDown } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { Icon } from '@/components/icon';
import type { MenuEntry, MenuLeaf } from '@/lib/menu';

function isActive(pathname: string, item: { href: string; match?: readonly string[] }): boolean {
  const prefixes = [item.href, ...(item.match ?? [])];
  return prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/** Picks the single best leaf so "/patients" does not stay highlighted while on "/patients/new". */
function bestLeaf(pathname: string, leaves: readonly MenuLeaf[]): string | null {
  let best: MenuLeaf | null = null;
  for (const leaf of leaves) {
    if (isActive(pathname, leaf) && (!best || leaf.href.length > best.href.length)) best = leaf;
  }
  return best?.href ?? null;
}

const linkBase = 'relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-brand-400';
/** The open item: a see-through blue, darker than the tinted bar behind it, with a bright edge. */
const activeClass = 'bg-nav-active font-semibold text-brand-text shadow-[inset_0_0_0_1px_rgb(31_101_189/0.18)] before:absolute before:left-0 before:top-2 before:bottom-2 before:w-[3px] before:rounded-full before:bg-brand-500';
const idleClass = 'text-muted hover:bg-nav-hover hover:text-ink';

export function SidebarNav({ entries }: { entries: MenuEntry[] }) {
  const pathname = usePathname();
  const allLeaves = entries.flatMap((e) => ('children' in e ? e.children : [e as MenuLeaf]));
  const currentHref = bestLeaf(pathname, allLeaves);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  return (
    <nav aria-label="Main" className="space-y-1">
      {entries.map((entry) => {
        if (!('children' in entry)) {
          const active = entry.href === currentHref;
          return (
            <Link key={entry.href} href={entry.href} aria-current={active ? 'page' : undefined} className={`${linkBase} ${active ? activeClass : idleClass}`}>
              <Icon name={entry.icon} className="h-[18px] w-[18px]" />
              {entry.label}
            </Link>
          );
        }
        const containsCurrent = entry.children.some((c) => c.href === currentHref);
        const open = openGroups[entry.label] ?? containsCurrent;
        return (
          <div key={entry.label}>
            <button
              type="button"
              onClick={() => setOpenGroups((s) => ({ ...s, [entry.label]: !open }))}
              aria-expanded={open}
              className={`${linkBase} w-full ${containsCurrent ? 'font-semibold text-ink' : idleClass}`}
            >
              <Icon name={entry.icon} className="h-[18px] w-[18px]" />
              <span className="flex-1 text-left">{entry.label}</span>
              <ChevronDown aria-hidden="true" className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>
            {open ? (
              <ul className="ml-[22px] mt-1 space-y-0.5 border-l border-sidebar-line pl-3">
                {entry.children.map((child) => {
                  const active = child.href === currentHref;
                  return (
                    <li key={child.href}>
                      <Link href={child.href} aria-current={active ? 'page' : undefined} className={`block rounded-lg px-3 py-1.5 text-sm transition ${active ? 'bg-nav-active font-semibold text-brand-text' : 'text-muted hover:bg-nav-hover hover:text-ink'}`}>
                        {child.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>
        );
      })}
    </nav>
  );
}
