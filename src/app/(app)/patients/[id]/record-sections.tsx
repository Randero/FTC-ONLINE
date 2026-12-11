'use client';

import { Plus } from 'lucide-react';
import { useState, useTransition, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { inputClass } from '@/components/ui/field';
import { ALLERGY_TYPES, CONDITION_CATEGORIES, SEVERITIES } from '@/lib/domain/patients/medical';
import type { RecordFormState } from '@/lib/patients/medical-actions';
import { useKeptForm } from '@/lib/use-kept-form';

type Add = (p: RecordFormState, f: FormData) => Promise<RecordFormState>;

/** "Add" button that opens a small form in place. After a successful save the form closes and starts empty next time. */
function AddPanel({ label, action, children }: { label: string; action: Add; children: (errors: Record<string, string>) => ReactNode }) {
  const [open, setOpen] = useState(false);
  const [round, setRound] = useState(0);
  const { state, pending, onSubmit } = useKeptForm<RecordFormState>(async (prev, form) => {
    const next = await action(prev, form);
    if (next.saved) {
      setOpen(false);
      setRound((r) => r + 1);
    }
    return next;
  }, {});
  return (
    <div className="mt-3">
      <Button type="button" variant="secondary" className="h-9 px-3 text-sm" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <Plus className="h-4 w-4" aria-hidden="true" /> {label}
      </Button>
      {open ? (
        <form method="post" key={round} onSubmit={onSubmit} noValidate className="mt-3 grid gap-3 rounded-xl border border-line bg-surface-2 p-4 sm:grid-cols-2">
          {children(state.errors ?? {})}
          <div className="flex items-center gap-3 sm:col-span-2">
            <Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save'}</Button>
            {state.message ? <span role="alert" className="text-sm text-danger">{state.message}</span> : null}
          </div>
        </form>
      ) : null}
    </div>
  );
}

function Box({ label, name, error, children, wide }: { label: string; name: string; error?: string; children?: ReactNode; wide?: boolean }) {
  return (
    <label className={`text-xs text-muted ${wide ? 'sm:col-span-2' : ''}`}>
      {label}
      {children ?? <input name={name} className={`${inputClass} mt-1`} aria-invalid={error ? true : undefined} />}
      {error ? <span className="mt-0.5 block text-danger">{error}</span> : null}
    </label>
  );
}

const Select = ({ name, options, label, error }: { name: string; options: Record<string, string>; label: string; error?: string }) => (
  <Box label={label} name={name} error={error}>
    <select name={name} className={`${inputClass} mt-1`} defaultValue={Object.keys(options)[0]}>
      {Object.entries(options).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  </Box>
);

export function AddAllergy({ action }: { action: Add }) {
  return (
    <AddPanel label="Add an allergy" action={action}>
      {(e) => (
        <>
          <Box label="Allergic to" name="allergen" error={e.allergen} />
          <Select label="Kind" name="type" options={ALLERGY_TYPES} error={e.type} />
          <Select label="How severe" name="severity" options={SEVERITIES} error={e.severity} />
          <Box label="Reaction (e.g. rash)" name="reaction" error={e.reaction} />
          <Box label="Notes" name="notes" error={e.notes} wide />
        </>
      )}
    </AddPanel>
  );
}

export function AddCondition({ action }: { action: Add }) {
  return (
    <AddPanel label="Add a condition" action={action}>
      {(e) => (
        <>
          <Box label="Condition" name="name" error={e.name} />
          <Select label="Kind" name="category" options={CONDITION_CATEGORIES} error={e.category} />
          <Box label="Since (year)" name="sinceYear" error={e.sinceYear} />
          <label className="flex items-end gap-2 pb-2 text-sm"><input type="checkbox" name="isSerious" className="h-4 w-4 accent-brand-600" /> Serious: show the alert banner</label>
          <Box label="Notes" name="notes" error={e.notes} wide />
        </>
      )}
    </AddPanel>
  );
}

export function AddMedication({ action }: { action: Add }) {
  return (
    <AddPanel label="Add a long-term medicine" action={action}>
      {(e) => (
        <>
          <Box label="Medicine" name="drugName" error={e.drugName} />
          <Box label="Dose" name="dose" error={e.dose} />
          <Box label="How often" name="frequency" error={e.frequency} />
          <Box label="What it is for" name="indication" error={e.indication} />
          <Box label="Started on" name="startedOn" error={e.startedOn}>
            <input name="startedOn" type="date" className={`${inputClass} mt-1`} />
          </Box>
          <Box label="Notes" name="notes" error={e.notes} />
        </>
      )}
    </AddPanel>
  );
}

export function AddGuardian({ action, one }: { action: Add; one: string }) {
  return (
    <AddPanel label={`Add a ${one.toLowerCase()}`} action={action}>
      {(e) => (
        <>
          <Box label="Name" name="name" error={e.name} />
          <Box label="Relationship" name="relationship" error={e.relationship} />
          <Box label="Phone" name="phone" error={e.phone} />
          <Box label="Other phone" name="altPhone" error={e.altPhone} />
          <Box label="Email" name="email" error={e.email} />
          <Box label="Address" name="address" error={e.address} />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isPreferred" className="h-4 w-4 accent-brand-600" /> Preferred contact</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isEmergencyContact" defaultChecked className="h-4 w-4 accent-brand-600" /> Emergency contact</label>
        </>
      )}
    </AddPanel>
  );
}

/** A small "Remove" link with a confirmation, for one line of a list. */
export function RemoveLine({ what, run }: { what: string; run: () => Promise<RecordFormState> }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (window.confirm(`Remove ${what} from the record?`)) start(async () => void (await run()));
      }}
      className="text-xs font-medium text-danger hover:underline disabled:opacity-50"
    >
      {pending ? 'Removing…' : 'Remove'}
    </button>
  );
}
