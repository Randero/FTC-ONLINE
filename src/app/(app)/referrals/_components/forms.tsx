'use client';

import { useState, useTransition } from 'react';
import { PatientPicker, type PickedPatient } from '@/app/(app)/clinic/visits/new/patient-picker';
import { Button } from '@/components/ui/button';
import { Field, inputClass } from '@/components/ui/field';
import { HOSPITAL_TYPES, REFERRAL_STATUSES, TRANSPORTS, URGENCIES } from '@/lib/domain/referrals/rules';
import type { ReferralFormState } from '@/lib/referrals/actions';
import { useKeptForm } from '@/lib/use-kept-form';

type Action = (p: ReferralFormState, f: FormData) => Promise<ReferralFormState>;

const Notice = ({ state }: { state: ReferralFormState }) => (
  <>
    {state.message ? <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{state.message}</p> : null}
    {state.saved ? <p role="status" className="rounded-xl bg-success-soft px-4 py-3 text-sm text-success">{state.saved}</p> : null}
  </>
);

function TextArea({ id, label, error, rows = 3, defaultValue, required }: { id: string; label: string; error?: string; rows?: number; defaultValue?: string; required?: boolean }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium">{label}{required ? ' *' : ''}</label>
      <textarea id={id} name={id} rows={rows} defaultValue={defaultValue} maxLength={3000} className={`${inputClass} h-auto py-2`} aria-invalid={error ? true : undefined} />
      {error ? <p className="text-xs text-danger">{error}</p> : null}
    </div>
  );
}

function Select({ id, name = id, label, options, defaultValue = '', blank, error }: { id: string; name?: string; label: string; options: [string, string][]; defaultValue?: string; blank?: string; error?: string }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium">{label}</label>
      <select id={id} name={name} defaultValue={defaultValue} className={inputClass} aria-invalid={error ? true : undefined}>
        {blank !== undefined ? <option value="">{blank}</option> : null}
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
      {error ? <p className="text-xs text-danger">{error}</p> : null}
    </div>
  );
}

function Notified({ defaultChecked, how, error }: { defaultChecked: boolean; how: string; error?: string }) {
  return (
    <div className="space-y-3 rounded-xl bg-surface-2 p-4">
      <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" name="parentNotified" defaultChecked={defaultChecked} className="h-4 w-4 rounded border-line accent-brand-600" /> The parent or guardian has been told</label>
      <Field id="parentNotifiedHow" name="parentNotifiedHow" defaultValue={how} maxLength={150} label="How were they told?" hint="For example: phone call to the mother." error={error} />
    </div>
  );
}

export interface Choice { id: number; label: string }

export function ReferralForm({ action, prefill, visitId, hospitals, staff, defaults, nowLocal }: { action: Action; prefill: PickedPatient | null; visitId: number | null; hospitals: Choice[]; staff: Choice[]; defaults: { reason: string; findings: string; given: string }; nowLocal: string }) {
  const { state, pending, onSubmit } = useKeptForm<ReferralFormState>(action, {});
  const e = state.errors ?? {};
  return (
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-5 rounded-card bg-surface p-5 shadow-card">
      <Notice state={state} />
      {visitId ? <input type="hidden" name="visitId" value={visitId} /> : null}
      <PatientPicker initial={prefill} error={e.patientId ?? e.visitId} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Select id="hospitalId" label="Referred to *" blank="Choose a hospital…" options={hospitals.map((h) => [String(h.id), h.label])} error={e.hospitalId} />
        <Select id="urgency" label="How urgent" defaultValue="urgent" options={Object.entries(URGENCIES)} error={e.urgency} />
      </div>
      <TextArea id="reason" label="Reason for referral" defaultValue={defaults.reason} error={e.reason} required />
      <TextArea id="findings" label="Clinical findings" rows={4} defaultValue={defaults.findings} error={e.findings} />
      <TextArea id="treatmentGiven" label="Treatment given at the clinic" rows={3} defaultValue={defaults.given} error={e.treatmentGiven} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Select id="transport" label="Transport" blank="Not decided" options={Object.entries(TRANSPORTS)} error={e.transport} />
        <Field id="departedAt" name="departedAt" type="datetime-local" max={nowLocal} label="Left the clinic at" hint="Leave empty if they have not left yet." error={e.departedAt} />
        <Select id="escortUserId" label="Escorted by (staff)" blank="Not a staff member" options={staff.map((s) => [String(s.id), s.label])} error={e.escortUserId} />
        <Field id="escortName" name="escortName" maxLength={150} label="Or someone else, by name" error={e.escortName} />
      </div>
      <Notified defaultChecked={false} how="" error={e.parentNotifiedHow} />
      <Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Create the referral'}</Button>
    </form>
  );
}

export function ResultForm({ action, initial }: { action: Action; initial: Record<string, string | boolean> }) {
  const { state, pending, onSubmit } = useKeptForm<ReferralFormState>(action, {});
  const e = state.errors ?? {};
  const v = (k: string) => String(initial[k] ?? '');
  return (
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-4">
      <Notice state={state} />
      <Select id="status" label="Where things stand" defaultValue={v('status')} options={Object.entries(REFERRAL_STATUSES)} error={e.status} />
      <TextArea id="hospitalDiagnosis" label="Hospital diagnosis" rows={2} defaultValue={v('hospitalDiagnosis')} error={e.hospitalDiagnosis} />
      <TextArea id="hospitalTreatment" label="Hospital treatment" rows={2} defaultValue={v('hospitalTreatment')} error={e.hospitalTreatment} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Field id="admittedOn" name="admittedOn" type="date" defaultValue={v('admittedOn')} label="Admitted on" error={e.admittedOn} />
        <Field id="dischargedOn" name="dischargedOn" type="date" defaultValue={v('dischargedOn')} label="Discharged on" error={e.dischargedOn} />
        <Field id="returnedOn" name="returnedOn" type="date" defaultValue={v('returnedOn')} label="Back at school on" error={e.returnedOn} />
      </div>
      <TextArea id="followUpInstructions" label="Follow-up instructions" rows={2} defaultValue={v('followUpInstructions')} error={e.followUpInstructions} />
      <Notified defaultChecked={Boolean(initial.parentNotified)} how={v('parentNotifiedHow')} error={e.parentNotifiedHow} />
      <Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save the hospital result'}</Button>
    </form>
  );
}

export interface HospitalValues { name: string; type: string; specialties: string; address: string; phone: string; altPhone: string; email: string; contactPerson: string; distanceKm: string; isActive: boolean }

export function HospitalForm({ action, initial, editing = false, idPrefix = '' }: { action: Action; initial?: HospitalValues; editing?: boolean; idPrefix?: string }) {
  const { state, pending, onSubmit } = useKeptForm<ReferralFormState>(action, {});
  const e = state.errors ?? {};
  const v = initial ?? { name: '', type: 'hospital', specialties: '', address: '', phone: '', altPhone: '', email: '', contactPerson: '', distanceKm: '', isActive: true };
  return (
    <form method="post" key={editing ? 'edit' : (state.saved ?? 'new')} onSubmit={onSubmit} noValidate className="space-y-4">
      <Notice state={state} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Field id={`${idPrefix}name`} name="name" defaultValue={v.name} maxLength={150} label="Name *" error={e.name} />
        <Select id={`${idPrefix}type`} name="type" label="Type" defaultValue={v.type} options={Object.entries(HOSPITAL_TYPES)} error={e.type} />
        <Field id={`${idPrefix}distanceKm`} name="distanceKm" type="number" step="0.1" min={0} max={9999} defaultValue={v.distanceKm} label="Distance (km)" error={e.distanceKm} />
        <Field id={`${idPrefix}specialties`} name="specialties" defaultValue={v.specialties} maxLength={255} label="Specialties" error={e.specialties} />
        <Field id={`${idPrefix}phone`} name="phone" defaultValue={v.phone} maxLength={40} label="Phone" error={e.phone} />
        <Field id={`${idPrefix}altPhone`} name="altPhone" defaultValue={v.altPhone} maxLength={40} label="Other phone" error={e.altPhone} />
        <Field id={`${idPrefix}email`} name="email" type="email" defaultValue={v.email} maxLength={150} label="Email" error={e.email} />
        <Field id={`${idPrefix}contactPerson`} name="contactPerson" defaultValue={v.contactPerson} maxLength={150} label="Contact person" error={e.contactPerson} />
        <Field id={`${idPrefix}address`} name="address" defaultValue={v.address} maxLength={500} label="Address" error={e.address} />
      </div>
      {editing ? <label className="flex items-center gap-2 text-sm"><input type="hidden" name="isActive" value="off" /><input type="checkbox" name="isActive" value="on" defaultChecked={v.isActive} className="h-4 w-4 rounded border-line accent-brand-600" /> Offer this hospital when making a referral</label> : null}
      <Button type="submit" disabled={pending}>{pending ? 'Saving…' : editing ? 'Save changes' : 'Add to the directory'}</Button>
    </form>
  );
}

export function RemoveHospital({ run, name }: { run: () => Promise<ReferralFormState>; name: string }) {
  const [result, setResult] = useState<ReferralFormState>({});
  const [busy, start] = useTransition();
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <Button type="button" variant="danger" className="h-8 px-3 text-xs" disabled={busy} onClick={() => { if (window.confirm(`Remove ${name} from the directory?`)) start(async () => setResult(await run())); }}>{busy ? 'Removing…' : 'Remove'}</Button>
      {result.saved ? <span role="status" className="text-xs text-success">{result.saved}</span> : null}
      {result.message ? <span role="alert" className="text-xs text-danger">{result.message}</span> : null}
    </span>
  );
}
