import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Pencil, TriangleAlert } from 'lucide-react';
import { Button, buttonClass } from '@/components/ui/button';
import { inputClass } from '@/components/ui/field';
import { recordAudit } from '@/lib/audit';
import { can, requirePermission } from '@/lib/auth/session';
import { ageLabel, archiveLabel, ARCHIVE_STATUSES, bmi, fullName, groupLabelFor } from '@/lib/domain/patients/rules';
import { archivePatient, restorePatient } from '@/lib/patients/actions';
import { addAllergy, addCondition, addGuardian, addMedication, removeAllergy, removeCondition, removeGuardian, removeMedication } from '@/lib/patients/medical-actions';
import { medicalRecord } from '@/lib/patients/medical';
import { getPatient } from '@/lib/patients/queries';
import { ALLERGY_TYPES, CONDITION_CATEGORIES, SEVERITIES } from '@/lib/domain/patients/medical';
import { AddAllergy, AddCondition, AddGuardian, AddMedication, RemoveLine } from './record-sections';
import { getTerms } from '@/lib/terminology';
import { todayIso } from '@/lib/time';

export const metadata: Metadata = { title: 'Patient' };

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-muted">{label}</dt>
      <dd className="mt-0.5 text-sm text-ink">{children || <span className="text-subtle">–</span>}</dd>
    </div>
  );
}

export default async function PatientPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ registered?: string; updated?: string }> }) {
  const session = await requirePermission('patients.view');
  const [{ id }, flags, terms] = await Promise.all([params, searchParams, getTerms(session.user.schoolId)]);
  const f = terms.features;
  const found = await getPatient(session.user.schoolId, Number(id));
  if (!found) notFound();
  const p = found.patient;
  const name = fullName(p);
  await recordAudit({ event: 'view', schoolId: session.user.schoolId, userId: session.user.id, userName: session.user.name, type: 'patients', id: p.id, patientId: p.id, description: `Opened record of ${name}` });

  const today = todayIso();
  const canMedical = can(session, 'patients.medical');
  const archived = p.status !== 'active';
  const canEditMedical = can(session, 'patients.medical_edit');
  const canEditContacts = can(session, 'patients.update');
  const record = canMedical ? await medicalRecord(p.id) : null;
  const bmiValue = bmi(p.heightCm ? Number(p.heightCm) : null, p.weightKg ? Number(p.weightKg) : null);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {flags.registered ? (
        <p role="status" className="rounded-xl bg-success-soft px-4 py-3 text-sm text-success">
          {name} was registered with clinic number {p.clinicNo}.
        </p>
      ) : null}
      {flags.updated ? (
        <p role="status" className="rounded-xl bg-success-soft px-4 py-3 text-sm text-success">
          Details updated.
        </p>
      ) : null}

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <span aria-hidden="true" className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-100 font-display text-lg font-semibold text-brand-text">
            {`${p.firstName[0] ?? ''}${p.lastName[0] ?? ''}`.toUpperCase()}
          </span>
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight">{name}</h1>
            <p className="text-sm text-muted">
              <span className="font-mono">{p.clinicNo}</span> · {groupLabelFor(terms, { type: p.type, className: found.className, armName: found.armName })} · {ageLabel(p.dateOfBirth, today)}
              {archived ? <span className="ml-2 rounded-full bg-warning-soft px-2 py-0.5 text-xs font-medium capitalize text-warning">{p.status}</span> : null}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
        {f.incidents && can(session, 'incidents.manage') ? <Link href={`/clinic/incidents/new?patient=${p.id}`} className={buttonClass('secondary')}>Report an incident</Link> : null}
        {f.contactLog && can(session, 'contacts.manage') ? <Link href={`/clinic/contacts?patient=${p.id}`} className={buttonClass('secondary')}>Log a contact</Link> : null}
        {can(session, 'patients.update') ? (
          <Link href={`/patients/${p.id}/edit`} className={buttonClass('secondary')}>
            <Pencil className="h-4 w-4" aria-hidden="true" /> Edit
          </Link>
        ) : null}
        </div>
      </header>

      {canMedical && p.hasAlert ? (
        <p role="alert" className="flex items-center gap-2 rounded-xl bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
          <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" /> This patient has a health alert (severe allergy or serious condition).
        </p>
      ) : null}

      <section aria-labelledby="details" className="rounded-card bg-surface p-5 shadow-card">
        <h2 id="details" className="mb-4 font-display text-base font-semibold">
          Details
        </h2>
        <dl className="grid gap-4 sm:grid-cols-3">
          <Item label="Gender"><span className="capitalize">{p.gender}</span></Item>
          <Item label="Date of birth">{p.dateOfBirth}</Item>
          <Item label="Type">{terms.category(p.type)}</Item>
          <Item label={terms.one('idNumber')}>{p.admissionNo}</Item>
          <Item label={terms.t('{StaffMember} number')}>{p.staffNo}</Item>
          {f.admissionPeriod ? <Item label="Year of admission">{found.admissionSession}</Item> : null}
          {f.groups ? <Item label={terms.one('group')}>{found.className}</Item> : null}
          {f.subgroups ? <Item label={terms.one('subgroup')}>{found.armName}</Item> : null}
          {f.houses ? <Item label={terms.one('house')}>{found.houseName}</Item> : null}
          {f.boarding ? <Item label="Residence"><span className="capitalize">{p.residence}</span></Item> : null}
          {f.boarding ? <Item label={terms.one('hostel')}>{found.hostelName}</Item> : null}
          <Item label="Phone">{p.phone}</Item>
          <Item label="Address">{p.address}</Item>
        </dl>
      </section>

      {canMedical ? (
        <section aria-labelledby="health" className="rounded-card bg-surface p-5 shadow-card">
          <h2 id="health" className="mb-4 font-display text-base font-semibold">
            Health basics
          </h2>
          <dl className="grid gap-4 sm:grid-cols-3">
            <Item label="Blood group">{p.bloodGroup}</Item>
            <Item label="Genotype">{p.genotype}</Item>
            <Item label="BMI">{bmiValue}</Item>
            <Item label="Height">{p.heightCm ? `${p.heightCm} cm` : ''}</Item>
            <Item label="Weight">{p.weightKg ? `${p.weightKg} kg` : ''}</Item>
            <Item label="Disabilities">{p.disabilities}</Item>
            <Item label="Special needs">{p.specialNeeds}</Item>
          </dl>
        </section>
      ) : null}

      {record ? (
        <section aria-labelledby="record" className="space-y-6 rounded-card bg-surface p-5 shadow-card">
          <h2 id="record" className="font-display text-base font-semibold">Medical record</h2>

          <div>
            <h3 className="text-sm font-semibold">Allergies</h3>
            {record.allergies.length === 0 ? <p className="mt-1 text-sm text-muted">No allergies recorded.</p> : (
              <ul className="mt-2 divide-y divide-line text-sm">
                {record.allergies.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span>
                      <span className="font-medium">{a.allergen}</span> <span className="text-muted">· {ALLERGY_TYPES[a.type as keyof typeof ALLERGY_TYPES] ?? a.type}{a.reaction ? ` · ${a.reaction}` : ''}</span>
                      <span className={`ml-2 rounded-full px-2 py-0.5 text-xs font-semibold ${a.severity === 'severe' ? 'bg-danger-soft text-danger' : a.severity === 'moderate' ? 'bg-warning-soft text-warning' : 'bg-surface-2 text-muted'}`}>{SEVERITIES[a.severity as keyof typeof SEVERITIES] ?? a.severity}</span>
                    </span>
                    {canEditMedical ? <RemoveLine what={`the allergy to ${a.allergen}`} run={removeAllergy.bind(null, p.id, a.id)} /> : null}
                  </li>
                ))}
              </ul>
            )}
            {canEditMedical ? <AddAllergy action={addAllergy.bind(null, p.id)} /> : null}
          </div>

          <div>
            <h3 className="text-sm font-semibold">Conditions</h3>
            {record.conditions.length === 0 ? <p className="mt-1 text-sm text-muted">No conditions recorded.</p> : (
              <ul className="mt-2 divide-y divide-line text-sm">
                {record.conditions.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span>
                      <span className="font-medium">{c.name}</span> <span className="text-muted">· {CONDITION_CATEGORIES[c.category as keyof typeof CONDITION_CATEGORIES] ?? c.category}{c.sinceYear ? ` · since ${c.sinceYear}` : ''}</span>
                      {c.isSerious ? <span className="ml-2 rounded-full bg-danger-soft px-2 py-0.5 text-xs font-semibold text-danger">Serious</span> : null}
                    </span>
                    {canEditMedical ? <RemoveLine what={c.name} run={removeCondition.bind(null, p.id, c.id)} /> : null}
                  </li>
                ))}
              </ul>
            )}
            {canEditMedical ? <AddCondition action={addCondition.bind(null, p.id)} /> : null}
          </div>

          <div>
            <h3 className="text-sm font-semibold">Long-term medicines</h3>
            {record.medications.length === 0 ? <p className="mt-1 text-sm text-muted">No long-term medicines recorded.</p> : (
              <ul className="mt-2 divide-y divide-line text-sm">
                {record.medications.map((m) => (
                  <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span><span className="font-medium">{m.drugName}</span> <span className="text-muted">{[m.dose, m.frequency, m.indication].filter(Boolean).join(' · ')}</span></span>
                    {canEditMedical ? <RemoveLine what={m.drugName} run={removeMedication.bind(null, p.id, m.id)} /> : null}
                  </li>
                ))}
              </ul>
            )}
            {canEditMedical ? <AddMedication action={addMedication.bind(null, p.id)} /> : null}
          </div>
        </section>
      ) : null}

      <section aria-labelledby="guardians" className="rounded-card bg-surface p-5 shadow-card">
        <h2 id="guardians" className="mb-4 font-display text-base font-semibold">
          {terms.many('guardian')}
        </h2>
        {found.guardians.length === 0 ? (
          <p className="text-sm text-muted">No guardian recorded.</p>
        ) : (
          <ul className="divide-y divide-line">
            {found.guardians.map((g) => (
              <li key={g.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm first:pt-0 last:pb-0">
                <span>
                  <span className="font-medium">{g.name}</span>
                  {g.relationship ? <span className="text-muted"> · {g.relationship}</span> : null}
                  {g.isPreferred ? <span className="ml-2 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-text">Preferred</span> : null}
                </span>
                <span className="flex items-center gap-3"><span className="text-muted">{[g.phone, g.email].filter(Boolean).join(' · ')}</span>{canEditContacts ? <RemoveLine what={g.name} run={removeGuardian.bind(null, p.id, g.id)} /> : null}</span>
              </li>
            ))}
          </ul>
        )}
        {canEditContacts ? <AddGuardian action={addGuardian.bind(null, p.id)} one={terms.one('guardian')} /> : null}
      </section>

      {can(session, 'patients.archive') ? (
        <section aria-labelledby="archive" className="rounded-card border border-line p-5">
          <h2 id="archive" className="mb-3 font-display text-base font-semibold">
            {archived ? 'Restore this record' : 'Archive this record'}
          </h2>
          {archived ? (
            <form action={restorePatient.bind(null, p.id)} className="flex flex-wrap items-center gap-3">
              <p className="text-sm text-muted">{p.archiveReason ?? 'Archived.'} The record is kept and can be put back on the active register.</p>
              <Button type="submit" variant="secondary">Restore to active register</Button>
            </form>
          ) : (
            <form action={archivePatient.bind(null, p.id)} className="flex flex-wrap items-end gap-3">
              <label className="text-sm">
                <span className="mb-1 block font-medium">Reason</span>
                <select name="status" defaultValue="graduated" className={`${inputClass} h-10 w-44`}>
                  {ARCHIVE_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {archiveLabel(terms, s)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="min-w-48 flex-1 text-sm">
                <span className="mb-1 block font-medium">Note (optional)</span>
                <input name="archiveReason" maxLength={255} className={`${inputClass} h-10`} />
              </label>
              <Button type="submit" variant="danger">Archive</Button>
            </form>
          )}
        </section>
      ) : null}
    </div>
  );
}
