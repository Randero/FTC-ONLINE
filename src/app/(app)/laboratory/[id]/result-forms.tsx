'use client';

import { useKeptForm } from '@/lib/use-kept-form';
import { Button, buttonClass } from '@/components/ui/button';
import { inputClass } from '@/components/ui/field';
import { optionList, referenceLabel } from '@/lib/domain/laboratory/rules';
import type { LabFormState } from '@/lib/laboratory/actions';

export interface ResultItem {
  id: number;
  name: string;
  category: string;
  specimen: string | null;
  resultType: string;
  unit: string | null;
  options: string | null;
  refLow: string | null;
  refHigh: string | null;
  refText: string | null;
  value: string | null;
  comment: string | null;
  flag: string | null;
  resultedAt: string | null;
  resulter: string | null;
}

const FLAG_STYLE: Record<string, string> = { normal: 'bg-success-soft text-success', low: 'bg-warning-soft text-warning', high: 'bg-danger-soft text-danger', abnormal: 'bg-danger-soft text-danger' };

export function ResultsForm({ action, canResult, items }: { action: (state: LabFormState, form: FormData) => Promise<LabFormState>; canResult: boolean; items: ResultItem[] }) {
  const { state, pending, onSubmit } = useKeptForm<LabFormState>(action, {});
  const e = state.errors ?? {};
  return (
    <form method="post" onSubmit={onSubmit} noValidate className="min-w-0 overflow-hidden rounded-card bg-surface shadow-card">
      {state.message ? <p role="alert" className="border-b border-line bg-danger-soft px-5 py-3 text-sm text-danger">{state.message}</p> : null}
      {state.saved ? <p role="status" className="border-b border-line bg-success-soft px-5 py-3 text-sm text-success">{state.saved}</p> : null}
      <ul className="divide-y divide-line">
        {items.map((i) => {
          const reference = referenceLabel(i);
          const choices = optionList(i.options);
          return (
            <li key={i.id} className="grid gap-3 p-5 md:grid-cols-[1fr_16rem] md:items-start">
              <div className="min-w-0">
                <p className="font-semibold">{i.name}</p>
                <p className="text-xs text-muted">{[i.category, i.specimen].filter(Boolean).join(' · ')}{reference ? ` · Normal: ${reference}` : ''}</p>
                {i.resultedAt ? <p className="mt-1 text-xs text-subtle">Result by {i.resulter ?? 'unknown'} · {i.resultedAt}</p> : null}
              </div>
              <div>
                {canResult ? (
                  <>
                    {i.resultType === 'choice' ? (
                      <select name={`value-${i.id}`} aria-label={`${i.name} result`} defaultValue={i.value ?? ''} className={inputClass}>
                        <option value="">Choose the result</option>
                        {choices.map((o) => <option key={o} value={o}>{o}</option>)}
                      </select>
                    ) : i.resultType === 'numeric' ? (
                      <div className="flex items-center gap-2">
                        <input name={`value-${i.id}`} aria-label={`${i.name} result`} inputMode="decimal" defaultValue={i.value ?? ''} placeholder="Result" className={`${inputClass} tabular-nums`} />
                        {i.unit ? <span className="shrink-0 text-sm text-muted">{i.unit}</span> : null}
                      </div>
                    ) : (
                      <>
                        <textarea name={`value-${i.id}`} aria-label={`${i.name} result`} rows={2} defaultValue={i.value ?? ''} placeholder="Result" className={`${inputClass} h-auto py-2`} />
                        <label className="mt-1.5 flex items-center gap-2 text-xs text-muted">
                          <input type="checkbox" name={`abnormal-${i.id}`} defaultChecked={i.flag === 'abnormal'} className="h-4 w-4 accent-brand-500" /> Mark as abnormal
                        </label>
                      </>
                    )}
                    <input name={`comment-${i.id}`} aria-label={`${i.name} comment`} defaultValue={i.comment ?? ''} maxLength={500} placeholder="Comment (optional)" className={`${inputClass} mt-2 h-9`} />
                    {e[`value-${i.id}`] ? <p className="mt-1 text-xs font-medium text-danger">{e[`value-${i.id}`]}</p> : null}
                  </>
                ) : i.resultedAt ? (
                  <>
                    <p className="text-lg font-bold tabular-nums">{i.value} <span className="text-sm font-medium text-muted">{i.unit}</span></p>
                    {i.comment ? <p className="text-xs text-muted">{i.comment}</p> : null}
                  </>
                ) : (
                  <p className="text-sm text-subtle">No result yet</p>
                )}
                {i.flag && i.resultedAt ? <span className={`mt-2 inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${FLAG_STYLE[i.flag] ?? ''}`}>{i.flag}</span> : null}
              </div>
            </li>
          );
        })}
      </ul>
      {canResult ? (
        <div className="flex justify-end border-t border-line p-4">
          <Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save results'}</Button>
        </div>
      ) : null}
    </form>
  );
}

export function CancelForm({ action }: { action: (state: LabFormState, form: FormData) => Promise<LabFormState> }) {
  const { state, pending, onSubmit } = useKeptForm<LabFormState>(action, {});
  return (
    <form method="post" onSubmit={onSubmit} className="space-y-3 rounded-card bg-surface p-5 shadow-card">
      <h2 className="font-display text-base font-semibold">Cancel this request</h2>
      {state.message ? <p role="alert" className="text-xs text-danger">{state.message}</p> : null}
      <div className="space-y-1.5">
        <label htmlFor="reason" className="block text-sm font-medium">Reason</label>
        <input id="reason" name="reason" maxLength={200} placeholder="For example, sample not collected" aria-invalid={state.errors?.reason ? true : undefined} className={inputClass} />
        {state.errors?.reason ? <p className="text-xs text-danger">{state.errors.reason}</p> : null}
      </div>
      <button type="submit" disabled={pending} className={buttonClass('secondary', 'w-full text-danger')}>{pending ? 'Cancelling…' : 'Cancel request'}</button>
    </form>
  );
}
