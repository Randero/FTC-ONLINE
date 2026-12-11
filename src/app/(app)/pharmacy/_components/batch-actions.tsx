'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { inputClass } from '@/components/ui/field';
import { ADJUST_TYPES, MOVEMENT_TYPES } from '@/lib/domain/pharmacy/stock';
import type { PharmacyFormState } from '@/lib/pharmacy/actions';
import { useKeptForm } from '@/lib/use-kept-form';

/** "Adjust" and "Quarantine" for one batch. The adjust form opens in place. */
export function BatchActions({ batchNo, quarantined, canAdjust, adjust, quarantine }: { batchNo: string; quarantined: boolean; canAdjust: boolean; adjust: (p: PharmacyFormState, f: FormData) => Promise<PharmacyFormState>; quarantine: () => Promise<PharmacyFormState> }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState<PharmacyFormState>({});
  const [busy, start] = useTransition();
  const { state, pending, onSubmit } = useKeptForm<PharmacyFormState>(adjust, {});
  const type = state.errors?.type;
  if (!canAdjust) return null;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="secondary" className="h-8 px-3 text-xs" onClick={() => setOpen((v) => !v)} aria-expanded={open}>{open ? 'Close' : 'Adjust'}</Button>
        <Button type="button" variant="secondary" className="h-8 px-3 text-xs" disabled={busy} onClick={() => start(async () => setNote(await quarantine()))}>{quarantined ? 'Release' : 'Quarantine'}</Button>
      </div>
      {note.saved || note.message ? <p role="status" className={`text-right text-xs ${note.message ? 'text-danger' : 'text-success'}`}>{note.message ?? note.saved}</p> : null}
      {open ? (
        <form method="post" onSubmit={onSubmit} noValidate className="grid gap-2 rounded-xl border border-line bg-surface-2 p-3 text-left sm:grid-cols-2" aria-label={`Adjust batch ${batchNo}`}>
          <label className="text-xs text-muted">
            What happened
            <select name="type" defaultValue="damaged" className={`${inputClass} mt-1 h-9`}>
              {ADJUST_TYPES.map((t) => <option key={t} value={t}>{MOVEMENT_TYPES[t]}</option>)}
            </select>
            {type ? <span className="text-danger">{type}</span> : null}
          </label>
          <label className="text-xs text-muted">
            Quantity
            <input name="quantity" inputMode="decimal" className={`${inputClass} mt-1 h-9`} aria-invalid={state.errors?.quantity ? true : undefined} />
            {state.errors?.quantity ? <span className="text-danger">{state.errors.quantity}</span> : null}
          </label>
          <label className="text-xs text-muted">
            For a count correction
            <select name="direction" defaultValue="out" className={`${inputClass} mt-1 h-9`}>
              <option value="out">Take away</option>
              <option value="in">Add</option>
            </select>
          </label>
          <label className="text-xs text-muted">
            Reason
            <input name="reason" maxLength={255} className={`${inputClass} mt-1 h-9`} aria-invalid={state.errors?.reason ? true : undefined} />
            {state.errors?.reason ? <span className="text-danger">{state.errors.reason}</span> : null}
          </label>
          <div className="flex items-center gap-3 sm:col-span-2">
            <Button type="submit" className="h-9" disabled={pending}>{pending ? 'Saving…' : 'Record'}</Button>
            {state.message ? <span role="alert" className="text-xs text-danger">{state.message}</span> : null}
            {state.saved ? <span role="status" className="text-xs text-success">{state.saved}</span> : null}
          </div>
        </form>
      ) : null}
    </div>
  );
}

/** A button that runs one server action and shows its answer (for "Write off expired stock"). */
export function RunButton({ label, busy, confirm, run, variant = 'secondary' }: { label: string; busy: string; confirm?: string; run: () => Promise<PharmacyFormState>; variant?: 'secondary' | 'danger' }) {
  const [pending, start] = useTransition();
  const [note, setNote] = useState<PharmacyFormState>({});
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <Button type="button" variant={variant} disabled={pending} onClick={() => { if (confirm && !window.confirm(confirm)) return; start(async () => setNote(await run())); }}>{pending ? busy : label}</Button>
      {note.saved || note.message ? <span role="status" className={`text-xs ${note.message ? 'text-danger' : 'text-success'}`}>{note.message ?? note.saved}</span> : null}
    </span>
  );
}
