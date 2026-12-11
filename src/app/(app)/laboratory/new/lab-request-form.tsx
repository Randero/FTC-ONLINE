'use client';

import { useKeptForm } from '@/lib/use-kept-form';
import { PatientPicker, type PickedPatient } from '@/app/(app)/clinic/visits/new/patient-picker';
import { Button } from '@/components/ui/button';
import { inputClass } from '@/components/ui/field';
import type { LabFormState } from '@/lib/laboratory/actions';

interface Group {
  category: string;
  tests: { id: number; name: string; specimen: string | null }[];
}

export function LabRequestForm({ action, prefill, visitId, groups }: { action: (state: LabFormState, form: FormData) => Promise<LabFormState>; prefill: PickedPatient | null; visitId: number | null; groups: Group[] }) {
  const { state, pending, onSubmit } = useKeptForm<LabFormState>(action, {});
  const e = state.errors ?? {};
  return (
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-5 rounded-card bg-surface p-5 shadow-card">
      {state.message ? <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{state.message}</p> : null}
      {visitId ? <input type="hidden" name="visitId" value={visitId} /> : null}
      <PatientPicker initial={prefill} error={e.patientId ?? e.visitId} />

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">Tests</legend>
        {groups.length === 0 ? <p className="text-sm text-muted">No tests are set up yet.</p> : null}
        {groups.map((g) => (
          <div key={g.category}>
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted">{g.category}</p>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {g.tests.map((t) => (
                <label key={t.id} className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line px-3 py-2 text-sm transition hover:bg-nav-hover has-[:checked]:border-brand-400 has-[:checked]:bg-nav-active/40">
                  <input type="checkbox" name="tests" value={t.id} className="mt-0.5 h-4 w-4 accent-brand-500" />
                  <span>{t.name}{t.specimen ? <span className="block text-xs text-muted">{t.specimen}</span> : null}</span>
                </label>
              ))}
            </div>
          </div>
        ))}
        {e.tests ? <p className="text-xs text-danger">{e.tests}</p> : null}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <label htmlFor="priority" className="block text-sm font-medium">Priority</label>
          <select id="priority" name="priority" defaultValue="routine" className={inputClass}>
            <option value="routine">Routine</option>
            <option value="urgent">Urgent</option>
          </select>
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="clinicalNotes" className="block text-sm font-medium">Clinical notes (optional)</label>
          <textarea id="clinicalNotes" name="clinicalNotes" rows={2} maxLength={1000} className={`${inputClass} h-auto py-2.5`} placeholder="Why the test is needed" />
          {e.clinicalNotes ? <p className="text-xs text-danger">{e.clinicalNotes}</p> : null}
        </div>
      </div>

      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>{pending ? 'Sending…' : 'Send to the laboratory'}</Button>
      </div>
    </form>
  );
}
