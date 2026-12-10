/** Small chart pieces drawn in plain SVG and HTML: no chart library, so they render on the server and cost nothing to load. */

export function DailyBars({ data, labels }: { data: { day: string; total: number }[]; labels: string[] }) {
  const max = Math.max(1, ...data.map((d) => d.total));
  const W = 560;
  const H = 180;
  const padX = 8;
  const base = H - 24;
  const top = 18;
  const slot = (W - padX * 2) / data.length;
  const bar = Math.min(26, slot * 0.62);
  const summary = data.map((d, i) => `${labels[i]}: ${d.total}`).join(', ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Visits per day. ${summary}`}>
      <defs>
        <linearGradient id="bars" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4fb0f2" />
          <stop offset="1" stopColor="#1f65bd" />
        </linearGradient>
      </defs>
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <line key={f} x1={padX} x2={W - padX} y1={base - (base - top) * f} y2={base - (base - top) * f} className="stroke-line" strokeDasharray="3 5" />
      ))}
      <line x1={padX} x2={W - padX} y1={base} y2={base} className="stroke-line-strong" />
      {data.map((d, i) => {
        const h = d.total === 0 ? 0 : Math.max(4, ((base - top) * d.total) / max);
        const x = padX + slot * i + (slot - bar) / 2;
        const last = i === data.length - 1;
        return (
          <g key={d.day}>
            <title>{`${labels[i]}: ${d.total} ${d.total === 1 ? 'visit' : 'visits'}`}</title>
            <rect x={x} y={base - h} width={bar} height={h} rx={5} fill={last ? 'url(#bars)' : 'url(#bars)'} opacity={last ? 1 : 0.55} />
            {d.total > 0 ? (
              <text x={x + bar / 2} y={base - h - 5} textAnchor="middle" className="fill-ink text-[10px] font-semibold">
                {d.total}
              </text>
            ) : null}
            {i % 2 === (data.length - 1) % 2 ? (
              <text x={x + bar / 2} y={H - 7} textAnchor="middle" className="fill-muted text-[10px]">
                {labels[i]}
              </text>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}

export interface Slice {
  label: string;
  value: number;
  /** a Tailwind background class for the legend dot */
  dot: string;
  /** the stroke colour of the ring segment */
  color: string;
}

export function Doughnut({ slices, centre, caption }: { slices: Slice[]; centre: string; caption: string }) {
  const total = slices.reduce((s, x) => s + x.value, 0);
  const R = 52;
  const C = 2 * Math.PI * R;
  let offset = 0;
  return (
    <div className="flex items-center gap-6">
      <svg viewBox="0 0 140 140" className="h-36 w-36 shrink-0 -rotate-90" role="img" aria-label={slices.map((s) => `${s.label}: ${s.value}`).join(', ') || 'No data'}>
        <circle cx="70" cy="70" r={R} fill="none" className="stroke-surface-2" strokeWidth="16" />
        {total > 0
          ? slices.map((s) => {
              const len = (s.value / total) * C;
              const el = <circle key={s.label} cx="70" cy="70" r={R} fill="none" stroke={s.color} strokeWidth="16" strokeDasharray={`${Math.max(0, len - 2)} ${C - Math.max(0, len - 2)}`} strokeDashoffset={-offset} strokeLinecap="butt" />;
              offset += len;
              return el;
            })
          : null}
        <g className="rotate-90" style={{ transformOrigin: '70px 70px' }}>
          <text x="70" y="72" textAnchor="middle" className="fill-ink font-display text-[26px] font-semibold">
            {centre}
          </text>
          <text x="70" y="90" textAnchor="middle" className="fill-muted text-[9px]">
            {caption}
          </text>
        </g>
      </svg>
      <ul className="space-y-2 text-sm">
        {slices.map((s) => (
          <li key={s.label} className="flex items-center gap-2">
            <span className={`h-2.5 w-2.5 rounded-full ${s.dot}`} aria-hidden="true" />
            <span className="text-muted">{s.label}</span>
            <span className="ml-auto pl-4 font-semibold tabular-nums">{s.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Horizontal bars, longest first. */
export function HorizontalBars({ rows, empty }: { rows: { label: string; total: number }[]; empty: string }) {
  const max = Math.max(1, ...rows.map((r) => r.total));
  if (rows.length === 0) return <p className="py-8 text-center text-sm text-muted">{empty}</p>;
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate font-medium">{r.label}</span>
            <span className="tabular-nums text-muted">{r.total}</span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface-2">
            <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-sky-400" style={{ width: `${Math.max(4, (r.total / max) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** A tiny trend line for a stat card. */
export function Sparkline({ values, className = '' }: { values: number[]; className?: string }) {
  const max = Math.max(1, ...values);
  const W = 100;
  const H = 28;
  const pts = values.map((v, i) => [(i / Math.max(1, values.length - 1)) * W, H - 3 - (v / max) * (H - 6)] as const);
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={`h-7 w-24 ${className}`} aria-hidden="true" preserveAspectRatio="none">
      <path d={`${line} L${W} ${H} L0 ${H} Z`} fill="currentColor" opacity="0.14" />
      <path d={line} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
