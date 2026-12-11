import { AlertTriangle, ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { recordAudit } from '@/lib/audit';
import { can, requirePermission } from '@/lib/auth/session';
import { DISCHARGE_OUTCOMES, hoursAdmitted, lengthLabel, MEALS, nextObservationDue } from '@/lib/domain/sickbay/rules';
import { bloodPressure } from '@/lib/domain/vitals/rules';
import { env } from '@/lib/env';
import { medicalRecord } from '@/lib/patients/medical';
import { dischargePatient, moveBed, recordObservation } from '@/lib/sickbay/actions';
import { freeBeds, getAdmission } from '@/lib/sickbay/queries';
import { getTerms } from '@/lib/terminology';
import { formatDateTime } from '@/lib/time';
import { DischargeForm, MoveForm, ObservationForm } from '../../_components/forms';

export const metadata: Metadata = { title: 'Admission' };

export default async function AdmissionPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ done?: string }> }) {
  const session = await requirePermission('sickbay.manage');
  const schoolId = session.user.schoolId;
  const [{ id: raw }, { done }, terms] = await Promise.all([params, searchParams, getTerms(schoolId)]);
  if (!terms.features.sickBay) notFound();
  const id = Number.parseInt(raw, 10);
  if (!Number.isInteger(id) || id < 1) notFound();
  const a = await getAdmission(schoolId, id, terms);
  if (!a) notFound();
  const [record, beds] = await Promise.all([medicalRecord(a.patient.id), a.status === 'admitted' ? freeBeds(schoolId) : Promise.resolve([])]);
  await recordAudit({ event: 'view', schoolId, userId: session.user.id, userName: session.user.name, type: 'sickbay_admissions', id: a.id, patientId: a.patient.id, description: `Opened sick bay admission ${a.admissionNo}` });
  const tz = env().CLINIC_TIMEZONE;
  const now = new Date();
  const active = a.status === 'admitted';
  const due = nextObservationDue(a.status, a.admittedAt, a.observations[0]?.observedAt ?? null, a.obsIntervalMinutes);
  const fluidIn = a.observations.filter((o) => now.getTime() - new Date(o.observedAt).getTime() < 86_400_000).reduce((s, o) => s + (o.fluidIntakeMl ?? 0), 0);
  const severeAllergies = record.allergies.filter((x) => x.severity === 'severe');
  return (
    <div className="space-y-5">
      <Link href="/sick-bay" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> {terms.t('{Bed} board')}</Link>
      {done === 'admitted' ? <p role="status" className="rounded-xl bg-success-soft px-4 py-3 text-sm text-success">Admitted. Record the first observation below.</p> : null}
      {severeAllergies.length > 0 ? (
        <p role="alert" className="flex items-start gap-2 rounded-xl bg-danger-soft px-4 py-3 text-sm font-medium text-danger"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> Severe allergy: {severeAllergies.map((x) => x.allergen).join(', ')}</p>
      ) : null}
      <header className="rounded-card bg-surface p-5 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight"><Link href={`/patients/${a.patient.id}`} className="hover:text-brand-text">{a.patient.name}</Link></h1>
            <p className="text-sm text-muted">{a.patient.group} · {a.patient.clinicNo} · {a.admissionNo}</p>
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${active ? 'bg-warning-soft text-warning' : 'bg-surface-2 text-muted'}`}>{active ? 'In the sick bay' : 'Discharged'}</span>
        </div>
        <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-4">
          <div><dt className="text-xs uppercase tracking-wide text-muted">Admitted</dt><dd>{formatDateTime(a.admittedAt, tz)}<span className="block text-xs text-muted">by {a.admitter ?? 'unknown'} · {lengthLabel(hoursAdmitted(a.admittedAt, a.dischargedAt, now))}</span></dd></div>
          <div><dt className="text-xs uppercase tracking-wide text-muted">Bed</dt><dd>{a.bedLabel ? `${a.bedLabel} (${a.ward})` : 'No bed yet'}</dd></div>
          <div><dt className="text-xs uppercase tracking-wide text-muted">Next observation</dt><dd className={due && new Date(due) < now ? 'font-semibold text-danger' : ''}>{due ? formatDateTime(due, tz) : '–'}<span className="block text-xs text-muted">every {a.obsIntervalMinutes} min</span></dd></div>
          <div><dt className="text-xs uppercase tracking-wide text-muted">Fluids in, last 24 h</dt><dd>{fluidIn} mL</dd></div>
        </dl>
        <p className="mt-4 whitespace-pre-line text-sm"><span className="text-xs font-medium uppercase tracking-wide text-muted">Reason </span>{a.reason}</p>
        {a.visitId ? <p className="mt-2 text-sm"><Link href={`/clinic/visits/${a.visitId}`} className="text-brand-text hover:underline">Open the clinic visit</Link></p> : null}
        {record.conditions.some((c) => c.isActive) ? <p className="mt-2 text-sm text-muted">Conditions: {record.conditions.filter((c) => c.isActive).map((c) => c.name).join(', ')}</p> : null}
      </header>

      {active ? (
        <section aria-labelledby="obs-title" className="space-y-3 rounded-card bg-surface p-5 shadow-card">
          <h2 id="obs-title" className="font-display text-lg font-semibold">Record an observation</h2>
          <ObservationForm action={recordObservation.bind(null, a.id)} />
        </section>
      ) : (
        <section className="rounded-card bg-surface p-5 shadow-card">
          <h2 className="font-display text-lg font-semibold">Discharged: {DISCHARGE_OUTCOMES[a.dischargeOutcome as keyof typeof DISCHARGE_OUTCOMES] ?? a.dischargeOutcome}</h2>
          <p className="mt-1 text-sm text-muted">{a.dischargedAt ? formatDateTime(a.dischargedAt, tz) : ''} · by {a.discharger ?? 'unknown'}</p>
          <p className="mt-2 whitespace-pre-line text-sm">{a.dischargeSummary}</p>
        </section>
      )}

      <section aria-labelledby="log-title" className="space-y-3">
        <h2 id="log-title" className="font-display text-lg font-semibold">Observations</h2>
        <div className="overflow-x-auto rounded-card bg-surface shadow-card">
          <table className="w-full min-w-[56rem] text-left text-sm">
            <caption className="sr-only">Observations, newest first</caption>
            <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
              <tr>
                {['When', 'Temp', 'BP', 'Pulse', 'Resp', 'SpO₂', 'Sugar', 'Pain', 'Meal', 'Fluids in/out', 'Note'].map((h) => <th key={h} scope="col" className="px-3 py-3 font-semibold">{h}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {a.observations.map((o) => {
                const v = o.vital;
                const flagged = (k: string) => (v?.flags && k in v.flags ? 'font-semibold text-danger' : '');
                return (
                  <tr key={o.id} className="align-top">
                    <td className="whitespace-nowrap px-3 py-2.5 text-muted">{formatDateTime(o.observedAt, tz)}<span className="block text-xs">{o.by ?? ''}</span></td>
                    <td className={`px-3 py-2.5 tabular-nums ${flagged('temperature_c')}`}>{v?.temperatureC ?? '–'}</td>
                    <td className={`px-3 py-2.5 tabular-nums ${flagged('systolic')} ${flagged('diastolic')}`}>{v ? (bloodPressure(v.systolic, v.diastolic) ?? '–') : '–'}</td>
                    <td className={`px-3 py-2.5 tabular-nums ${flagged('pulse')}`}>{v?.pulse ?? '–'}</td>
                    <td className={`px-3 py-2.5 tabular-nums ${flagged('resp_rate')}`}>{v?.respRate ?? '–'}</td>
                    <td className={`px-3 py-2.5 tabular-nums ${flagged('spo2')}`}>{v?.spo2 ?? '–'}</td>
                    <td className={`px-3 py-2.5 tabular-nums ${flagged('glucose_mgdl')}`}>{v?.glucoseMgdl ?? '–'}</td>
                    <td className={`px-3 py-2.5 tabular-nums ${flagged('pain_score')}`}>{v?.painScore ?? '–'}</td>
                    <td className="px-3 py-2.5">{o.meal ? MEALS[o.meal as keyof typeof MEALS] ?? o.meal : '–'}</td>
                    <td className="px-3 py-2.5 tabular-nums">{o.fluidIntakeMl ?? '–'} / {o.urineOutputMl ?? '–'}</td>
                    <td className="max-w-[16rem] px-3 py-2.5 text-muted">{o.notes ?? ''}</td>
                  </tr>
                );
              })}
              {a.observations.length === 0 ? <tr><td colSpan={11} className="px-4 py-10 text-center text-muted">Nothing recorded yet.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </section>

      {active ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <section aria-labelledby="move-title" className="space-y-3 rounded-card bg-surface p-5 shadow-card">
            <h2 id="move-title" className="font-display text-lg font-semibold">{a.bedLabel ? 'Move to another bed' : 'Give a bed'}</h2>
            <MoveForm action={moveBed.bind(null, a.id)} beds={beds} />
          </section>
          <section aria-labelledby="dis-title" className="space-y-3 rounded-card bg-surface p-5 shadow-card">
            <h2 id="dis-title" className="font-display text-lg font-semibold">Discharge</h2>
            {can(session, 'referrals.manage') ? <p className="text-xs text-muted">Choosing “Referred to hospital” takes you on to the referral.</p> : null}
            <DischargeForm action={dischargePatient.bind(null, a.id)} />
          </section>
        </div>
      ) : null}
    </div>
  );
}
