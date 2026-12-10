'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, inputClass } from '@/components/ui/field';
import { EXCUSE_TYPES } from '@/lib/domain/excuse-slips/rules';
import type { SlipFormState } from '@/lib/excuse-slips/actions';

export function ExcuseSlipForm({ action, today, issued }: { action: (state: SlipFormState, form: FormData) => Promise<SlipFormState>; today: string; issued: { id: number; slipNo: string; type: string; fromDate: string; toDate: string }[] }) {
  const [state, formAction, pending] = useActionState<SlipFormState, FormData>(action, {});
  const e = state.errors ?? {};
  const v = state.values ?? {};
  return (
    <section aria-labelledby="excuse-title" className="rounded-card bg-surface p-5 shadow-card">
      <h2 id="excuse-title" className="font-display text-base font-semibold">Excuse slip</h2>
      <p className="mb-4 mt-1 text-sm text-muted">Excuses someone from an activity for some days. The slip never shows the diagnosis.</p>
      {issued.length ? (
        <ul className="mb-4 divide-y divide-line rounded-xl border border-line text-sm">
          {issued.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-3 px-3 py-2">
              <span><span className="font-mono text-xs">{s.slipNo}</span> · {EXCUSE_TYPES[s.type as keyof typeof EXCUSE_TYPES] ?? s.type} · {s.fromDate}{s.toDate !== s.fromDate ? ` to ${s.toDate}` : ''}</span>
              <Link href={`/clinic/excuse-slips/${s.id}/print`} className="font-semibold text-brand-text hover:underline">Print</Link>
            </li>
          ))}
        </ul>
      ) : null}
      <form action={formAction} noValidate className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5 sm:col-span-3">
          <label htmlFor="type" className="block text-sm font-medium">Excused from</label>
          <select id="type" name="type" defaultValue={v.type ?? 'class'} aria-invalid={e.type ? true : undefined} className={inputClass}>
            {Object.entries(EXCUSE_TYPES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          {e.type ? <p className="text-xs text-danger">{e.type}</p> : null}
        </div>
        <Field id="fromDate" name="fromDate" type="date" label="First day" defaultValue={v.fromDate ?? today} error={e.fromDate} />
        <Field id="toDate" name="toDate" type="date" label="Last day" defaultValue={v.toDate ?? today} error={e.toDate} />
        <Field id="reason" name="reason" label="Reason (optional)" defaultValue={v.reason ?? ''} maxLength={255} placeholder="Medical: seen at the clinic" hint="Keep it general. Do not name the illness." error={e.reason} />
        <div className="sm:col-span-3">
          <Button type="submit" disabled={pending}>{pending ? 'Creating…' : 'Create and print slip'}</Button>
        </div>
      </form>
    </section>
  );
}
