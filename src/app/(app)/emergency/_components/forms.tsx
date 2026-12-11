'use client';

import { Phone } from 'lucide-react';
import { useEffect, useState } from 'react';
import { PatientPicker, type PickedPatient } from '@/app/(app)/clinic/visits/new/patient-picker';
import { Button } from '@/components/ui/button';
import { Field, inputClass } from '@/components/ui/field';
import { EMERGENCY_TYPES } from '@/lib/domain/emergency/rules';
import type { EmergencyCard } from '@/lib/emergency/queries';
import type { EmergencyFormState } from '@/lib/emergency/actions';
import { useKeptForm } from '@/lib/use-kept-form';

type Action = (p: EmergencyFormState, f: FormData) => Promise<EmergencyFormState>;

const Notice = ({ state }: { state: EmergencyFormState }) => (
  <>
    {state.message ? <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{state.message}</p> : null}
    {state.saved ? <p role="status" className="rounded-xl bg-success-soft px-4 py-3 text-sm text-success">{state.saved}</p> : null}
  </>
);

function TextArea({ id, label, rows = 3, defaultValue, error, placeholder }: { id: string; label: string; rows?: number; defaultValue?: string; error?: string; placeholder?: string }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium">{label}</label>
      <textarea id={id} name={id} rows={rows} defaultValue={defaultValue} placeholder={placeholder} maxLength={3000} className={`${inputClass} h-auto py-2`} aria-invalid={error ? true : undefined} />
      {error ? <p className="text-xs text-danger">{error}</p> : null}
    </div>
  );
}

/** Allergies, conditions, medicines and who to call: what staff need in the first seconds. */
export function CardPanel({ card, loading }: { card: EmergencyCard | null; loading: boolean }) {
  if (loading) return <p role="status" className="rounded-card bg-surface p-5 text-sm text-muted shadow-card">Loading the emergency information…</p>;
  if (!card) return null;
  const facts = [card.class, card.age, card.gender, card.bloodGroup && `Blood ${card.bloodGroup}`, card.genotype && `Genotype ${card.genotype}`, card.weight && `${card.weight} kg`].filter(Boolean).join(' · ');
  return (
    <section aria-label="Emergency information" className="space-y-4 rounded-card bg-surface p-5 shadow-card">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-danger">Emergency information</p>
        <p className="mt-1 font-display text-lg font-semibold">{card.name}</p>
        <p className="text-sm text-muted">{facts}</p>
      </div>
      <div>
        <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">Allergies</h3>
        <div className="flex flex-wrap gap-1.5">
          {card.allergies.map((a) => <span key={a.name} className={`rounded-full px-2.5 py-1 text-xs font-semibold ${a.severity === 'severe' ? 'bg-danger text-white' : 'bg-warning-soft text-warning'}`}>{a.name}{a.reaction ? ` (${a.reaction})` : ''}{a.severity === 'severe' ? ' · severe' : ''}</span>)}
          {card.allergies.length === 0 ? <span className="text-sm text-success">None known</span> : null}
        </div>
      </div>
      <div>
        <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">Conditions and medicines</h3>
        <div className="flex flex-wrap gap-1.5">
          {card.conditions.map((c) => <span key={c.name} className={`rounded-full px-2.5 py-1 text-xs font-semibold ${c.serious ? 'bg-danger-soft text-danger' : 'bg-surface-2 text-ink'}`}>{c.name}</span>)}
          {card.medications.map((m) => <span key={m} className="rounded-full bg-info-soft px-2.5 py-1 text-xs font-semibold text-info">{m}</span>)}
          {card.conditions.length === 0 && card.medications.length === 0 ? <span className="text-sm text-muted">None recorded</span> : null}
        </div>
      </div>
      <div>
        <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">Call</h3>
        <div className="space-y-1.5">
          {card.contacts.map((c) => (
            <a key={`${c.name}-${c.phone}`} href={c.tel ? `tel:${c.tel}` : undefined} className="flex items-center justify-between gap-3 rounded-xl bg-brand-600 px-4 py-2.5 text-white">
              <span className="text-sm font-semibold">{c.name} ({c.relationship || 'guardian'})</span>
              <span className="flex items-center gap-1.5 text-sm font-bold"><Phone className="h-4 w-4" aria-hidden="true" /> {c.phone ?? 'No number'}</span>
            </a>
          ))}
          {card.contacts.length === 0 ? <p className="text-sm text-muted">No contact on record.</p> : null}
        </div>
      </div>
    </section>
  );
}

export function EmergencyForm({ action, prefill, visitId, initialType, nowLocal, children }: { action: Action; prefill: PickedPatient | null; visitId: number | null; initialType: string; nowLocal: string; children?: React.ReactNode }) {
  const { state, pending, onSubmit } = useKeptForm<EmergencyFormState>(action, {});
  const e = state.errors ?? {};
  const [card, setCard] = useState<EmergencyCard | null>(null);
  const [loading, setLoading] = useState(false);
  const [patientId, setPatientId] = useState<number | null>(prefill?.id ?? null);

  useEffect(() => {
    if (!patientId) return;
    let live = true;
    const run = async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/emergency/patient/${patientId}`, { cache: 'no-store' });
        if (live) setCard(res.ok ? ((await res.json()) as EmergencyCard) : null);
      } catch {
        if (live) setCard(null);
      } finally {
        if (live) setLoading(false);
      }
    };
    void run();
    return () => {
      live = false;
    };
  }, [patientId]);

  const pick = (p: PickedPatient | null) => {
    setCard(null);
    setPatientId(p?.id ?? null);
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
      <form method="post" onSubmit={onSubmit} noValidate className="space-y-5 rounded-card bg-surface p-5 shadow-card">
        <Notice state={state} />
        {visitId ? <input type="hidden" name="visitId" value={visitId} /> : null}
        <div>
          <PatientPicker initial={prefill} error={e.patientId ?? e.visitId} onPick={pick} />
          <p className="mt-1 text-xs text-muted">Leave empty if the person is not yet known.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="eventType" className="block text-sm font-medium">Type of emergency</label>
            <select id="eventType" name="eventType" defaultValue={initialType} className={inputClass} aria-invalid={e.eventType ? true : undefined}>
              {Object.entries(EMERGENCY_TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            {e.eventType ? <p className="text-xs text-danger">{e.eventType}</p> : null}
          </div>
          <Field id="occurredAt" name="occurredAt" type="datetime-local" defaultValue={nowLocal} max={nowLocal} label="When" error={e.occurredAt} />
        </div>
        <Field id="event" name="event" maxLength={255} label="What happened" placeholder="Short description, e.g. asthma attack during football" error={e.event} />
        <Field id="location" name="location" maxLength={150} label="Location" placeholder="Sports field, dormitory…" error={e.location} />
        <TextArea id="actionsTaken" label="Actions taken" rows={4} placeholder="What was done, in order, with times" error={e.actionsTaken} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextArea id="staffPresent" label="Staff present" rows={2} error={e.staffPresent} />
          <TextArea id="outcome" label="Outcome" rows={2} placeholder="Recovered, sent to hospital…" error={e.outcome} />
        </div>
        <Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save the record'}</Button>
      </form>
      <aside className="space-y-5 xl:sticky xl:top-24 xl:self-start">
        <CardPanel card={card} loading={loading} />
        {children}
      </aside>
    </div>
  );
}

export function UpdateEmergencyForm({ action, initial }: { action: Action; initial: { actionsTaken: string; staffPresent: string; outcome: string } }) {
  const { state, pending, onSubmit } = useKeptForm<EmergencyFormState>(action, {});
  const e = state.errors ?? {};
  return (
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-4">
      <Notice state={state} />
      <TextArea id="actionsTaken" label="Actions taken" rows={4} defaultValue={initial.actionsTaken} error={e.actionsTaken} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextArea id="staffPresent" label="Staff present" defaultValue={initial.staffPresent} error={e.staffPresent} />
        <TextArea id="outcome" label="Outcome" defaultValue={initial.outcome} error={e.outcome} />
      </div>
      <Button type="submit" disabled={pending} className="print:hidden">{pending ? 'Saving…' : 'Save changes'}</Button>
    </form>
  );
}

export function KitDetailsForm({ action, initial }: { action: Action; initial: { name: string; location: string; custodian: string } }) {
  const { state, pending, onSubmit } = useKeptForm<EmergencyFormState>(action, {});
  const e = state.errors ?? {};
  return (
    <form key={state.saved ?? 'form'} method="post" onSubmit={onSubmit} noValidate className="space-y-3">
      <Notice state={state} />
      <Field id="name" name="name" defaultValue={initial.name} maxLength={150} label="Name" error={e.name} />
      <Field id="location" name="location" defaultValue={initial.location} maxLength={150} label="Where it is kept" error={e.location} />
      <Field id="custodian" name="custodian" defaultValue={initial.custodian} maxLength={150} label="Person responsible" error={e.custodian} />
      <div className="grid grid-cols-3 gap-3 border-t border-line pt-3">
        <div className="col-span-2"><Field id="newItem" name="newItem" maxLength={150} label="Add an item" placeholder="Burn gel" error={e.newItem} /></div>
        <Field id="newExpected" name="newExpected" type="number" min={1} max={500} label="Should have" error={e.newExpected} />
      </div>
      <Button type="submit" variant="secondary" disabled={pending}>{pending ? 'Saving…' : 'Save'}</Button>
    </form>
  );
}

export interface KitRow { id: number; name: string; expected: number; current: number; expiresOn: string; short: boolean; flag: 'expired' | 'soon' | null }

export function KitAddForm({ action }: { action: Action }) {
  const { state, pending, onSubmit } = useKeptForm<EmergencyFormState>(action, {});
  const e = state.errors ?? {};
  return (
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-3">
      <Notice state={state} />
      <Field id="kitName" name="name" maxLength={150} label="Name" placeholder="Chemistry lab kit" error={e.name} />
      <Field id="kitLocation" name="location" maxLength={150} label="Where it is kept" error={e.location} />
      <Field id="kitCustodian" name="custodian" maxLength={150} label="Person responsible" error={e.custodian} />
      <Button type="submit" disabled={pending}>{pending ? 'Adding…' : 'Add kit'}</Button>
    </form>
  );
}

export function KitCheckForm({ action, rows }: { action: Action; rows: KitRow[] }) {
  const { state, pending, onSubmit } = useKeptForm<EmergencyFormState>(action, {});
  const e = state.errors ?? {};
  return (
    <form method="post" onSubmit={onSubmit} noValidate>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <caption className="sr-only">Kit contents</caption>
          <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
            <tr><th scope="col" className="px-4 py-3 font-semibold">Item</th><th scope="col" className="px-4 py-3 text-right font-semibold">Should have</th><th scope="col" className="w-28 px-4 py-3 font-semibold">In box now</th><th scope="col" className="w-44 px-4 py-3 font-semibold">Expires</th><th scope="col" className="px-4 py-3"><span className="sr-only">Notes</span></th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.id}>
                <th scope="row" className="px-4 py-2 font-medium">{r.name}</th>
                <td className="px-4 py-2 text-right tabular-nums text-muted">{r.expected}</td>
                <td className="px-4 py-2"><input aria-label={`${r.name}: in the box now`} type="number" min={0} max={1000} name={`qty_${r.id}`} defaultValue={r.current} aria-invalid={e[`qty_${r.id}`] ? true : undefined} className={`${inputClass} h-10 tabular-nums ${r.short ? 'border-warning' : ''}`} /></td>
                <td className="px-4 py-2"><input aria-label={`${r.name}: expiry date`} type="date" name={`expires_${r.id}`} defaultValue={r.expiresOn} aria-invalid={e[`expires_${r.id}`] ? true : undefined} className={`${inputClass} h-10 ${r.flag ? 'border-danger' : ''}`} /></td>
                <td className="space-x-1 px-4 py-2">
                  {r.short ? <span className="rounded-full bg-warning-soft px-2.5 py-0.5 text-xs font-semibold text-warning">Short by {r.expected - r.current}</span> : null}
                  {r.flag ? <span className="rounded-full bg-danger-soft px-2.5 py-0.5 text-xs font-semibold text-danger">{r.flag === 'expired' ? 'Expired' : 'Expires soon'}</span> : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="space-y-3 border-t border-line p-5">
        <Notice state={state} />
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-56 flex-1"><Field id="notes" name="notes" maxLength={1000} label="Notes" placeholder="Replaced bandages and gloves" error={e.notes} /></div>
          <Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save the check'}</Button>
        </div>
      </div>
    </form>
  );
}
