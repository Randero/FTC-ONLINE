'use client';

import { TriangleAlert } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useTerms } from '@/components/terms-provider';
import { inputClass } from '@/components/ui/field';

export interface PickedPatient {
  id: number;
  name: string;
  initials: string;
  clinicNo: string;
  admissionNo: string | null;
  class: string;
  gender: string | null;
  age: string;
  residence: string;
  alert: boolean;
  openVisitId: number | null;
}

/** Puts " · " between the parts that have something to show, so a missing class leaves no stray dot. */
function joinParts(parts: ReadonlyArray<React.ReactNode>) {
  const shown = parts.filter((p) => p !== null && p !== undefined && p !== false && p !== '');
  return shown.flatMap((p, i) => (i === 0 ? [p] : [' · ', p]));
}

/** Type a name or number, pick the patient. The chosen id travels with the form as `patientId`. */
export function PatientPicker({ initial, error, onPick }: { initial: PickedPatient | null; error?: string; onPick?: (patient: PickedPatient | null) => void }) {
  const terms = useTerms();
  const [picked, setPicked] = useState<PickedPatient | null>(initial);
  const [text, setText] = useState('');
  const [results, setResults] = useState<PickedPatient[]>([]);
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle');
  const listId = useId();
  const latest = useRef(0);

  useEffect(() => {
    if (picked || text.trim().length < 2) return;
    const ticket = ++latest.current;
    const timer = setTimeout(async () => {
      setState('loading');
      try {
        const res = await fetch(`/api/lookup/patients?q=${encodeURIComponent(text.trim())}`, { cache: 'no-store' });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as { results: PickedPatient[] };
        if (ticket === latest.current) {
          setResults(data.results);
          setState('idle');
        }
      } catch {
        if (ticket === latest.current) setState('error');
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [text, picked]);

  if (picked) {
    return (
      <div className="space-y-1.5">
        <span className="block text-sm font-medium">Patient</span>
        <input type="hidden" name="patientId" value={picked.id} />
        <div className="flex items-center gap-3 rounded-xl border border-line bg-surface-2 p-3">
          <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-100 text-sm font-semibold text-brand-text">
            {picked.initials}
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{picked.name}</p>
            <p className="text-xs text-muted">
              {joinParts([
                picked.class,
                picked.age,
                <span key="g" className="capitalize">{picked.gender}</span>,
                terms.features.boarding ? <span key="r" className="capitalize">{picked.residence}</span> : null,
                <span key="n" className="font-mono">{picked.clinicNo}</span>,
              ])}
            </p>
          </div>
          <button type="button" onClick={() => { setPicked(null); setText(''); setResults([]); onPick?.(null); }} className="text-sm font-semibold text-brand-text hover:underline">
            Change
          </button>
        </div>
        {picked.alert ? (
          <p className="flex items-center gap-1.5 text-xs font-medium text-danger">
            <TriangleAlert className="h-3.5 w-3.5" aria-hidden="true" /> Health alert on this record
          </p>
        ) : null}
        {error ? <p className="text-xs text-danger">{error}</p> : null}
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <label htmlFor="patient-search" className="block text-sm font-medium">
        Patient
      </label>
      <input
        id="patient-search"
        type="search"
        role="combobox"
        aria-expanded={results.length > 0}
        aria-controls={listId}
        aria-invalid={error ? true : undefined}
        autoComplete="off"
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={terms.t('Type a name, clinic number or {idNumber}')}
        className={inputClass}
      />
      {error ? <p className="text-xs text-danger">{error}</p> : null}
      {state === 'error' ? <p className="text-xs text-warning">Could not search. Check the connection and try again.</p> : null}
      <ul id={listId} role="listbox" aria-label="Matching patients" className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface empty:hidden">
        {results.map((p) => (
          <li key={p.id} role="option" aria-selected={false}>
            <button type="button" onClick={() => { setPicked(p); onPick?.(p); }} className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-surface-2">
              <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-100 text-xs font-semibold text-brand-text">{p.initials}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{p.name}</span>
                <span className="block text-xs text-muted">{joinParts([p.class, p.age, <span key="n" className="font-mono">{p.clinicNo}</span>])}</span>
              </span>
              {p.openVisitId ? <span className="rounded-full bg-warning-soft px-2 py-0.5 text-xs font-semibold text-warning">Already signed in</span> : null}
            </button>
          </li>
        ))}
      </ul>
      {state === 'idle' && text.trim().length >= 2 && results.length === 0 ? <p className="text-xs text-muted">No active patient matches.</p> : null}
    </div>
  );
}
