'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import type { PharmacyFormState } from '@/lib/pharmacy/actions';
import { useKeptForm } from '@/lib/use-kept-form';

export interface SupplierDefaults {
  name?: string;
  contactPerson?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  notes?: string | null;
  isActive?: boolean;
}

/** Adds a supplier (`existing` false: the boxes clear after a save) or edits one (`existing` true). */
export function SupplierForm({ action, defaults = {}, existing }: { action: (p: PharmacyFormState, f: FormData) => Promise<PharmacyFormState>; defaults?: SupplierDefaults; existing: boolean }) {
  const { state, pending, onSubmit } = useKeptForm<PharmacyFormState>(action, {});
  const e = state.errors ?? {};
  // a new supplier's form starts empty again after a successful save
  const formKey = !existing && state.saved ? state.saved : 'form';
  return (
    <form method="post" key={formKey} onSubmit={onSubmit} noValidate className="space-y-4">
      {state.message ? <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{state.message}</p> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id={`name-${existing}`} name="name" label="Supplier name" defaultValue={defaults.name} error={e.name} maxLength={150} required autoComplete="off" />
        <Field id={`contactPerson-${existing}`} name="contactPerson" label="Contact person" defaultValue={defaults.contactPerson ?? ''} error={e.contactPerson} maxLength={150} />
        <Field id={`phone-${existing}`} name="phone" type="tel" label="Phone" defaultValue={defaults.phone ?? ''} error={e.phone} maxLength={40} />
        <Field id={`email-${existing}`} name="email" type="email" label="Email" defaultValue={defaults.email ?? ''} error={e.email} maxLength={150} />
        <Field id={`address-${existing}`} name="address" label="Address" defaultValue={defaults.address ?? ''} error={e.address} maxLength={500} />
        <Field id={`notes-${existing}`} name="notes" label="Notes" defaultValue={defaults.notes ?? ''} error={e.notes} maxLength={1000} />
      </div>
      {existing ? <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isActive" defaultChecked={defaults.isActive ?? true} className="h-4 w-4 accent-brand-600" /> Still supplying us</label> : null}
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>{pending ? 'Saving…' : existing ? 'Save changes' : 'Add the supplier'}</Button>
        {state.saved ? <p role="status" className="text-sm text-success">{state.saved}</p> : null}
      </div>
    </form>
  );
}

export function ArchiveButton({ name, run }: { name: string; run: () => Promise<void> }) {
  const [pending, start] = useTransition();
  const [done, setDone] = useState(false);
  if (done) return <span className="text-xs text-muted">Archived</span>;
  return (
    <Button
      type="button"
      variant="ghost"
      className="h-8 px-3 text-xs"
      disabled={pending}
      onClick={() => {
        if (!window.confirm(`Archive ${name}? Their purchase history is kept.`)) return;
        start(async () => {
          await run();
          setDone(true);
        });
      }}
    >
      {pending ? 'Archiving…' : 'Archive'}
    </Button>
  );
}
