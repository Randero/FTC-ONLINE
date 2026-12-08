import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { PhoneCall, TriangleAlert } from 'lucide-react';
import { PriorityBadge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { inputClass } from '@/components/ui/field';
import { recordAudit } from '@/lib/audit';
import { can, requirePermission } from '@/lib/auth/session';
import { ageLabel, classLabel, fullName } from '@/lib/domain/patients/rules';
import { canViewRestricted, formatMinutes, isOpen, OUTCOMES, PRIORITIES, RESTRICTED_CATEGORIES, SENT_BY, waitingMinutes } from '@/lib/domain/visits/rules';
import { formatDateTime, parseTimestamp, todayIso } from '@/lib/time';
import { callVisit, cancelVisit, changePriority } from '@/lib/visits/actions';
import { getVisit } from '@/lib/visits/queries';

export const metadata: Metadata = { title: 'Visit' };

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-muted">{label}</dt>
      <dd className="mt-0.5 text-sm">{children || <span className="text-subtle">–</span>}</dd>
    </div>
  );
}

export default async function VisitPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ emergency?: string; frequent?: string; already?: string }> }) {
  const session = await requirePermission('visits.view');
  const [{ id }, flags] = await Promise.all([params, searchParams]);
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

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {flags.emergency ? <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm font-semibold text-danger">Signed in as an EMERGENCY and moved to the top of the queue.</p> : null}
      {flags.already ? <p role="status" className="rounded-xl bg-warning-soft px-4 py-3 text-sm text-warning">{fullName(patient)} is already signed in. This is the current visit.</p> : null}
      {flags.frequent ? <p role="status" className="rounded-xl bg-violet-soft px-4 py-3 text-sm text-violet">Frequent visitor: visit {flags.frequent} this term.</p> : null}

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
            {' · '}{classLabel({ type: patient.type, className: found.className, armName: found.armName })} · {ageLabel(patient.dateOfBirth, todayIso())} · <span className="font-mono text-xs">{patient.clinicNo}</span>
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
          <Item label="Sent by">{SENT_BY[visit.sentBy as keyof typeof SENT_BY] ?? visit.sentBy}{visit.sentByName ? ` (${visit.sentByName})` : ''}</Item>
          <Item label="Attended by">{found.attendedBy}</Item>
          <Item label="Signed in by">{found.createdBy}</Item>
          <Item label="More detail">{visit.complaintDetails}</Item>
          <Item label="Outcome">{visit.outcome ? OUTCOMES[visit.outcome as keyof typeof OUTCOMES] ?? visit.outcome : ''}</Item>
          <Item label="Notes">{visit.outcomeNotes}</Item>
        </dl>
      </section>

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
