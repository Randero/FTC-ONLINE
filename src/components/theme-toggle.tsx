'use client';

import { Moon, Sun } from 'lucide-react';
import { useCallback } from 'react';

/** Switches between dark and light and remembers the choice in this browser. */
export function ThemeToggle() {
  const toggle = useCallback(() => {
    const next = document.documentElement.classList.contains('dark') ? 'light' : 'dark';
    document.documentElement.classList.toggle('dark', next === 'dark');
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem('clinic-theme', next);
    } catch {
      // private mode: the choice just is not remembered
    }
  }, []);

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Switch between dark and light theme"
      className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-muted transition hover:bg-surface-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-brand-400"
    >
      <Sun className="hidden h-[18px] w-[18px] dark:block" aria-hidden="true" />
      <Moon className="h-[18px] w-[18px] dark:hidden" aria-hidden="true" />
    </button>
  );
}
