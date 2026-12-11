'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { inputClass } from '@/components/ui/field';
import { WARD_GENDERS } from '@/lib/domain/sickbay/rules';
import type { SickbayFormState } from '@/lib/sickbay/actions';
import { useKeptForm } from '@/lib/use-kept-form';

type Action = (p: SickbayFormState, f: FormData) => Promise<SickbayFormState>;
const small = `${inputClass} h-10`;

export function AddWardForm({ action }: { action: Action }) {
  const { state, pending, onSubmit } = useKeptForm<SickbayFormState>(action, {});
  const e = state.errors ?? {};
  return (
    <form method="post" key={state.saved ?? 'new'} onSubmit={onSubmit} noValidate className="flex flex-wrap items-end gap-3">
      <label className="min-w-48 flex-1 text-xs text-muted">Ward name<input name="name" maxLength={100} autoComplete="off" aria-invalid={e.name ? true : undefined} className={`${small} mt-1`} />{e.name ? <span className="text-danger">{e.name}</span> : null}</label>
      <label className="text-xs text-muted">For<select name="gender" defaultValue="mixed" className={`${small} mt-1 block w-28`}>{Object.entries(WARD_GENDERS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      <label className="text-xs text-muted">Beds<input name="beds" type="number" min={0} max={40} defaultValue={4} className={`${small} mt-1 block w-20`} />{e.beds ? <span className="block max-w-32 text-danger">{e.beds}</span> : null}</label>
      <label className="text-xs text-muted">Label letters<input name="prefix" maxLength={4} placeholder="first letter" className={`${small} mt-1 block w-28`} />{e.prefix ? <span className="text-danger">{e.prefix}</span> : null}</label>
      <Button type="submit" disabled={pending}>{pending ? 'Adding…' : 'Add ward'}</Button>
      {state.saved ? <p role="status" className="basis-full text-sm text-success">{state.saved}</p> : null}
      {state.message ? <p role="alert" className="basis-full text-sm text-danger">{state.message}</p> : null}
    </form>
  );
}

export function AddBedForm({ action }: { action: Action }) {
  const { state, pending, onSubmit } = useKeptForm<SickbayFormState>(action, {});
  return (
    <form method="post" key={state.saved ?? 'new'} onSubmit={onSubmit} noValidate className="flex flex-wrap items-start gap-2">
      <label className="sr-only" htmlFor="bed-label">New bed label</label>
      <input id="bed-label" name="label" maxLength={20} placeholder="New bed" autoComplete="off" aria-invalid={state.errors?.label ? true : undefined} className={`${small} w-32`} />
      <Button type="submit" variant="secondary" className="h-10" disabled={pending}>Add bed</Button>
      {state.errors?.label ? <span className="basis-full text-xs text-danger">{state.errors.label}</span> : null}
      {state.message ? <span role="alert" className="basis-full text-xs text-danger">{state.message}</span> : null}
    </form>
  );
}

/** A small button that runs an action and shows what came back. */
export function RunAction({ run, label, confirm, tone = 'secondary' }: { run: () => Promise<SickbayFormState>; label: string; confirm?: string; tone?: 'secondary' | 'danger' }) {
  const [result, setResult] = useState<SickbayFormState>({});
  const [busy, start] = useTransition();
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <Button type="button" variant={tone} className="h-8 px-3 text-xs" disabled={busy} onClick={() => { if (confirm && !window.confirm(confirm)) return; start(async () => setResult(await run())); }}>{busy ? 'Working…' : label}</Button>
      {result.message ? <span role="alert" className="text-xs text-danger">{result.message}</span> : null}
    </span>
  );
}
