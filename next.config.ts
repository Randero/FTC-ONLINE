import type { NextConfig } from 'next';

/**
 * Every page here is private and different for each signed-in user, so nothing is cached or prerendered.
 * The headers below apply to every response.
 */
const dev = process.env.NODE_ENV !== 'production';
/**
 * Where the browser may load things from. Scripts are limited to this site (Next.js needs inline scripts to start the page,
 * and its development mode needs eval); images, frames and form posts cannot go elsewhere; the page cannot be framed.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self' https://*.supabase.co wss://*.supabase.co${dev ? ' ws: http://localhost:*' : ''}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  // health information must never be kept by a shared cache or the back button of a shared computer
  { key: 'Cache-Control', value: 'private, no-store' },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // the student import posts a spreadsheet of up to 3 MB through a server action
  experimental: { serverActions: { bodySizeLimit: '4mb' } },
  // Tailwind CSS 4 compiles through its own Turbopack loader (set up by create-next-app)
  turbopack: {
    rules: {
      '*.css': { loaders: ['@tailwindcss/turbopack'], as: '*.css' },
    },
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default nextConfig;
