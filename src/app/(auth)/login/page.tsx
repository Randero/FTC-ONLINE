import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { LogoEmblem } from '@/components/logo-emblem';
import { getSession } from '@/lib/auth/session';
import { getBranding } from '@/lib/branding';
import { LoginForm } from './login-form';

export const metadata: Metadata = { title: 'Sign in' };
export const dynamic = 'force-dynamic';

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; reason?: string }> }) {
  const [{ next, reason }, session, brand] = await Promise.all([searchParams, getSession(), getBranding()]);
  if (session) redirect('/dashboard');

  return (
    <main className="relative isolate flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-[linear-gradient(140deg,#041230_0%,#0b3270_38%,#1f6fcf_72%,#4fb0f2_100%)] px-4 py-16 text-white">
      {/* soft light, a faint ring pattern and the logo large and quiet behind the form */}
      <div className="pointer-events-none absolute -left-32 -top-32 -z-10 h-[34rem] w-[34rem] rounded-full bg-sky-300/25 blur-3xl" aria-hidden="true" />
      <div className="pointer-events-none absolute -bottom-40 -right-24 -z-10 h-[36rem] w-[36rem] rounded-full bg-blue-400/30 blur-3xl" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-0 -z-10 opacity-[0.07] [background-image:radial-gradient(circle_at_1px_1px,#fff_1px,transparent_0)] [background-size:28px_28px]" aria-hidden="true" />
      <LogoEmblem uid="bg" className="pointer-events-none absolute -z-10 h-[46rem] w-[46rem] max-w-none rotate-[-12deg] opacity-[0.1] sm:right-[-8rem] sm:top-[-4rem]" title="" />

      <div className="relative w-full max-w-[26rem]">
        {/* the logo sits on top of the form, half outside it */}
        <div className="absolute left-1/2 top-0 z-10 -translate-x-1/2 -translate-y-1/2">
          <div className="rounded-full bg-white/15 p-2 shadow-[0_18px_50px_-8px_rgba(5,25,70,0.7)] ring-1 ring-white/40 backdrop-blur-md">
            <LogoEmblem uid="top" className="h-24 w-24 drop-shadow-[0_6px_14px_rgba(10,40,100,0.5)]" title={brand.systemName} />
          </div>
        </div>

        <div className="glass rounded-[2rem] px-7 pb-8 pt-16 sm:px-9">
          <div className="text-center">
            <h1 className="font-serif text-[1.7rem] font-semibold leading-tight tracking-tight">{brand.organisationName}</h1>
            {brand.motto ? <p className="mt-1 font-serif text-sm italic text-sky-100/90">{brand.motto}</p> : null}
            <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.22em] text-sky-100/75">{brand.systemName}</p>
          </div>
          <div className="mt-7">
            <h2 className="sr-only">Sign in</h2>
            <LoginForm next={next} reason={reason} />
          </div>
          <p className="mt-6 text-center text-xs text-white/70">Use the email address and password the clinic administrator gave you. Everything you do here is recorded in the audit trail.</p>
        </div>
      </div>

      <p className="mx-auto mt-10 max-w-md text-center text-[11px] leading-relaxed text-white/55">{brand.confidentialityNotice}</p>
    </main>
  );
}
