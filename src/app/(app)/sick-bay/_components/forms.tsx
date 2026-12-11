'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { PatientPicker, type PickedPatient } from '@/app/(app)/clinic/visits/new/patient-picker';
import { Button } from '@/components/ui/button';
import { Field, inputClass } from '@/components/ui/field';
import { DISCHARGE_OUTCOMES, MEALS, SHIFTS } from '@/lib/domain/sickbay/rules';
import type { SickbayFormState } from '@/lib/sickbay/actions';
import { useKeptForm } from '@/lib/use-kept-form';

type Action = (p: SickbayFormState, f: FormData) => Promise<SickbayFormState>;
export interface BedChoice { id: number; label: string; ward: string; wardGender: string }

const Alert = ({ state }: { state: SickbayFormState }) => (
  <>
    {state.message ? <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{state.message}</p> : null}
    {state.saved ? <p role="status" className="rounded-xl bg-success-soft px-4 py-3 text-sm text-success">{state.saved}</p> : null}
  </>
);

function TextArea({ id, label, error, rows = 3, defaultValue, required }: { id: string; label: string; error?: string; rows?: number; defaultValue?: string; required?: boolean }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium">{label}{required ? ' *' : ''}</label>
      <textarea id={id} name={id} rows={rows} defaultValue={defaultValue} maxLength={5000} className={`${inputClass} h-auto py-2`} aria-invalid={error ? true : undefined} />
      {error ? <p className="text-xs text-danger">{error}</p> : null}
    </div>
  );
}

function BedSelect({ id, beds, error, optional = true }: { id: string; beds: BedChoice[]; error?: string; optional?: boolean }) {
  const groups = [...new Set(beds.map((b) => b.ward))];
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium">Bed</label>
      <select id={id} name="bedId" defaultValue="" className={inputClass} aria-invalid={error ? true : undefined}>
        <option value="">{optional ? 'No bed yet' : 'Choose a bed…'}</option>
        {groups.map((w) => (
          <optgroup key={w} label={w}>
            {beds.filter((b) => b.ward === w).map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
          </optgroup>
        ))}
      </select>
      {error ? <p className="text-xs text-danger">{error}</p> : null}
    </div>
  );
}

export function AdmitForm({ action, prefill, visitId, reason, beds, nowLocal }: { action: Action; prefill: PickedPatient | null; visitId: number | null; reason: string; beds: BedChoice[]; nowLocal: string }) {
  const { state, pending, onSubmit } = useKeptForm<SickbayFormState>(action, {});
  const e = state.errors ?? {};
  return (
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-5 rounded-card bg-surface p-5 shadow-card">
      <Alert state={state} />
      {visitId ? <input type="hidden" name="visitId" value={visitId} /> : null}
      <PatientPicker initial={prefill} error={e.patientId ?? e.visitId} />
      <div className="grid gap-4 sm:grid-cols-2">
        <BedSelect id="bedId" beds={beds} error={e.bedId} />
        <Field id="obsIntervalMinutes" name="obsIntervalMinutes" type="number" min={15} max={720} defaultValue={240} label="Minutes between observations" error={e.obsIntervalMinutes} />
        <Field id="admittedAt" name="admittedAt" type="datetime-local" defaultValue={nowLocal} max={nowLocal} label="Admitted at" hint="Change it only when entering an admission made earlier." error={e.admittedAt} />
      </div>
      <TextArea id="reason" label="Why they are being admitted" defaultValue={reason} error={e.reason} required />
      <Button type="submit" disabled={pending}>{pending ? 'Admitting…' : 'Admit to the sick bay'}</Button>
    </form>
  );
}

const READINGS: [string, string, string, string?][] = [
  ['temperatureC', 'Temperature', '°C', '0.1'],
  ['systolic', 'Systolic BP', 'mmHg'],
  ['diastolic', 'Diastolic BP', 'mmHg'],
  ['pulse', 'Pulse', 'bpm'],
  ['respRate', 'Respiratory rate', '/min'],
  ['spo2', 'SpO₂', '%'],
  ['glucoseMgdl', 'Blood glucose', 'mg/dL', '0.1'],
  ['painScore', 'Pain score', '0 to 10'],
];

export function ObservationForm({ action }: { action: Action }) {
  const { state, pending, onSubmit } = useKeptForm<SickbayFormState>(action, {});
  const e = state.errors ?? {};
  // a saved round starts the form empty again
  return (
    <form method="post" key={state.saved ?? 'form'} onSubmit={onSubmit} noValidate className="space-y-4">
      <Alert state={state} />
      <div className="grid gap-4 sm:grid-cols-4">
        {READINGS.map(([name, label, unit, step]) => (
          <Field key={name} id={name} name={name} type="number" inputMode="decimal" step={step ?? '1'} label={`${label} (${unit})`} error={e[name]} />
        ))}
        <div className="space-y-1.5">
          <label htmlFor="meal" className="block text-sm font-medium">Meal</label>
          <select id="meal" name="meal" defaultValue="" className={inputClass}>
            <option value="">Not recorded</option>
            {Object.entries(MEALS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <Field id="fluidIntakeMl" name="fluidIntakeMl" type="number" label="Fluids in (mL)" error={e.fluidIntakeMl} />
        <Field id="urineOutputMl" name="urineOutputMl" type="number" label="Urine out (mL)" error={e.urineOutputMl} />
      </div>
      <TextArea id="notes" label="Nurse note" rows={2} error={e.notes} />
      <Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save the observation'}</Button>
    </form>
  );
}

export function MoveForm({ action, beds }: { action: Action; beds: BedChoice[] }) {
  const { state, pending, onSubmit } = useKeptForm<SickbayFormState>(action, {});
  if (beds.length === 0) return <p className="text-sm text-muted">No free bed to move to.</p>;
  return (
    <form method="post" onSubmit={onSubmit} noValidate className="flex flex-wrap items-end gap-3">
      <BedSelect id="moveBed" beds={beds} error={state.errors?.bedId} optional={false} />
      <Button type="submit" variant="secondary" disabled={pending}>{pending ? 'Moving…' : 'Move'}</Button>
      <div className="w-full"><Alert state={state} /></div>
    </form>
  );
}

export function DischargeForm({ action }: { action: Action }) {
  const { state, pending, onSubmit } = useKeptForm<SickbayFormState>(action, {});
  const e = state.errors ?? {};
  return (
    <form method="post" onSubmit={(ev) => { if (!window.confirm('Discharge this person from the sick bay?')) { ev.preventDefault(); return; } onSubmit(ev); }} noValidate className="space-y-4">
      <Alert state={state} />
      <div className="space-y-1.5">
        <label htmlFor="dischargeOutcome" className="block text-sm font-medium">How they leave</label>
        <select id="dischargeOutcome" name="dischargeOutcome" defaultValue="returned_to_class" className={inputClass}>
          {Object.entries(DISCHARGE_OUTCOMES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        {e.dischargeOutcome ? <p className="text-xs text-danger">{e.dischargeOutcome}</p> : null}
      </div>
      <TextArea id="dischargeSummary" label="Summary of the stay" error={e.dischargeSummary} required />
      <Button type="submit" disabled={pending}>{pending ? 'Discharging…' : 'Discharge'}</Button>
    </form>
  );
}

export function HandoverForm({ action, shift, suggested }: { action: Action; shift: 'day' | 'night'; suggested: string }) {
  const { state, pending, onSubmit } = useKeptForm<SickbayFormState>(action, {});
  const e = state.errors ?? {};
  return (
    <form method="post" key={state.saved ?? 'form'} onSubmit={onSubmit} noValidate className="space-y-4">
      <Alert state={state} />
      <div className="space-y-1.5">
        <label htmlFor="shift" className="block text-sm font-medium">Your shift</label>
        <select id="shift" name="shift" defaultValue={shift} className={`${inputClass} sm:w-48`}>
          {Object.entries(SHIFTS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>
      <TextArea id="notes" label="Handover notes" rows={6} defaultValue={suggested} error={e.notes} required />
      <TextArea id="pendingTasks" label="Tasks still to do" rows={3} error={e.pendingTasks} />
      <Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save the handover note'}</Button>
    </form>
  );
}

export function AcknowledgeButton({ run }: { run: () => Promise<void> }) {
  const [busy, start] = useTransition();
  return <Button type="button" variant="secondary" className="h-8 px-3 text-xs" disabled={busy} onClick={() => start(run)}>{busy ? 'Saving…' : 'Acknowledge'}</Button>;
}

/** Re-reads the page every minute so the bed board stays current without anyone pressing reload. */
export function AutoRefresh({ seconds = 60 }: { seconds?: number }) {
  const router = useRouter();
  const [, set] = useState(0);
  useEffect(() => {
    const id = setInterval(() => { router.refresh(); set((n) => n + 1); }, seconds * 1000);
    return () => clearInterval(id);
  }, [router, seconds]);
  return null;
}
