'use client';

import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import { inputClass } from '@/components/ui/field';
import type { AdminFormState } from '@/lib/admin/actions';
import type { ListName } from '@/lib/domain/organisation/rules';

type Action = (previous: AdminFormState, form: FormData) => Promise<AdminFormState>;

interface Extra {
  level?: number;
  colour?: string | null;
  gender?: string;
  capacity?: number | null;
}

/** The inputs that belong to each list besides the name. */
function ExtraFields({ list, extra, error }: { list: ListName; extra: Extra; error: (n: string) => string | undefined }) {
  const small = `${inputClass} h-10 w-28`;
  if (list === 'groups')
    return (
      <label className="text-xs text-muted">
        Order
        <input name="level" type="number" min={0} max={99} defaultValue={extra.level ?? 1} aria-invalid={error('level') ? true : undefined} className={`${small} mt-1 block`} />
        {error('level') ? <span className="text-danger">{error('level')}</span> : null}
      </label>
    );
  if (list === 'houses')
    return (
      <label className="text-xs text-muted">
        Colour
        <input name="colour" defaultValue={extra.colour ?? ''} maxLength={30} className={`${small} mt-1 block`} />
      </label>
    );
  if (list === 'hostels')
    return (
      <>
        <label className="text-xs text-muted">
          For
          <select name="gender" defaultValue={extra.gender ?? 'mixed'} className={`${small} mt-1 block`}>
            <option value="mixed">Mixed</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
          </select>
        </label>
        <label className="text-xs text-muted">
          Capacity
          <input name="capacity" type="number" min={1} max={5000} defaultValue={extra.capacity ?? ''} aria-invalid={error('capacity') ? true : undefined} className={`${small} mt-1 block`} />
          {error('capacity') ? <span className="text-danger">{error('capacity')}</span> : null}
        </label>
      </>
    );
  return null;
}

export function AddForm({ list, action, noun }: { list: ListName; action: Action; noun: string }) {
  const [state, formAction, pending] = useActionState<AdminFormState, FormData>(action, {});
  const e = (n: string) => state.errors?.[n];
  return (
    // the key clears the boxes after each successful add
    <form key={state.saved ?? 'new'} action={formAction} className="flex flex-wrap items-end gap-3" noValidate>
      <label className="min-w-48 flex-1 text-xs text-muted">
        New {noun}
        <input name="name" maxLength={100} required autoComplete="off" aria-invalid={e('name') ? true : undefined} className={`${inputClass} h-10 mt-1`} />
        {e('name') ? <span className="text-danger">{e('name')}</span> : null}
      </label>
      <ExtraFields list={list} extra={{}} error={e} />
      <Button type="submit" disabled={pending}>{pending ? 'Adding…' : 'Add'}</Button>
      {state.saved ? <p role="status" className="basis-full text-sm text-success">{state.saved}</p> : null}
      {state.message ? <p role="alert" className="basis-full text-sm text-danger">{state.message}</p> : null}
    </form>
  );
}

export function EntryRow({
  list,
  entry,
  update,
  toggle,
}: {
  list: ListName;
  entry: { id: number; name: string; isActive: boolean; inUse: number; extra: Extra };
  update: Action;
  toggle: () => Promise<void>;
}) {
  const [state, formAction, pending] = useActionState<AdminFormState, FormData>(update, {});
  const e = (n: string) => state.errors?.[n];
  return (
    <li className={`flex flex-wrap items-end gap-3 py-3 ${entry.isActive ? '' : 'opacity-60'}`}>
      <form action={formAction} className="flex flex-1 flex-wrap items-end gap-3" noValidate>
        <label className="min-w-48 flex-1 text-xs text-muted">
          Name
          <input name="name" defaultValue={state.values?.name ?? entry.name} maxLength={100} required autoComplete="off" aria-invalid={e('name') ? true : undefined} className={`${inputClass} h-10 mt-1`} />
          {e('name') ? <span className="text-danger">{e('name')}</span> : null}
        </label>
        <ExtraFields list={list} extra={entry.extra} error={e} />
        <Button type="submit" variant="secondary" disabled={pending}>Save</Button>
        <span className="text-xs text-muted">{entry.inUse} in use{entry.isActive ? '' : ' · retired'}</span>
        {state.saved ? <span role="status" className="text-xs text-success">{state.saved}</span> : null}
        {state.message ? <span role="alert" className="text-xs text-danger">{state.message}</span> : null}
      </form>
      <form action={toggle}>
        <Button type="submit" variant="ghost">{entry.isActive ? 'Retire' : 'Restore'}</Button>
      </form>
    </li>
  );
}
