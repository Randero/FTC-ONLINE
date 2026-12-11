'use client';

import { Button } from '@/components/ui/button';
import { inputClass } from '@/components/ui/field';
import { formatQty } from '@/lib/domain/pharmacy/stock';
import type { PharmacyFormState } from '@/lib/pharmacy/actions';
import { useKeptForm } from '@/lib/use-kept-form';

interface Line { id: number; name: string; unit: string; left: number; onHand: number }

type Action = (p: PharmacyFormState, f: FormData) => Promise<PharmacyFormState>;

/** One box per line that still has something to give; a blank box means "not now". */
export function DispenseForm({ action, lines, allergyConfirm }: { action: Action; lines: Line[]; allergyConfirm: boolean }) {
  const { state, pending, onSubmit } = useKeptForm<PharmacyFormState>(action, {});
  const e = state.errors ?? {};
  // after a successful save the amounts are cleared (the page re-renders with what is left)
  return (
    <form method="post" key={state.saved ?? 'form'} onSubmit={onSubmit} noValidate className="space-y-4">
      {state.message ? <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{state.message}</p> : null}
      {state.saved ? <p role="status" className="rounded-xl bg-success-soft px-4 py-3 text-sm text-success">{state.saved}</p> : null}
      <ul className="divide-y divide-line rounded-card bg-surface shadow-card">
        {lines.map((l) => {
          const short = l.onHand < l.left;
          return (
            <li key={l.id} className="grid gap-3 px-4 py-3 sm:grid-cols-[1fr_auto] sm:items-center">
              <div>
                <p className="font-medium">{l.name}</p>
                <p className="text-xs text-muted">{formatQty(l.left)} {l.unit} still to give · {formatQty(l.onHand)} usable in stock{short ? <span className="font-semibold text-warning"> · not enough for all of it</span> : null}</p>
              </div>
              <label className="text-xs text-muted">
                Give now
                <input name={`dispense-${l.id}`} inputMode="decimal" defaultValue={String(Math.min(l.left, l.onHand) > 0 ? Math.min(l.left, l.onHand) : '')} className={`${inputClass} mt-1 w-28`} aria-invalid={e[`dispense-${l.id}`] ? true : undefined} />
                {e[`dispense-${l.id}`] ? <span className="text-danger">{e[`dispense-${l.id}`]}</span> : null}
              </label>
            </li>
          );
        })}
      </ul>
      {allergyConfirm || e.override ? (
        <label className="flex items-start gap-2 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
          <input type="checkbox" name="override" className="mt-0.5 h-4 w-4 accent-red-600" />
          <span>I have checked the allergy warning above and it is safe to give this.{e.override ? <span className="block font-semibold">{e.override}</span> : null}</span>
        </label>
      ) : null}
      <Button type="submit" disabled={pending}>{pending ? 'Dispensing…' : 'Dispense'}</Button>
    </form>
  );
}

export function CancelForm({ action }: { action: Action }) {
  const { state, pending, onSubmit } = useKeptForm<PharmacyFormState>(action, {});
  return (
    <form method="post" onSubmit={onSubmit} noValidate className="flex flex-wrap items-end gap-3">
      <label className="min-w-60 flex-1 text-sm">
        <span className="mb-1 block text-xs font-medium text-muted">Cancel this prescription: why?</span>
        <input name="reason" maxLength={255} className={inputClass} aria-invalid={state.errors?.reason ? true : undefined} />
        {state.errors?.reason ? <span className="text-xs text-danger">{state.errors.reason}</span> : null}
      </label>
      <Button type="submit" variant="danger" disabled={pending}>{pending ? 'Cancelling…' : 'Cancel prescription'}</Button>
      {state.message ? <p role="alert" className="w-full text-sm text-danger">{state.message}</p> : null}
    </form>
  );
}
