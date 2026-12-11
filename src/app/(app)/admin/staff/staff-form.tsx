'use client';

import { Button } from '@/components/ui/button';
import { Field, inputClass } from '@/components/ui/field';
import { SelectField } from '@/components/ui/select';
import type { StaffFormState } from '@/lib/staff/actions';
import { useKeptForm } from '@/lib/use-kept-form';

type Action = (previous: StaffFormState, form: FormData) => Promise<StaffFormState>;

export interface StaffDefaults {
  name?: string;
  email?: string;
  phone?: string | null;
  jobTitle?: string | null;
  roleId?: number | null;
  classId?: number | null;
  houseId?: number | null;
}

/** The one-time password, shown once to the administrator so they can pass it on. It is not kept anywhere. */
export function TemporaryPassword({ email, password }: { email: string; password: string }) {
  return (
    <div role="status" className="space-y-2 rounded-card border border-amber-400/50 bg-amber-400/10 p-4 text-sm">
      <p className="font-semibold">One-time password. Copy it now: it will not be shown again.</p>
      <p>
        Sign-in: <span className="font-mono">{email}</span>
      </p>
      <p className="select-all break-all rounded-lg bg-surface px-3 py-2 font-mono text-base tracking-wide">{password}</p>
      <p className="text-muted">They are asked to choose their own password the first time they sign in. Tell them by phone or in person, not in a group chat.</p>
    </div>
  );
}

export function StaffForm({
  mode,
  action,
  defaults = {},
  roles,
  classes,
  houses,
  classLabel,
  houseLabel,
}: {
  mode: 'create' | 'edit';
  action: Action;
  defaults?: StaffDefaults;
  roles: { id: number; name: string }[];
  classes: { id: number; name: string }[] | null;
  houses: { id: number; name: string }[] | null;
  classLabel: string;
  houseLabel: string;
}) {
  const { state, pending, onSubmit } = useKeptForm<StaffFormState>(action, {});
  const e = state.errors ?? {};
  // after a successful creation the form is replaced by the password notice
  if (mode === 'create' && state.tempPassword) {
    return (
      <div className="space-y-4">
        <p role="status" className="rounded-xl bg-success-soft px-4 py-3 text-sm text-success">{state.saved}</p>
        <TemporaryPassword {...state.tempPassword} />
      </div>
    );
  }
  return (
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-4">
      {state.message ? <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{state.message}</p> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="name" name="name" label="Full name" defaultValue={defaults.name} error={e.name} required maxLength={120} autoComplete="off" />
        {mode === 'create' ? (
          <Field id="email" name="email" type="email" label="Email address" hint="This is what they sign in with." defaultValue={defaults.email} error={e.email} required autoComplete="off" />
        ) : (
          <div className="space-y-1.5">
            <p className="text-sm font-medium">Email address</p>
            <p className={`${inputClass} flex items-center text-muted`}>{defaults.email}</p>
            <p className="text-xs text-muted">The sign-in address cannot be changed.</p>
          </div>
        )}
        <Field id="phone" name="phone" type="tel" label="Phone" defaultValue={defaults.phone ?? ''} error={e.phone} maxLength={30} />
        <Field id="jobTitle" name="jobTitle" label="Job title" defaultValue={defaults.jobTitle ?? ''} error={e.jobTitle} maxLength={120} />
        <SelectField id="roleId" name="roleId" label="Role" defaultValue={defaults.roleId ?? ''} placeholder="Choose a role" options={roles.map((r) => ({ value: r.id, label: r.name }))} error={e.roleId} required />
        {classes ? <SelectField id="classId" name="classId" label={`${classLabel} they look after`} defaultValue={defaults.classId ?? ''} placeholder="None" options={classes.map((c) => ({ value: c.id, label: c.name }))} hint="For staff who are notified about one class only." /> : null}
        {houses ? <SelectField id="houseId" name="houseId" label={`${houseLabel} they look after`} defaultValue={defaults.houseId ?? ''} placeholder="None" options={houses.map((h) => ({ value: h.id, label: h.name }))} /> : null}
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>{pending ? 'Saving…' : mode === 'create' ? 'Create the account' : 'Save changes'}</Button>
        {state.saved ? <p role="status" className="text-sm text-success">{state.saved}</p> : null}
      </div>
    </form>
  );
}
