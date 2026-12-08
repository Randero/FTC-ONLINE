'use client';

import { useActionState, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { evaluateVitals, isCritical, type NormalRange } from '@/lib/domain/vitals/rules';
import type { VitalsFormState } from '@/lib/visits/vitals-actions';

/** form field name -> parameter name used by the normal ranges */
const CHECKED: Record<string, string> = { temperatureC: 'temperature_c', systolic: 'systolic', diastolic: 'diastolic', pulse: 'pulse', respRate: 'resp_rate', spo2: 'spo2', glucoseMgdl: 'glucose_mgdl', painScore: 'pain_score' };

export function VitalsForm({ action, ageYears, ranges }: { action: (previous: VitalsFormState, form: FormData) => Promise<VitalsFormState>; ageYears: number | null; ranges: NormalRange[] }) {
  const [state, formAction, pending] = useActionState<VitalsFormState, FormData>(action, {});
  const [warnings, setWarnings] = useState<Record<string, string>>({});
  const [critical, setCritical] = useState(false);
  const v = (n: string) => state.values?.[n] ?? '';
  const e = (n: string) => state.errors?.[n];

  // warn while typing, before anything is saved
  function check(form: HTMLFormElement) {
    const data = new FormData(form);
    const values: Record<string, number> = {};
    for (const [field, parameter] of Object.entries(CHECKED)) {
      const raw = String(data.get(field) ?? '').trim();
      if (raw !== '' && Number.isFinite(Number(raw))) values[parameter] = Number(raw);
    }
    const flags = evaluateVitals(ageYears, values, ranges);
    const byField: Record<string, string> = {};
    for (const [field, parameter] of Object.entries(CHECKED)) if (flags[parameter]) byField[field] = flags[parameter].message;
    setWarnings(byField);
    setCritical(isCritical(values));
  }

  const field = (name: string, label: string, unit: string, extra: { step?: string; min?: number; max?: number } = {}) => (
    <Field
      id={name}
      name={name}
      type="number"
      inputMode="decimal"
      label={`${label} (${unit})`}
      defaultValue={v(name)}
      error={e(name)}
      hint={warnings[name]}
      step={extra.step ?? '1'}
      min={extra.min}
      max={extra.max}
    />
  );

  return (
    <form action={formAction} onChange={(ev) => check(ev.currentTarget)} className="space-y-4" noValidate>
      {critical ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm font-semibold text-danger">
          Critical reading. Tell the clinician now.
        </p>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-3">
        {field('temperatureC', 'Temperature', '°C', { step: '0.1' })}
        {field('systolic', 'Systolic BP', 'mmHg')}
        {field('diastolic', 'Diastolic BP', 'mmHg')}
        {field('pulse', 'Pulse', 'bpm')}
        {field('respRate', 'Respiratory rate', '/min')}
        {field('spo2', 'SpO₂', '%')}
        {field('glucoseMgdl', 'Blood glucose', 'mg/dL', { step: '0.1' })}
        {field('painScore', 'Pain score', '0 to 10', { min: 0, max: 10 })}
        {field('weightKg', 'Weight', 'kg', { step: '0.1' })}
        {field('heightCm', 'Height', 'cm', { step: '0.1' })}
      </div>
      <Field id="notes" name="notes" label="Note (optional)" defaultValue={v('notes')} error={e('notes')} maxLength={255} />
      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? 'Saving…' : 'Save readings'}
        </Button>
      </div>
    </form>
  );
}
