'use client';

import { PatientPicker, type PickedPatient } from '@/app/(app)/clinic/visits/new/patient-picker';
import { Button } from '@/components/ui/button';
import { Field, inputClass } from '@/components/ui/field';
import { CONTACT_METHODS } from '@/lib/domain/incidents/rules';
import type { IncidentFormState } from '@/lib/incidents/actions';
import { useKeptForm } from '@/lib/use-kept-form';

export function ContactForm({ action, prefill, guardians, nowLocal, one }: { action: (p: IncidentFormState, f: FormData) => Promise<IncidentFormState>; prefill: PickedPatient | null; guardians: { id: number; name: string; relationship: string | null; phone: string | null }[]; nowLocal: string; one: string }) {
  const { state, pending, onSubmit } = useKeptForm<IncidentFormState>(action, {});
  const e = state.errors ?? {};
  // after a saved contact the form starts empty again
  return (
    <form method="post" key={state.saved ?? 'form'} onSubmit={onSubmit} noValidate className="space-y-4">
      {state.message ? <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{state.message}</p> : null}
      {state.saved ? <p role="status" className="rounded-xl bg-success-soft px-4 py-3 text-sm text-success">{state.saved}</p> : null}
      <PatientPicker initial={prefill} error={e.patientId} />
      <div className="grid gap-4 sm:grid-cols-2">
        {guardians.length > 0 ? (
          <div className="space-y-1.5">
            <label htmlFor="guardianId" className="block text-sm font-medium">Who was reached</label>
            <select id="guardianId" name="guardianId" defaultValue="" className={inputClass}>
              <option value="">Not specified</option>
              {guardians.map((g) => <option key={g.id} value={g.id}>{g.name}{g.relationship ? ` (${g.relationship})` : ''}{g.phone ? ` · ${g.phone}` : ''}</option>)}
            </select>
            {e.guardianId ? <p className="text-xs text-danger">{e.guardianId}</p> : null}
          </div>
        ) : null}
        <div className="space-y-1.5">
          <label htmlFor="method" className="block text-sm font-medium">How the {one.toLowerCase()} was reached</label>
          <select id="method" name="method" defaultValue="phone_call" className={inputClass}>
            {Object.entries(CONTACT_METHODS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          {e.method ? <p className="text-xs text-danger">{e.method}</p> : null}
        </div>
        <Field id="contactedAt" name="contactedAt" type="datetime-local" label="When" hint="Leave as it is for now." defaultValue={nowLocal} max={nowLocal} error={e.contactedAt} />
        <Field id="purpose" name="purpose" label="What it was about" maxLength={150} error={e.purpose} />
        <Field id="outcome" name="outcome" label="Outcome" maxLength={255} error={e.outcome} />
      </div>
      <div className="space-y-1.5">
        <label htmlFor="message" className="block text-sm font-medium">What was said</label>
        <textarea id="message" name="message" rows={3} maxLength={2000} className={`${inputClass} h-auto py-2`} />
        {e.message ? <p className="text-xs text-danger">{e.message}</p> : null}
      </div>
      <Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Log the contact'}</Button>
    </form>
  );
}
