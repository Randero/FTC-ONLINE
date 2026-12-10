'use client';

import { useActionState, useTransition, type FormEvent } from 'react';

/**
 * Like useActionState, but the form keeps what the person typed after it is sent.
 * React clears a form that uses `action={...}` once the action finishes, which loses everything typed when the answer is
 * "please correct this". Here the form is submitted by hand instead, so nothing is cleared; a form that should start
 * fresh after success can be given a new `key`.
 */
export function useKeptForm<S extends object>(action: (state: S, form: FormData) => Promise<S>, initial: S) {
  const [state, dispatch, pending] = useActionState<S, FormData>(action as (state: Awaited<S>, form: FormData) => Promise<S>, initial as Awaited<S>);
  const [, start] = useTransition();
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
    start(() => dispatch(data));
  };
  return { state, pending, onSubmit };
}
