'use client';

import { useActionState } from 'react';
import { signIn, type LoginState } from './actions';

const REASONS: Record<string, string> = {
  idle: 'You were signed out because the screen was left idle. Please sign in again.',
};

const label = 'block text-sm font-medium text-white/90';
const input =
  'h-12 w-full rounded-xl border border-white/25 bg-white/10 px-4 text-[15px] text-white placeholder:text-white/45 outline-none transition focus:border-white/70 focus:bg-white/[0.16] focus:ring-4 focus:ring-white/15';

export function LoginForm({ next, reason }: { next?: string; reason?: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(signIn, {});
  const notice = reason ? REASONS[reason] : undefined;

  return (
    <form action={action} className="space-y-5" noValidate>
      {next ? <input type="hidden" name="next" value={next} /> : null}
      {notice && !state.error ? (
        <p role="status" className="rounded-xl border border-sky-200/30 bg-sky-300/15 px-3.5 py-2.5 text-sm text-sky-50">
          {notice}
        </p>
      ) : null}
      {state.error ? (
        <p role="alert" className="rounded-xl border border-red-200/40 bg-red-500/25 px-3.5 py-2.5 text-sm text-red-50">
          {state.error}
        </p>
      ) : null}
      <div className="space-y-1.5">
        <label htmlFor="email" className={label}>Email address</label>
        <input id="email" name="email" type="email" autoComplete="username" autoFocus required defaultValue={state.email} placeholder="you@clinic.org" className={input} />
      </div>
      <div className="space-y-1.5">
        <label htmlFor="password" className={label}>Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required placeholder="Your password" className={input} />
      </div>
      <button
        type="submit"
        disabled={pending}
        className="h-12 w-full rounded-xl bg-gradient-to-r from-white to-sky-100 text-[15px] font-semibold text-[#0b3270] shadow-[0_10px_30px_-10px_rgba(5,25,70,0.8)] transition hover:to-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-70"
      >
        {pending ? 'Signing in…' : 'Sign in'}
      </button>
    </form>
  );
}
