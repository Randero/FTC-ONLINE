'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, inputClass } from '@/components/ui/field';
import type { PharmacyFormState } from '@/lib/pharmacy/actions';
import { useKeptForm } from '@/lib/use-kept-form';

interface Option { id: number; name: string; unit: string; cost: string; trackExpiry: boolean }

export function ReceiveForm({ action, items, suppliers, today, preselect }: { action: (p: PharmacyFormState, f: FormData) => Promise<PharmacyFormState>; items: Option[]; suppliers: { id: number; name: string }[]; today: string; preselect: number | null }) {
  const { state, pending, onSubmit } = useKeptForm<PharmacyFormState>(action, {});
  const e = state.errors ?? {};
  // each row has a stable key so removing one does not shuffle what was typed in the others
  const [rows, setRows] = useState<number[]>(preselect ? [0] : [0, 1]);
  const [next, setNext] = useState(2);
  const [picked, setPicked] = useState<Record<number, number | undefined>>(preselect ? { 0: preselect } : {});
  const byId = new Map(items.map((i) => [i.id, i]));
  const FIELDS = ['batch', 'qty', 'cost', 'mfg', 'exp'];

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-6">
      {state.message ? <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{state.message}</p> : null}
      <section className="grid gap-4 sm:grid-cols-3">
        <Field id="receivedOn" name="receivedOn" type="date" label="Date received" defaultValue={today} max={today} error={e.receivedOn} required />
        <div className="space-y-1.5">
          <label htmlFor="supplierId" className="block text-sm font-medium">Supplier</label>
          <select id="supplierId" name="supplierId" defaultValue="" className={inputClass}>
            <option value="">Not recorded</option>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          {e.supplierId ? <p className="text-xs text-danger">{e.supplierId}</p> : null}
        </div>
        <Field id="invoiceNo" name="invoiceNo" label="Invoice or delivery note" maxLength={100} />
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold">What arrived</h2>
        {e.lines ? <p role="alert" className="text-sm text-danger">{e.lines}</p> : null}
        <ul className="space-y-3">
          {rows.map((key, n) => {
            const item = byId.get(picked[key] ?? -1);
            const err = (f: string) => e[`${n}:${f}`];
            return (
              <li key={key} className="grid gap-3 rounded-card bg-surface p-4 shadow-card sm:grid-cols-6">
                <label className="text-xs text-muted sm:col-span-3">
                  Item
                  <select name="lineItem" defaultValue={picked[key] ?? ''} onChange={(ev) => setPicked((p) => ({ ...p, [key]: ev.target.value ? Number(ev.target.value) : undefined }))} className={`${inputClass} mt-1`}>
                    <option value="">Choose…</option>
                    {items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
                  </select>
                  {err('item') ? <span className="text-danger">{err('item')}</span> : null}
                </label>
                <label className="text-xs text-muted sm:col-span-1">
                  Batch no.
                  <input name="lineBatch" maxLength={60} className={`${inputClass} mt-1`} aria-invalid={err('batch') ? true : undefined} />
                </label>
                <label className="text-xs text-muted sm:col-span-1">
                  Quantity{item ? ` (${item.unit})` : ''}
                  <input name="lineQty" inputMode="decimal" className={`${inputClass} mt-1`} aria-invalid={err('qty') ? true : undefined} />
                </label>
                <label className="text-xs text-muted sm:col-span-1">
                  Cost each
                  <input name="lineCost" inputMode="decimal" key={`${key}-${item?.id ?? 0}`} defaultValue={item && Number(item.cost) > 0 ? item.cost : ''} className={`${inputClass} mt-1`} aria-invalid={err('cost') ? true : undefined} />
                </label>
                <label className="text-xs text-muted sm:col-span-2">
                  Made on
                  <input name="lineMfg" type="date" max={today} className={`${inputClass} mt-1`} aria-invalid={err('mfg') ? true : undefined} />
                </label>
                <label className="text-xs text-muted sm:col-span-2">
                  Expires on{item?.trackExpiry ? ' *' : ''}
                  <input name="lineExp" type="date" min={today} className={`${inputClass} mt-1`} aria-invalid={err('exp') ? true : undefined} />
                </label>
                <div className="flex items-end justify-end sm:col-span-2">
                  {rows.length > 1 ? (
                    <Button type="button" variant="ghost" className="h-9 px-3 text-xs" onClick={() => setRows((r) => r.filter((k) => k !== key))}><Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Remove this line</Button>
                  ) : null}
                </div>
                {FIELDS.some(err) ? (
                  <ul className="space-y-0.5 text-xs text-danger sm:col-span-6" role="alert">
                    {FIELDS.filter(err).map((f) => <li key={f}>{err(f)}</li>)}
                  </ul>
                ) : null}
              </li>
            );
          })}
        </ul>
        <Button type="button" variant="secondary" onClick={() => { setRows((r) => [...r, next]); setNext((n) => n + 1); }}><Plus className="h-4 w-4" aria-hidden="true" /> Add another line</Button>
      </section>

      <label className="block text-sm">
        <span className="mb-1.5 block font-medium">Notes</span>
        <textarea name="notes" rows={2} maxLength={500} className={`${inputClass} h-auto py-2`} />
      </label>
      <Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Receive this stock'}</Button>
    </form>
  );
}
