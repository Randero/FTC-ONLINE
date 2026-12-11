'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import type { StaffFormState } from '@/lib/staff/actions';
import { useKeptForm } from '@/lib/use-kept-form';

type Group = { name: string; items: { key: string; label: string }[] };

export function RoleForm({ action, reset, groups, held, canGive, readOnly }: { action: (p: StaffFormState, f: FormData) => Promise<StaffFormState>; reset: (() => Promise<StaffFormState>) | null; groups: Group[]; held: string[]; canGive: string[]; readOnly: boolean }) {
  const { state, pending, onSubmit } = useKeptForm<StaffFormState>(action, {});
  const [resetState, setReset] = useState<StaffFormState>({});
  const [resetting, startReset] = useTransition();
  const may = new Set(canGive);
  const on = new Set(held);
  const result = resetState.message ? resetState : resetState.saved ? resetState : state;
  return (
    <form method="post" onSubmit={onSubmit} className="space-y-6">
      {groups.map((g) => (
        <fieldset key={g.name} className="space-y-1 rounded-card bg-surface p-5 shadow-card">
          <legend className="px-1 font-display text-base font-semibold">{g.name}</legend>
          <ul className="grid gap-x-6 sm:grid-cols-2">
            {g.items.map((p) => {
              const disabled = readOnly || !may.has(p.key);
              return (
                <li key={p.key}>
                  <label className={`flex items-start gap-3 rounded-lg px-2 py-2 text-sm ${disabled ? 'opacity-60' : 'hover:bg-surface-2'}`}>
                    <input type="checkbox" name="permission" value={p.key} defaultChecked={on.has(p.key)} disabled={disabled} className="mt-0.5 h-4 w-4 accent-brand-600" />
                    <span>{p.label}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </fieldset>
      ))}
      {!readOnly ? (
        <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-3 border-t border-line bg-page/90 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
          <Button type="submit" disabled={pending || resetting}>{pending ? 'Saving…' : 'Save permissions'}</Button>
          {reset ? (
            <Button
              type="button"
              variant="secondary"
              disabled={pending || resetting}
              onClick={() => {
                if (!window.confirm('Put this role back to the permissions it had when the system was installed? Your changes will be lost.')) return;
                startReset(async () => {
                  setReset(await reset());
                  window.location.reload();
                });
              }}
            >
              Put back to built-in
            </Button>
          ) : null}
          {result.saved ? <p role="status" className="text-sm text-success">{result.saved}</p> : null}
          {result.message ? <p role="alert" className="text-sm text-danger">{result.message}</p> : null}
        </div>
      ) : null}
    </form>
  );
}
