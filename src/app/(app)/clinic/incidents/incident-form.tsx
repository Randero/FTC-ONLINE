'use client';

import { PatientPicker, type PickedPatient } from '@/app/(app)/clinic/visits/new/patient-picker';
import { Button } from '@/components/ui/button';
import { Field, inputClass } from '@/components/ui/field';
import { INCIDENT_SEVERITIES, INCIDENT_TYPES } from '@/lib/domain/incidents/rules';
import type { IncidentFormState } from '@/lib/incidents/actions';
import { useKeptForm } from '@/lib/use-kept-form';

export function IncidentForm({ action, prefill, visitId, nowLocal }: { action: (p: IncidentFormState, f: FormData) => Promise<IncidentFormState>; prefill: PickedPatient | null; visitId: number | null; nowLocal: string }) {
  const { state, pending, onSubmit } = useKeptForm<IncidentFormState>(action, {});
  const e = state.errors ?? {};
  return (
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-5 rounded-card bg-surface p-5 shadow-card">
      {state.message ? <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{state.message}</p> : null}
      {visitId ? <input type="hidden" name="visitId" value={visitId} /> : null}
      <div>
        <PatientPicker initial={prefill} error={e.patientId ?? e.visitId} />
        <p className="mt-1 text-xs text-muted">Leave empty when no one was hurt or the person is not on the register.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="occurredAt" name="occurredAt" type="datetime-local" label="When it happened" defaultValue={nowLocal} max={nowLocal} error={e.occurredAt} required />
        <Field id="location" name="location" label="Where" maxLength={150} error={e.location} required />
        <div className="space-y-1.5">
          <label htmlFor="type" className="block text-sm font-medium">What kind</label>
          <select id="type" name="type" defaultValue="other" className={inputClass}>
            {Object.entries(INCIDENT_TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          {e.type ? <p className="text-xs text-danger">{e.type}</p> : null}
        </div>
        <div className="space-y-1.5">
          <label htmlFor="severity" className="block text-sm font-medium">How severe</label>
          <select id="severity" name="severity" defaultValue="mild" className={inputClass}>
            {Object.entries(INCIDENT_SEVERITIES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          {e.severity ? <p className="text-xs text-danger">{e.severity}</p> : null}
        </div>
        <Field id="activity" name="activity" label="What they were doing" maxLength={150} error={e.activity} />
        <Field id="witnesses" name="witnesses" label="Witnesses" maxLength={1000} error={e.witnesses} />
      </div>
      <TextArea id="description" label="What happened" error={e.description} required />
      <TextArea id="actionTaken" label="What was done" error={e.actionTaken} />
      <Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save the report'}</Button>
    </form>
  );
}

function TextArea({ id, label, error, required }: { id: string; label: string; error?: string; required?: boolean }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium">{label}{required ? ' *' : ''}</label>
      <textarea id={id} name={id} rows={3} maxLength={3000} className={`${inputClass} h-auto py-2`} aria-invalid={error ? true : undefined} />
      {error ? <p className="text-xs text-danger">{error}</p> : null}
    </div>
  );
}
