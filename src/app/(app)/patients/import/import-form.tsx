'use client';

import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { inputClass } from '@/components/ui/field';
import type { ImportFormState } from '@/lib/patients/import-actions';
import { useKeptForm } from '@/lib/use-kept-form';

export function ImportForm({ action }: { action: (p: ImportFormState, f: FormData) => Promise<ImportFormState> }) {
  const { state, pending, onSubmit } = useKeptForm<ImportFormState>(action, {});
  const [changed, setChanged] = useState(false);
  const ref = useRef<HTMLFormElement>(null);
  const s = state.summary;
  // the preview belongs to the file that was checked; picking another file means checking again
  const canImport = !!s && !changed && s.ok > 0 && s.missingColumns.length === 0;
  return (
    <form method="post" ref={ref} onSubmit={(e) => { setChanged(false); onSubmit(e); }} noValidate className="space-y-5">
      {state.message ? <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{state.message}</p> : null}
      {state.done ? <p role="status" className="rounded-xl bg-success-soft px-4 py-3 text-sm text-success">{state.done}</p> : null}
      <div className="space-y-1.5">
        <label htmlFor="file" className="block text-sm font-medium">Spreadsheet (.xlsx or .csv)</label>
        <input id="file" name="file" type="file" accept=".xlsx,.csv,.txt" onChange={() => setChanged(true)} className={`${inputClass} h-auto py-2`} />
      </div>
      {s ? (
        <section aria-label="What was found" className="space-y-3">
          <p className="text-sm"><strong>{s.filename}</strong>: {s.total} rows. <span className="text-success">{s.ok} ready</span>{s.bad ? <>, <span className="text-danger">{s.bad} with problems (skipped)</span></> : null}{s.duplicates ? <>, <span className="text-warning">{s.duplicates} already on the register</span></> : null}.</p>
          {s.rows.some((r) => r.errors.length > 0 || r.duplicate) ? (
            <div className="max-h-80 overflow-auto rounded-xl border border-line">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">Rows needing attention</caption>
                <thead className="sticky top-0 bg-surface-2 text-xs uppercase tracking-wide text-muted"><tr><th scope="col" className="px-3 py-2">Row</th><th scope="col" className="px-3 py-2">Name</th><th scope="col" className="px-3 py-2">Problem</th></tr></thead>
                <tbody className="divide-y divide-line">
                  {s.rows.filter((r) => r.errors.length > 0 || r.duplicate).map((r) => (
                    <tr key={r.line}><td className="px-3 py-2 tabular-nums">{r.line}</td><td className="px-3 py-2">{r.name || '–'}</td><td className="px-3 py-2 text-muted">{[...r.errors, r.duplicate ? 'admission number already used' : ''].filter(Boolean).join('; ')}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
          {s.total > s.rows.length ? <p className="text-xs text-muted">Only the first 300 rows are listed here; all {s.total} are checked.</p> : null}
        </section>
      ) : null}
      {canImport ? <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="updateExisting" className="h-4 w-4 accent-brand-600" /> Update students whose admission number is already on the register (otherwise they are skipped)</label> : null}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" name="mode" value="check" variant="secondary" disabled={pending}>{pending ? 'Checking…' : 'Check the file'}</Button>
        {canImport ? <Button type="submit" name="mode" value="import" disabled={pending}>Import {s.ok} {s.ok === 1 ? 'student' : 'students'}</Button> : null}
      </div>
    </form>
  );
}
