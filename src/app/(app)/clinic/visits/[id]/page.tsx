import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { PhoneCall, TriangleAlert } from 'lucide-react';
import { PriorityBadge, StatusBadge } from '@/components/ui/badge';
import { Button, buttonClass } from '@/components/ui/button';
import { inputClass } from '@/components/ui/field';
import { recordAudit } from '@/lib/audit';
import { can, requirePermission } from '@/lib/auth/session';
import { ageLabel, fullName, groupLabelFor } from '@/lib/domain/patients/rules';
import { canViewRestricted, formatMinutes, isOpen, outcomeLabel, PRIORITIES, RESTRICTED_CATEGORIES, sentByLabel, waitingMinutes } from '@/lib/domain/visits/rules';
import { ageDecimal, bloodPressure } from '@/lib/domain/vitals/rules';
import { getTerms } from '@/lib/terminology';
import { formatDateTime, parseTimestamp, todayIso } from '@/lib/time';
import { callVisit, cancelVisit, changePriority } from '@/lib/visits/actions';
import { getConsultation, listDiagnosisChoices } from '@/lib/visits/consultation';
import { getVisit } from '@/lib/visits/queries';
import { getNormalRanges, listVisitVitals } from '@/lib/visits/vitals';
import { recordVitals } from '@/lib/visits/vitals-actions';
import { ConsultationSections } from './consultation-sections';
import { VitalsForm } from './vitals-form';
import { ExcuseSlipForm } from './excuse-slip-form';
import { issueExcuseSlip } from '@/lib/excuse-slips/actions';
import { slipsForVisit } from '@/lib/excuse-slips/queries';
import { labForVisit } from '@/lib/laboratory/queries';
import { prescriptionsForVisit } from '@/lib/pharmacy/rx-queries';
import { PRESCRIPTION_STATUSES } from '@/lib/domain/pharmacy/prescribing';
import { LAB_STATUSES } from '@/lib/domain/laboratory/rules';

export const metadata: Metadata = { title: 'Visit' };

const DONE_MESSAGES: Record<string, string> = {
  note: 'Consultation note saved.',
  amended: 'Amendment saved. The original note is kept in the history.',
  reviewed: 'Note reviewed and countersigned.',
  diagnosis: 'Diagnosis added.',
  'diagnosis-removed': 'Diagnosis removed (kept in the audit trail).',
  test: 'Test result recorded.',
  treatment: 'Treatment recorded.',
  prescribed: 'Prescription sent to the pharmacy.',
  completed: 'Visit completed.',
  reopened: 'Visit reopened.',
};

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-muted">{label}</dt>
      <dd className="mt-0.5 text-sm">{children || <span className="text-subtle">–</span>}</dd>
    </div>
  );
}

export default async function VisitPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ emergency?: string; frequent?: string; already?: string; vitals?: string; done?: string }> }) {
  const session = await requirePermission('visits.view');
  const [{ id }, flags, terms] = await Promise.all([params, searchParams, getTerms(session.user.schoolId)]);
  const found = await getVisit(session.user.schoolId, Number(id));
  if (!found) notFound();
  const { visit, patient } = found;
  // a restricted visit is closed to everyone not named for its category
  if (!canViewRestricted(visit.restrictedCategory, session.restrictedAccess)) redirect('/forbidden');

  await recordAudit({ event: 'view', schoolId: session.user.schoolId, userId: session.user.id, userName: session.user.name, type: 'visits', id: visit.id, patientId: patient.id, description: `Opened visit ${visit.visitNo} of ${fullName(patient)}` });

  const timeZone = process.env.CLINIC_TIMEZONE || 'Africa/Lagos';
  const arrived = parseTimestamp(visit.arrivedAt);
  const open = isOpen(visit.status);
  const waited = waitingMinutes(arrived, visit.calledAt ? parseTimestamp(visit.calledAt) : null, visit.completedAt ? parseTimestamp(visit.completedAt) : null, new Date());
  const canTriage = can(session, 'visits.triage');
  const [readings, ranges] = await Promise.all([listVisitVitals(session.user.schoolId, visit.id), getNormalRanges(session.user.schoolId)]);
  const medical = can(session, 'patients.medical');
  const [consultation, diagnosisChoices] = medical ? await Promise.all([getConsultation(session.user.schoolId, visit.id), listDiagnosisChoices(session.user.schoolId)]) : [null, []];
  const showSlips = can(session, 'visits.outcome') && terms.features.excuseSlips && visit.status !== 'cancelled';
  const issuedSlips = showSlips ? await slipsForVisit(session.user.schoolId, visit.id) : [];
  const showLab = can(session, 'lab.request') && terms.features.laboratory && visit.status !== 'cancelled';
  const labRequestsHere = can(session, 'lab.view') && terms.features.laboratory ? await labForVisit(session.user.schoolId, visit.id) : [];
  const showRx = can(session, 'prescriptions.create') && terms.features.pharmacy && visit.status !== 'cancelled';
  const prescriptionsHere = (showRx || (can(session, 'pharmacy.view', 'pharmacy.dispense') && terms.features.pharmacy)) && medical ? await prescriptionsForVisit(session.user.schoolId, visit.id) : [];
  const age = ageDecimal(patient.dateOfBirth, todayIso());
  const kept = visit.status !== 'cancelled';
  const nextSteps = [
    can(session, 'sickbay.manage') && terms.features.sickBay && kept ? { href: `/sick-bay/admit?visit=${visit.id}`, label: `Admit to the ${terms.one('sickbay').toLowerCase()}` } : null,
    can(session, 'referrals.manage') && terms.features.referrals && kept ? { href: `/referrals/new?visit=${visit.id}`, label: 'Refer to a hospital' } : null,
    can(session, 'emergencies.manage') && terms.features.emergency && kept ? { href: `/emergency/records/new?patient=${patient.id}&visit=${visit.id}`, label: 'Record an emergency' } : null,
  ].filter((n): n is { href: string; label: string } => n !== null);
  const cell = (r: (typeof readings)[number], key: string, value: number | string | null) => {
    const flag = r.flags[key];
    return (
      <td className={`px-3 py-2 ${flag ? (flag.status === 'high' ? 'font-semibold text-danger' : 'font-semibold text-info') : ''}`} title={flag?.message}>
        {value ?? '–'}
      </td>
    );
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {flags.emergency ? <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm font-semibold text-danger">Signed in as an EMERGENCY and moved to the top of the queue.</p> : null}
      {flags.already ? <p role="status" className="rounded-xl bg-warning-soft px-4 py-3 text-sm text-warning">{fullName(patient)} is already signed in. This is the current visit.</p> : null}
      {flags.frequent ? <p role="status" className="rounded-xl bg-violet-soft px-4 py-3 text-sm text-violet">{terms.t(`Frequent visitor: visit ${flags.frequent} this {period}.`)}</p> : null}

      {flags.done ? <p role="status" className="rounded-xl bg-success-soft px-4 py-3 text-sm text-success">{DONE_MESSAGES[flags.done] ?? 'Saved.'}</p> : null}
      {flags.vitals === 'critical' ? <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm font-semibold text-danger">Critical reading recorded. Tell the clinician now.</p> : null}
      {flags.vitals === 'flagged' ? <p role="status" className="rounded-xl bg-warning-soft px-4 py-3 text-sm text-warning">Readings saved. Some are outside the normal range for this age (marked below).</p> : null}
      {flags.vitals === 'ok' ? <p role="status" className="rounded-xl bg-success-soft px-4 py-3 text-sm text-success">Vital signs recorded. All within the normal range.</p> : null}

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm text-muted">{visit.visitNo}</span>
            <PriorityBadge priority={visit.priority} />
            <StatusBadge status={visit.status} />
            {visit.restrictedCategory ? <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-semibold text-muted">{RESTRICTED_CATEGORIES[visit.restrictedCategory as keyof typeof RESTRICTED_CATEGORIES] ?? visit.restrictedCategory}</span> : null}
          </p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight">{visit.complaint}</h1>
          <p className="mt-1 text-sm text-muted">
            <Link href={`/patients/${patient.id}`} className="font-medium text-ink hover:text-brand-text">{fullName(patient)}</Link>
            {' · '}{groupLabelFor(terms, { type: patient.type, className: found.className, armName: found.armName })} · {ageLabel(patient.dateOfBirth, todayIso())} · <span className="font-mono text-xs">{patient.clinicNo}</span>
          </p>
        </div>
        {open && canTriage && visit.status === 'waiting' ? (
          <form action={callVisit.bind(null, visit.id)}>
            <Button type="submit"><PhoneCall className="h-4 w-4" aria-hidden="true" /> Call to triage</Button>
          </form>
        ) : null}
      </header>

      {can(session, 'patients.medical') && patient.hasAlert ? (
        <p role="alert" className="flex items-center gap-2 rounded-xl bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
          <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" /> Health alert on this patient (severe allergy or serious condition).
        </p>
      ) : null}

      <section aria-labelledby="visit-details" className="rounded-card bg-surface p-5 shadow-card">
        <h2 id="visit-details" className="mb-4 font-display text-base font-semibold">Visit details</h2>
        <dl className="grid gap-4 sm:grid-cols-3">
          <Item label="Arrived">{formatDateTime(arrived.toISOString(), timeZone)}</Item>
          <Item label={visit.calledAt ? 'Waited' : 'Waiting'}>{formatMinutes(waited)}</Item>
          <Item label="Called">{visit.calledAt ? formatDateTime(parseTimestamp(visit.calledAt).toISOString(), timeZone) : ''}</Item>
          <Item label="Sent by">{sentByLabel(terms, visit.sentBy)}{visit.sentByName ? ` (${visit.sentByName})` : ''}</Item>
          <Item label="Attended by">{found.attendedBy}</Item>
          <Item label="Signed in by">{found.createdBy}</Item>
          <Item label="More detail">{visit.complaintDetails}</Item>
          <Item label="Outcome">{outcomeLabel(terms, visit.outcome)}</Item>
          <Item label="Notes">{visit.outcomeNotes}</Item>
        </dl>
      </section>

      <section id="triage" aria-labelledby="triage-title" className="rounded-card bg-surface p-5 shadow-card">
        <h2 id="triage-title" className="mb-4 font-display text-base font-semibold">Triage and vital signs</h2>
        {readings.length ? (
          <div className="mb-5 overflow-x-auto">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <caption className="sr-only">Vital signs recorded during this visit</caption>
              <thead className="text-xs uppercase tracking-wide text-muted">
                <tr>
                  {['Time', 'Temp °C', 'BP', 'Pulse', 'Resp.', 'SpO₂ %', 'Glucose', 'Pain', 'Weight', 'By'].map((h) => (
                    <th key={h} scope="col" className="px-3 py-2 font-semibold">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {readings.map((r) => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap px-3 py-2 text-muted">{formatDateTime(r.recordedAt, timeZone)}</td>
                    {cell(r, 'temperature_c', r.temperatureC)}
                    {cell(r, r.flags.systolic ? 'systolic' : 'diastolic', bloodPressure(r.systolic, r.diastolic))}
                    {cell(r, 'pulse', r.pulse)}
                    {cell(r, 'resp_rate', r.respRate)}
                    {cell(r, 'spo2', r.spo2)}
                    {cell(r, 'glucose_mgdl', r.glucoseMgdl)}
                    {cell(r, 'pain_score', r.painScore)}
                    {cell(r, 'weight', r.weightKg ? `${r.weightKg} kg` : null)}
                    <td className="px-3 py-2 text-muted">{r.recordedBy ?? '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mb-4 text-sm text-muted">No readings yet.</p>
        )}
        {canTriage && visit.status !== 'cancelled' ? (
          <VitalsForm action={recordVitals.bind(null, visit.id)} ageYears={age} ranges={ranges} />
        ) : null}
      </section>

      {consultation ? (
        <ConsultationSections
          visit={{ id: visit.id, status: visit.status, outcome: visit.outcome, outcomeNotes: visit.outcomeNotes, completedAt: visit.completedAt ? parseTimestamp(visit.completedAt).toISOString() : null, followUpDate: visit.followUpDate, followUpNotes: visit.followUpNotes, followUpDoneAt: visit.followUpDoneAt }}
          data={consultation}
          choices={diagnosisChoices}
          userId={session.user.id}
          timeZone={timeZone}
          terms={terms}
          can={{ consult: can(session, 'visits.consult'), review: can(session, 'visits.review'), outcome: can(session, 'visits.outcome'), pregnancyTest: session.restrictedAccess.has('reproductive_health') }}
        />
      ) : null}

      {showLab || labRequestsHere.length ? (
        <section aria-labelledby="lab-title" className="rounded-card bg-surface p-5 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="lab-title" className="font-display text-base font-semibold">Laboratory</h2>
            {showLab ? <Link href={`/laboratory/new?visit=${visit.id}`} className="text-sm font-semibold text-brand-text hover:underline">Order a test</Link> : null}
          </div>
          {labRequestsHere.length ? (
            <ul className="mt-3 divide-y divide-line rounded-xl border border-line text-sm">
              {labRequestsHere.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 px-3 py-2">
                  <span><span className="font-mono text-xs">{r.requestNo}</span>{r.priority === 'urgent' ? <span className="ml-2 font-semibold text-danger">Urgent</span> : null}</span>
                  <span className="flex items-center gap-3"><span className="text-muted">{LAB_STATUSES[r.status as keyof typeof LAB_STATUSES] ?? r.status}</span><Link href={`/laboratory/${r.id}`} className="font-semibold text-brand-text hover:underline">Open</Link></span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-muted">No tests ordered for this visit.</p>
          )}
        </section>
      ) : null}

      {showRx || prescriptionsHere.length ? (
        <section aria-labelledby="rx-title" className="rounded-card bg-surface p-5 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="rx-title" className="font-display text-base font-semibold">Prescriptions</h2>
            {showRx ? <Link href={`/clinic/visits/${visit.id}/prescribe`} className="text-sm font-semibold text-brand-text hover:underline">Prescribe</Link> : null}
          </div>
          {prescriptionsHere.length ? (
            <ul className="mt-3 divide-y divide-line rounded-xl border border-line text-sm">
              {prescriptionsHere.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 px-3 py-2">
                  <span><span className="font-mono text-xs">{r.rxNo}</span> <span className="text-muted">{r.lines} {r.lines === 1 ? 'drug' : 'drugs'}</span></span>
                  <span className="flex items-center gap-3"><span className="text-muted">{PRESCRIPTION_STATUSES[r.status as keyof typeof PRESCRIPTION_STATUSES] ?? r.status}</span>{can(session, 'pharmacy.dispense', 'prescriptions.create') ? <Link href={`/pharmacy/prescriptions/${r.id}`} className="font-semibold text-brand-text hover:underline">Open</Link> : null}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-muted">Nothing prescribed on this visit.</p>
          )}
        </section>
      ) : null}

      {nextSteps.length > 0 ? (
        <section aria-labelledby="next-steps" className="rounded-card border border-line p-5">
          <h2 id="next-steps" className="mb-3 font-display text-base font-semibold">Next steps for this visit</h2>
          <div className="flex flex-wrap gap-2">
            {nextSteps.map((n) => <Link key={n.href} href={n.href} className={buttonClass('secondary')}>{n.label}</Link>)}
          </div>
        </section>
      ) : null}

      {showSlips ? <ExcuseSlipForm action={issueExcuseSlip.bind(null, visit.id)} today={todayIso()} issued={issuedSlips} /> : null}

      {open ? (
        <section aria-labelledby="visit-actions" className="rounded-card border border-line p-5">
          <h2 id="visit-actions" className="mb-3 font-display text-base font-semibold">Manage this visit</h2>
          <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
            {canTriage ? (
              <form action={changePriority.bind(null, visit.id)} className="flex items-end gap-2">
                <label className="text-sm">
                  <span className="mb-1 block font-medium">Priority</span>
                  <select name="priority" defaultValue={visit.priority} className={`${inputClass} h-10 w-40`}>
                    {Object.entries(PRIORITIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </label>
                <Button type="submit" variant="secondary">Change</Button>
              </form>
            ) : null}
            {can(session, 'visits.create') ? (
              <form action={cancelVisit.bind(null, visit.id)} className="flex items-end gap-2">
                <label className="text-sm">
                  <span className="mb-1 block font-medium">Cancel this visit</span>
                  <input name="reason" maxLength={500} placeholder="Reason (optional)" className={`${inputClass} h-10 w-60`} />
                </label>
                <Button type="submit" variant="danger">Cancel visit</Button>
              </form>
            ) : null}
          </div>
        </section>
      ) : null}
    </div>
  );
}
