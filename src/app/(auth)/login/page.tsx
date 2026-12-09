import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { BrandMark } from '@/components/brand-mark';
import { getSession } from '@/lib/auth/session';
import { getBranding } from '@/lib/branding';
import { LoginForm } from './login-form';

export const metadata: Metadata = { title: 'Sign in' };
export const dynamic = 'force-dynamic';

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; reason?: string }> }) {
  const [{ next, reason }, session, brand] = await Promise.all([searchParams, getSession(), getBranding()]);
  if (session) redirect('/dashboard');

  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-ink-900 p-12 text-white lg:flex">
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-brand-500/20 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-brand-700/30 blur-3xl" aria-hidden="true" />
        <div className="relative flex items-center gap-3">
          <BrandMark className="h-11 w-11" title={brand.systemName} />
          <span className="font-display text-lg font-semibold tracking-tight">{brand.systemName}</span>
        </div>
        <div className="relative space-y-4">
          <h1 className="font-serif text-4xl font-semibold leading-tight tracking-tight">{brand.organisationName}</h1>
          {brand.motto ? <p className="font-serif text-xl italic text-brand-200">{brand.motto}</p> : null}
        </div>
        <p className="relative max-w-md text-sm leading-relaxed text-white/60">{brand.confidentialityNotice}</p>
      </section>

      <section className="flex flex-col justify-center px-6 py-12 sm:px-12">
        <div className="mx-auto w-full max-w-sm space-y-8">
          <div className="space-y-3">
            <div className="flex items-center gap-3 lg:hidden">
              <BrandMark className="h-10 w-10" title={brand.systemName} />
              <span className="font-serif text-lg font-semibold">{brand.organisationName}</span>
            </div>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">Sign in</h2>
            <p className="text-sm text-muted">Use the email address and password the clinic administrator gave you.</p>
          </div>
          <LoginForm next={next} reason={reason} />
          <p className="text-xs text-subtle">Everything you do here is recorded in the audit trail.</p>
        </div>
      </section>
    </main>
  );
}
