'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import type { StaffFormState } from '@/lib/staff/actions';
import { TemporaryPassword } from './staff-form';

type Run = () => Promise<StaffFormState>;

/** A button that runs one action and shows its answer. Risky ones ask first. */
function ActionButton({ label, busy, run, confirm, variant = 'secondary', onResult }: { label: string; busy: string; run: Run; confirm?: string; variant?: 'secondary' | 'danger'; onResult: (r: StaffFormState) => void }) {
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      variant={variant}
      disabled={pending}
      onClick={() => {
        if (confirm && !window.confirm(confirm)) return;
        start(async () => onResult(await run()));
      }}
    >
      {pending ? busy : label}
    </Button>
  );
}

export function StatusActions({ active, locked, name, setActive, setSuspended, reset, unlock }: { active: boolean; locked: boolean; name: string; setActive: Run; setSuspended: Run; reset: Run; unlock: Run }) {
  const [result, setResult] = useState<StaffFormState>({});
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        {active ? (
          <ActionButton label="Suspend the account" busy="Suspending…" variant="danger" run={setSuspended} confirm={`Suspend ${name}? They will not be able to sign in until you reactivate the account.`} onResult={setResult} />
        ) : (
          <ActionButton label="Reactivate the account" busy="Reactivating…" run={setActive} onResult={setResult} />
        )}
        <ActionButton label="Reset the password" busy="Resetting…" run={reset} confirm={`Make a new one-time password for ${name}? The old password stops working.`} onResult={setResult} />
        {locked ? <ActionButton label="Unlock the account" busy="Unlocking…" run={unlock} onResult={setResult} /> : null}
      </div>
      {result.message ? <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{result.message}</p> : null}
      {result.saved ? <p role="status" className="rounded-xl bg-success-soft px-4 py-3 text-sm text-success">{result.saved}</p> : null}
      {result.tempPassword ? <TemporaryPassword {...result.tempPassword} /> : null}
    </div>
  );
}
