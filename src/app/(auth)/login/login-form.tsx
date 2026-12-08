'use client';

import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { signIn, type LoginState } from './actions';

const REASONS: Record<string, string> = {
  idle: 'You were signed out because the screen was left idle. Please sign in again.',
};

export function LoginForm({ next, reason }: { next?: string; reason?: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(signIn, {});
  const notice = reason ? REASONS[reason] : undefined;

  return (
    <form action={action} className="space-y-5" noValidate>
      {next ? <input type="hidden" name="next" value={next} /> : null}
      {notice && !state.error ? (
        <p role="status" className="rounded-xl bg-info-soft px-3.5 py-2.5 text-sm text-info">
          {notice}
        </p>
      ) : null}
      {state.error ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
          {state.error}
        </p>
      ) : null}
      <Field id="email" name="email" type="email" label="Email address" autoComplete="username" autoFocus required defaultValue={state.email} />
      <Field id="password" name="password" type="password" label="Password" autoComplete="current-password" required />
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? 'Signing in…' : 'Sign in'}
      </Button>
    </form>
  );
}
