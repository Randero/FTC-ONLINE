'use client';

import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { changePassword, type PasswordState } from './actions';

export function PasswordForm({ minLength }: { minLength: number }) {
  const [state, action, pending] = useActionState<PasswordState, FormData>(changePassword, {});
  return (
    <form action={action} className="space-y-5" noValidate>
      {state.error ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
          {state.error}
        </p>
      ) : null}
      <Field id="current" name="current" type="password" label="Current password" autoComplete="current-password" required />
      <Field
        id="next"
        name="next"
        type="password"
        label="New password"
        autoComplete="new-password"
        hint={`At least ${minLength} characters, with upper and lower case letters, a number and a symbol.`}
        required
      />
      <Field id="confirm" name="confirm" type="password" label="Confirm the new password" autoComplete="new-password" required />
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? 'Saving…' : 'Save new password'}
      </Button>
    </form>
  );
}
