'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { useTerms } from '@/components/terms-provider';
import { Button, buttonClass } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { SelectField } from '@/components/ui/select';
import { PRIORITIES, RESTRICTED_CATEGORIES, sentByOptions } from '@/lib/domain/visits/rules';
import type { VisitFormState } from '@/lib/visits/actions';
import { PatientPicker, type PickedPatient } from './patient-picker';

export function SignInForm({
  action,
  prefill,
  complaints,
  restricted,
}: {
  action: (previous: VisitFormState, form: FormData) => Promise<VisitFormState>;
  prefill: PickedPatient | null;
  complaints: string[];
  restricted: (keyof typeof RESTRICTED_CATEGORIES)[];
}) {
  const terms = useTerms();
  const [state, formAction, pending] = useActionState<VisitFormState, FormData>(action, {});
  const v = (n: string, fallback = '') => state.values?.[n] ?? fallback;
  const e = (n: string) => state.errors?.[n];

  return (
    <form action={formAction} className="space-y-5 rounded-card bg-surface p-5 shadow-card" noValidate>
      {state.errors && Object.keys(state.errors).length ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
          Some details need attention. They are marked below.
        </p>
      ) : null}

      <PatientPicker initial={prefill} error={e('patientId')} />

      <div>
        <Field id="complaint" name="complaint" label="Why did the patient come?" list="complaints" defaultValue={v('complaint')} error={e('complaint')} autoComplete="off" required />
        <datalist id="complaints">
          {complaints.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </div>
      <Field id="complaintDetails" name="complaintDetails" label="More detail (optional)" defaultValue={v('complaintDetails')} error={e('complaintDetails')} />

      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField id="priority" name="priority" label="Priority" defaultValue={v('priority', 'routine')} error={e('priority')} options={Object.entries(PRIORITIES).map(([value, label]) => ({ value, label }))} hint="An emergency goes to the top of the queue." />
        <SelectField id="sentBy" name="sentBy" label="Who sent the patient?" defaultValue={v('sentBy', 'self')} error={e('sentBy')} options={sentByOptions(terms)} />
        <Field id="sentByName" name="sentByName" label="Name of the person (optional)" defaultValue={v('sentByName')} error={e('sentByName')} />
        <Field id="arrivedAt" name="arrivedAt" type="datetime-local" label="Arrived earlier? (optional)" defaultValue={v('arrivedAt')} error={e('arrivedAt')} hint="Leave empty for now." />
      </div>

      {restricted.length ? (
        <SelectField
          id="restrictedCategory"
          name="restrictedCategory"
          label="Restricted visit (optional)"
          defaultValue={v('restrictedCategory')}
          error={e('restrictedCategory')}
          placeholder="Not restricted"
          options={restricted.map((k) => ({ value: k, label: RESTRICTED_CATEGORIES[k] }))}
          hint="Only staff named for this category can open the visit."
        />
      ) : null}

      <div className="flex items-center justify-end gap-3">
        <Link href="/clinic/queue" className={buttonClass('secondary')}>
          Cancel
        </Link>
        <Button type="submit" disabled={pending}>
          {pending ? 'Signing in…' : 'Sign in'}
        </Button>
      </div>
    </form>
  );
}
