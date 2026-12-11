'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Field, inputClass } from '@/components/ui/field';
import { FREQUENCIES, ROUTES } from '@/lib/domain/pharmacy/prescribing';
import type { PharmacyFormState } from '@/lib/pharmacy/actions';
import { useKeptForm } from '@/lib/use-kept-form';

type Action = (p: PharmacyFormState, f: FormData) => Promise<PharmacyFormState>;

export function StartStocktakeForm({ action, today }: { action: Action; today: string }) {
  const { state, pending, onSubmit } = useKeptForm<PharmacyFormState>(action, {});
  const e = state.errors ?? {};
  return (
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-4">
      {state.message ? <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{state.message}</p> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="title" name="title" label="Title" placeholder="End-of-term count" maxLength={150} error={e.title} required />
        <Field id="countedOn" name="countedOn" type="date" label="Date of the count" defaultValue={today} max={today} error={e.countedOn} required />
      </div>
      <Field id="notes" name="notes" label="Notes" maxLength={500} error={e.notes} />
      <Button type="submit" disabled={pending}>{pending ? 'Starting…' : 'Start the count'}</Button>
    </form>
  );
}

export interface SheetLine { id: number; item: string; unit: string | null; batchNo: string | null; expiresOn: string | null; systemQty: number; countedQty: number | null; note: string | null }

/** The count sheet: type what was found on each shelf; "Save" keeps the counts, "Finish" posts the differences to the stock ledger. */
export function CountSheet({ action, lines, editable }: { action: Action; lines: SheetLine[]; editable: boolean }) {
  const { state, pending, onSubmit } = useKeptForm<PharmacyFormState>(action, {});
  const e = state.errors ?? {};
  return (
    <form
      method="post"
      onSubmit={(ev) => {
        const finish = (ev.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === '1';
        if (finish && !window.confirm('Finish the stock-take? Every counted batch is set to the quantity you found. Batches left blank stay as they are. This cannot be undone.')) {
          ev.preventDefault();
          return;
        }
        onSubmit(ev);
      }}
      noValidate
      className="space-y-4"
    >
      {state.message ? <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{state.message}</p> : null}
      {state.saved ? <p role="status" className="rounded-xl bg-success-soft px-4 py-3 text-sm text-success">{state.saved}</p> : null}
      <div className="overflow-x-auto rounded-card bg-surface shadow-card">
        <table className="w-full min-w-[46rem] text-left text-sm">
          <caption className="sr-only">Count sheet</caption>
          <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Item</th>
              <th scope="col" className="px-4 py-3 font-semibold">Batch</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">On the system</th>
              <th scope="col" className="px-4 py-3 font-semibold">Counted</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Difference</th>
              <th scope="col" className="px-4 py-3 font-semibold">Note</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {lines.map((l) => {
              const diff = l.countedQty === null ? null : Math.round((l.countedQty - l.systemQty) * 100) / 100;
              return (
                <tr key={l.id} className="align-top">
                  <td className="px-4 py-2.5 font-medium">{l.item}</td>
                  <td className="px-4 py-2.5 text-muted">{l.batchNo ?? '–'}{l.expiresOn ? <span className="block text-xs">Expires {l.expiresOn}</span> : null}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{l.systemQty}{l.unit ? <span className="ml-1 text-xs text-muted">{l.unit}</span> : null}</td>
                  <td className="px-4 py-2.5">
                    {editable ? (
                      <>
                        <input name={`count-${l.id}`} inputMode="decimal" defaultValue={l.countedQty ?? ''} aria-label={`Counted ${l.item}`} aria-invalid={e[`count-${l.id}`] ? true : undefined} className={`${inputClass} h-9 w-28`} />
                        {e[`count-${l.id}`] ? <p className="mt-1 text-xs text-danger">{e[`count-${l.id}`]}</p> : null}
                      </>
                    ) : l.countedQty ?? <span className="text-muted">Not counted</span>}
                  </td>
                  <td className={`px-4 py-2.5 text-right tabular-nums ${diff === null || diff === 0 ? 'text-muted' : diff < 0 ? 'text-danger' : 'text-success'}`}>{diff === null ? '–' : diff > 0 ? `+${diff}` : diff}</td>
                  <td className="px-4 py-2.5">
                    {editable ? <input name={`note-${l.id}`} defaultValue={l.note ?? ''} maxLength={255} aria-label={`Note for ${l.item}`} className={`${inputClass} h-9`} /> : <span className="text-muted">{l.note ?? ''}</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {editable ? (
        <div className="flex flex-wrap gap-3">
          <Button type="submit" name="finalise" value="0" variant="secondary" disabled={pending}>{pending ? 'Saving…' : 'Save counts'}</Button>
          <Button type="submit" name="finalise" value="1" disabled={pending}>Finish the stock-take</Button>
        </div>
      ) : null}
    </form>
  );
}

export interface TemplateDefaults {
  name?: string;
  condition?: string | null;
  itemId?: number;
  weightMin?: number | null;
  weightMax?: number | null;
  doseQty?: number;
  frequency?: string;
  route?: string;
  durationDays?: number;
  instructions?: string | null;
  isActive?: boolean;
}

export function TemplateForm({ action, drugs, defaults = {}, existing }: { action: Action; drugs: { id: number; label: string }[]; defaults?: TemplateDefaults; existing: boolean }) {
  const { state, pending, onSubmit } = useKeptForm<PharmacyFormState>(action, {});
  const e = state.errors ?? {};
  const key = existing ? 'e' : 'n';
  const formKey = !existing && state.saved ? state.saved : 'form';
  return (
    <form method="post" key={formKey} onSubmit={onSubmit} noValidate className="space-y-4">
      {state.message ? <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{state.message}</p> : null}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field id={`name-${key}`} name="name" label="Template name" defaultValue={defaults.name} error={e.name} maxLength={150} required />
        <Field id={`conditionName-${key}`} name="conditionName" label="For which illness" defaultValue={defaults.condition ?? ''} error={e.conditionName} maxLength={150} />
        <div className="space-y-1.5">
          <label htmlFor={`itemId-${key}`} className="block text-sm font-medium">Drug</label>
          <select id={`itemId-${key}`} name="itemId" defaultValue={defaults.itemId ?? ''} className={inputClass} aria-invalid={e.itemId ? true : undefined}>
            <option value="" disabled>Choose…</option>
            {drugs.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
          </select>
          {e.itemId ? <p className="text-xs text-danger">{e.itemId}</p> : null}
        </div>
        <Field id={`weightMinKg-${key}`} name="weightMinKg" inputMode="decimal" label="From weight (kg)" defaultValue={defaults.weightMin ?? ''} error={e.weightMinKg} />
        <Field id={`weightMaxKg-${key}`} name="weightMaxKg" inputMode="decimal" label="Up to weight (kg)" defaultValue={defaults.weightMax ?? ''} error={e.weightMaxKg} />
        <Field id={`doseQty-${key}`} name="doseQty" inputMode="decimal" label="Dose (units each time)" defaultValue={defaults.doseQty ?? ''} error={e.doseQty} required />
        <div className="space-y-1.5">
          <label htmlFor={`frequency-${key}`} className="block text-sm font-medium">How often</label>
          <select id={`frequency-${key}`} name="frequency" defaultValue={defaults.frequency ?? 'BD'} className={inputClass}>
            {Object.entries(FREQUENCIES).map(([v, f]) => <option key={v} value={v}>{f.label}</option>)}
          </select>
          {e.frequency ? <p className="text-xs text-danger">{e.frequency}</p> : null}
        </div>
        <div className="space-y-1.5">
          <label htmlFor={`route-${key}`} className="block text-sm font-medium">Route</label>
          <select id={`route-${key}`} name="route" defaultValue={defaults.route ?? 'oral'} className={inputClass}>
            {ROUTES.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          {e.route ? <p className="text-xs text-danger">{e.route}</p> : null}
        </div>
        <Field id={`durationDays-${key}`} name="durationDays" type="number" min={1} max={60} label="Days" defaultValue={defaults.durationDays ?? 5} error={e.durationDays} required />
      </div>
      <Field id={`instructions-${key}`} name="instructions" label="Instructions on the label" defaultValue={defaults.instructions ?? ''} error={e.instructions} maxLength={255} />
      {existing ? <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isActive" defaultChecked={defaults.isActive ?? true} className="h-4 w-4 accent-brand-600" /> In use</label> : null}
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>{pending ? 'Saving…' : existing ? 'Save changes' : 'Add the template'}</Button>
        {state.saved ? <p role="status" className="text-sm text-success">{state.saved}</p> : null}
      </div>
    </form>
  );
}

export function RemoveTemplate({ name, run }: { name: string; run: () => Promise<void> }) {
  const [busy, start] = useTransition();
  const [asked, setAsked] = useState(false);
  if (!asked) return <Button type="button" variant="secondary" className="h-8 px-3 text-xs" onClick={() => setAsked(true)}>Remove</Button>;
  return (
    <span className="flex items-center gap-2 text-xs">
      Remove {name}?
      <Button type="button" className="h-8 px-3 text-xs" disabled={busy} onClick={() => start(async () => { await run(); setAsked(false); })}>{busy ? 'Removing…' : 'Yes, remove'}</Button>
      <Button type="button" variant="secondary" className="h-8 px-3 text-xs" onClick={() => setAsked(false)}>Keep</Button>
    </span>
  );
}
