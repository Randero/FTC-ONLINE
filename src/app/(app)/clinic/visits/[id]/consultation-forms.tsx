'use client';

import { useActionState, useState } from 'react';
import { useTerms } from '@/components/terms-provider';
import { Button } from '@/components/ui/button';
import { Field, inputClass } from '@/components/ui/field';
import { SelectField } from '@/components/ui/select';
import { NOTE_FIELDS, RAPID_TESTS, TEST_RESULTS, TREATMENT_TYPES } from '@/lib/domain/consultation/rules';
import { outcomeOptions } from '@/lib/domain/visits/rules';
import type { ConsultationFormState } from '@/lib/visits/consultation-actions';

type Action = (previous: ConsultationFormState, form: FormData) => Promise<ConsultationFormState>;

function useForm(action: Action) {
  const [state, formAction, pending] = useActionState<ConsultationFormState, FormData>(action, {});
  return { state, formAction, pending, v: (n: string, fallback = '') => state.values?.[n] ?? fallback, e: (n: string) => state.errors?.[n] };
}

function TextBox({ name, label, defaultValue, error, rows = 3 }: { name: string; label: string; defaultValue: string; error?: string; rows?: number }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={name} className="block text-sm font-medium">{label}</label>
      <textarea id={name} name={name} rows={rows} defaultValue={defaultValue} maxLength={5000} aria-invalid={error ? true : undefined} className={`${inputClass} h-auto py-2.5`} />
      {error ? <p className="text-xs text-danger">{error}</p> : null}
    </div>
  );
}

const Submit = ({ pending, children }: { pending: boolean; children: React.ReactNode }) => (
  <div className="flex justify-end">
    <Button type="submit" disabled={pending}>{pending ? 'Saving…' : children}</Button>
  </div>
);

/** New note, or (with `amends`) a correction of an earlier note, pre-filled with its text. */
export function NoteForm({ action, initial, amending }: { action: Action; initial?: Record<string, string>; amending?: boolean }) {
  const { state, formAction, pending, v, e } = useForm(action);
  return (
    <form action={formAction} className="space-y-3" noValidate>
      {Object.entries(NOTE_FIELDS).map(([name, label]) => (
        <TextBox key={name} name={name} label={label} defaultValue={v(name, initial?.[name] ?? '')} error={e(name)} rows={name === 'history' || name === 'examination' ? 3 : 2} />
      ))}
      {amending ? <Field id="amendmentReason" name="amendmentReason" label="Why is this note being changed?" defaultValue={v('amendmentReason')} error={e('amendmentReason')} maxLength={255} required /> : null}
      {state.errors?.form ? <p className="text-xs text-danger">{state.errors.form}</p> : null}
      <Submit pending={pending}>{amending ? 'Save amendment' : 'Save note'}</Submit>
    </form>
  );
}

export function DiagnosisForm({ action, choices }: { action: Action; choices: { id: number; code: string | null; name: string; isCommon: boolean }[] }) {
  const { formAction, pending, v, e } = useForm(action);
  const [query, setQuery] = useState('');
  const shown = choices.filter((c) => !query.trim() || `${c.code ?? ''} ${c.name}`.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 200);
  return (
    <form action={formAction} className="space-y-3" noValidate>
      <div className="space-y-1.5">
        <label htmlFor="diagnosis-filter" className="block text-sm font-medium">Find a diagnosis</label>
        <input id="diagnosis-filter" type="search" value={query} onChange={(ev) => setQuery(ev.target.value)} placeholder="Type a name or code" className={inputClass} autoComplete="off" />
      </div>
      <SelectField id="diagnosisId" name="diagnosisId" label="Diagnosis" defaultValue={v('diagnosisId')} error={e('diagnosisId')} placeholder="Choose…" options={shown.map((c) => ({ value: c.id, label: `${c.code ? `${c.code} · ` : ''}${c.name}` }))} hint={shown.length === 200 ? 'Showing the first 200. Type to narrow the list.' : undefined} />
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField id="diagnosisType" name="type" label="Kind" defaultValue={v('type')} placeholder="Automatic" options={[{ value: 'primary', label: 'Primary' }, { value: 'secondary', label: 'Secondary' }]} hint="The first one added is primary." />
        <Field id="diagnosisNotes" name="notes" label="Note (optional)" defaultValue={v('notes')} error={e('notes')} maxLength={255} />
      </div>
      <Submit pending={pending}>Add diagnosis</Submit>
    </form>
  );
}

export function TestForm({ action, allowPregnancy }: { action: Action; allowPregnancy: boolean }) {
  const { formAction, pending, v, e } = useForm(action);
  const [result, setResult] = useState('');
  const tests = Object.entries(RAPID_TESTS).filter(([k]) => allowPregnancy || k !== 'pregnancy');
  return (
    <form action={formAction} className="space-y-3" noValidate>
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField id="test" name="test" label="Test" defaultValue={v('test')} error={e('test')} placeholder="Choose…" options={tests.map(([value, label]) => ({ value, label }))} />
        <SelectField id="result" name="result" label="Result" defaultValue={v('result')} error={e('result')} placeholder="Choose…" onChange={(ev) => setResult(ev.target.value)} options={Object.entries(TEST_RESULTS).map(([value, label]) => ({ value, label }))} />
      </div>
      {result === 'value' || v('result') === 'value' ? <Field id="resultValue" name="resultValue" label="Value read" defaultValue={v('resultValue')} error={e('resultValue')} maxLength={100} /> : null}
      <Field id="testNotes" name="notes" label="Note (optional)" defaultValue={v('notes')} error={e('notes')} maxLength={255} />
      <Submit pending={pending}>Record result</Submit>
    </form>
  );
}

export function TreatmentForm({ action }: { action: Action }) {
  const { formAction, pending, v, e } = useForm(action);
  return (
    <form action={formAction} className="space-y-3" noValidate>
      <div className="grid gap-3 sm:grid-cols-3">
        <SelectField id="treatmentType" name="type" label="Kind" defaultValue={v('type')} error={e('type')} placeholder="Choose…" options={Object.entries(TREATMENT_TYPES).map(([value, label]) => ({ value, label }))} />
        <div className="sm:col-span-2">
          <Field id="description" name="description" label="What was done" defaultValue={v('description')} error={e('description')} maxLength={255} />
        </div>
      </div>
      <Submit pending={pending}>Record treatment</Submit>
    </form>
  );
}

export function OutcomeForm({ action }: { action: Action }) {
  const terms = useTerms();
  const { formAction, pending, v, e } = useForm(action);
  return (
    <form action={formAction} className="space-y-3" noValidate>
      <SelectField id="outcome" name="outcome" label="How did the visit end?" defaultValue={v('outcome')} error={e('outcome')} placeholder="Choose…" options={outcomeOptions(terms)} />
      <TextBox name="outcomeNotes" label="Notes (optional)" defaultValue={v('outcomeNotes')} error={e('outcomeNotes')} rows={2} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field id="followUpDate" name="followUpDate" type="date" label="Review on (optional)" defaultValue={v('followUpDate')} error={e('followUpDate')} />
        <Field id="followUpNotes" name="followUpNotes" label="Review note (optional)" defaultValue={v('followUpNotes')} error={e('followUpNotes')} maxLength={255} />
      </div>
      <Submit pending={pending}>Complete visit</Submit>
    </form>
  );
}
