'use client';

import { Button } from '@/components/ui/button';
import type { PromotionFormState } from '@/lib/promotion/actions';
import { useKeptForm } from '@/lib/use-kept-form';
import { inputClass } from '@/components/ui/field';

export interface PromotionClassRow { id: number; name: string; active: number; nextName: string | null; isFinal: boolean }

export function PromotionForm({ action, classes, group }: { action: (p: PromotionFormState, f: FormData) => Promise<PromotionFormState>; classes: PromotionClassRow[]; group: string }) {
  const { state, pending, onSubmit } = useKeptForm<PromotionFormState>(action, {});
  const e = state.errors ?? {};
  return (
    <form
      method="post"
      onSubmit={(ev) => {
        if (!window.confirm('Run the promotion now? Students move up (or graduate into the archive). This cannot be undone in one step.')) {
          ev.preventDefault();
          return;
        }
        onSubmit(ev);
      }}
      noValidate
      className="space-y-5"
    >
      {state.message ? <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{state.message}</p> : null}
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Which {group.toLowerCase()} to promote</legend>
        <ul className="divide-y divide-line rounded-xl border border-line">
          {classes.map((c) => (
            <li key={c.id}>
              <label className="flex cursor-pointer items-center gap-3 px-4 py-3 text-sm">
                <input type="checkbox" name="classes" value={c.id} defaultChecked={c.active > 0} className="h-4 w-4 accent-brand-600" />
                <span className="flex-1 font-medium">{c.name}</span>
                <span className="text-muted">{c.active} {c.active === 1 ? 'student' : 'students'}</span>
                <span className={c.isFinal || !c.nextName ? 'text-warning' : 'text-muted'}>{c.isFinal || !c.nextName ? 'Graduate into the archive' : `Move to ${c.nextName}`}</span>
              </label>
            </li>
          ))}
        </ul>
        {e.classes ? <p className="text-xs text-danger">{e.classes}</p> : null}
      </fieldset>
      <div className="space-y-1.5">
        <label htmlFor="holdBack" className="block text-sm font-medium">Hold back (admission numbers)</label>
        <textarea id="holdBack" name="holdBack" rows={3} maxLength={2000} className={`${inputClass} h-auto py-2`} aria-describedby="hold-hint" />
        <p id="hold-hint" className="text-xs text-muted">Students who repeat the year. Separate the numbers with spaces or commas; they stay in their class.</p>
        {e.holdBack ? <p className="text-xs text-danger">{e.holdBack}</p> : null}
      </div>
      <div>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="confirm" className="mt-0.5 h-4 w-4 accent-brand-600" /> I have backed up the data and want to run the promotion.</label>
        {e.confirm ? <p className="mt-1 text-xs text-danger">{e.confirm}</p> : null}
      </div>
      <Button type="submit" disabled={pending}>{pending ? 'Promoting…' : 'Run the promotion'}</Button>
    </form>
  );
}
