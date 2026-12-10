import type { ExpiryState, StockLevel } from '@/lib/domain/pharmacy/stock';

const LEVEL: Record<StockLevel, { text: string; cls: string }> = {
  out: { text: 'Out of stock', cls: 'bg-warning-soft text-warning' },
  low: { text: 'Low', cls: 'bg-amber-400/20 text-amber-700 dark:text-amber-300' },
  ok: { text: 'In stock', cls: 'bg-success-soft text-success' },
};
export function LevelBadge({ level }: { level: StockLevel }) {
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${LEVEL[level].cls}`}>{LEVEL[level].text}</span>;
}

const EXPIRY: Record<ExpiryState, { text: string; cls: string } | null> = {
  none: null,
  ok: null,
  expired: { text: 'Expired', cls: 'bg-danger-soft text-danger' },
  soon30: { text: 'Under 30 days', cls: 'bg-warning-soft text-warning' },
  soon60: { text: 'Under 60 days', cls: 'bg-amber-400/20 text-amber-700 dark:text-amber-300' },
  soon90: { text: 'Under 90 days', cls: 'bg-surface-2 text-muted' },
};
export function ExpiryBadge({ state }: { state: ExpiryState }) {
  const e = EXPIRY[state];
  return e ? <span className={`ml-2 inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${e.cls}`}>{e.text}</span> : null;
}
