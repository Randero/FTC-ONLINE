/**
 * The emblem of the system: a round badge in sky-to-deep blue, a white cross and a heartbeat line.
 * `uid` keeps the gradient ids apart when the emblem is drawn more than once on a page.
 */
export function LogoEmblem({ className = 'h-24 w-24', uid = 'le', title = 'Clinic' }: { className?: string; uid?: string; title?: string }) {
  return (
    <svg className={className} viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-label={title}>
      <defs>
        <linearGradient id={`${uid}-bg`} x1="14" y1="8" x2="106" y2="112" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#62c3ff" />
          <stop offset="0.5" stopColor="#2f86e6" />
          <stop offset="1" stopColor="#123f8c" />
        </linearGradient>
        <linearGradient id={`${uid}-cross`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#d6e9ff" />
        </linearGradient>
        <radialGradient id={`${uid}-shine`} cx="0.3" cy="0.18" r="0.7">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="60" cy="60" r="57" fill={`url(#${uid}-bg)`} />
      <circle cx="60" cy="60" r="57" fill={`url(#${uid}-shine)`} />
      <circle cx="60" cy="60" r="50" fill="none" stroke="#fff" strokeOpacity="0.4" strokeWidth="1.5" />
      <circle cx="60" cy="60" r="54" fill="none" stroke="#fff" strokeOpacity="0.18" strokeWidth="1" strokeDasharray="2 5" />
      <path
        d="M51 26h18a4 4 0 0 1 4 4v17h17a4 4 0 0 1 4 4v18a4 4 0 0 1-4 4H73v17a4 4 0 0 1-4 4H51a4 4 0 0 1-4-4V73H30a4 4 0 0 1-4-4V51a4 4 0 0 1 4-4h17V30a4 4 0 0 1 4-4Z"
        fill={`url(#${uid}-cross)`}
      />
      <path d="M24 62h20l7-13 10 25 8-18 5 6h22" fill="none" stroke="#1d6fd6" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="96" cy="62" r="3" fill="#1d6fd6" />
    </svg>
  );
}
