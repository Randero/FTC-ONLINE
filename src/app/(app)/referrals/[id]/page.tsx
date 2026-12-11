import { AlertTriangle, ArrowLeft, Printer } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { buttonClass } from '@/components/ui/button';
import { recordAudit } from '@/lib/audit';
import { can, requirePermission } from '@/lib/auth/session';
import { REFERRAL_STATUSES, statusTone, TRANSPORTS, URGENCIES, urgencyTone } from '@/lib/domain/referrals/rules';
import { env } from '@/lib/env';
import { recordResult } from '@/lib/referrals/actions';
import { getReferral } from '@/lib/referrals/queries';
import { getTerms } from '@/lib/terminology';
import { formatDateTime } from '@/lib/time';
import { ResultForm } from '../_components/forms';

export const metadata: Metadata = { title: 'Referral' };

const TONES = { success: 'bg-success-soft text-success', info: 'bg-info-soft text-info', warning: 'bg-warning-soft text-warning', danger: 'bg-danger-soft text-danger', muted: 'bg-surface-2 text-muted' } as const;

export default async function ReferralPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ done?: string }> }) {
  const session = await requirePermission('referrals.view');
  const schoolId = session.user.schoolId;
  const [{ id: raw }, { done }, terms] = await Promise.all([params, searchParams, getTerms(schoolId)]);
  if (!terms.features.referrals) notFound();
  const id = Number.parseInt(raw, 10);
  if (!Number.isInteger(id) || id < 1) notFound();
  const r = await getReferral(schoolId, id, terms);
  if (!r) notFound();
  await recordAudit({ event: 'view', schoolId, userId: session.user.id, userName: session.user.name, type: 'referrals', id: r.id, patientId: r.patient.id, description: `Opened referral ${r.referralNo}` });
  const tz = env().CLINIC_TIMEZONE;
  const severe = r.allergies.filter((a) => a.severity === 'severe');
  const facts: [string, string][] = [
    ['Referred', `${formatDateTime(r.referredAt, tz)} by ${r.referrer ?? 'unknown'}`],
    ['Transport', r.transport ? (TRANSPORTS[r.transport as keyof typeof TRANSPORTS] ?? r.transport) : '–'],
    ['Escort', r.escort ?? r.escortName ?? '–'],
    ['Left the clinic', r.departedAt ? formatDateTime(r.departedAt, tz) : '–'],
    ['Parent told', r.parentNotified ? `Yes${r.parentNotifiedAt ? `, ${formatDateTime(r.parentNotifiedAt, tz)}` : ''}${r.parentNotifiedHow ? ` (${r.parentNotifiedHow})` : ''}${r.notifier ? ` by ${r.notifier}` : ''}` : 'Not yet'],
  ];
  return (
    <div className="space-y-5">
      <Link href="/referrals" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Hospital referrals</Link>
      {done === 'created' ? <p role="status" className="rounded-xl bg-success-soft px-4 py-3 text-sm text-success">Referral created. Print the letter for the escort to carry.</p> : null}
      {severe.length > 0 ? <p role="alert" className="flex items-start gap-2 rounded-xl bg-danger-soft px-4 py-3 text-sm font-medium text-danger"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> Severe allergy: {severe.map((a) => a.allergen).join(', ')}</p> : null}

      <header className="space-y-4 rounded-card bg-surface p-5 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight"><Link href={`/patients/${r.patient.id}`} className="hover:text-brand-text">{r.patient.name}</Link></h1>
            <p className="text-sm text-muted">{r.patient.group} · {r.patient.clinicNo} · {r.referralNo}{r.visitNo ? <> · visit <Link href={`/clinic/visits/${r.visitId}`} className="text-brand-text hover:underline">{r.visitNo}</Link></> : null}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${TONES[urgencyTone(r.urgency)]}`}>{URGENCIES[r.urgency as keyof typeof URGENCIES] ?? r.urgency}</span>
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${TONES[statusTone(r.status)]}`}>{REFERRAL_STATUSES[r.status as keyof typeof REFERRAL_STATUSES] ?? r.status}</span>
            <Link href={`/referrals/${r.id}/letter`} className={buttonClass('secondary')}><Printer className="h-4 w-4" aria-hidden="true" /> Print the letter</Link>
          </div>
        </div>
        <p className="text-sm"><span className="text-xs font-medium uppercase tracking-wide text-muted">Referred to </span><b>{r.hospital.name}</b>{r.hospital.address ? <span className="text-muted"> · {r.hospital.address}</span> : null}{r.hospital.phone ? <span className="text-muted"> · {r.hospital.phone}</span> : null}</p>
        <dl className="grid gap-4 text-sm sm:grid-cols-3 lg:grid-cols-5">{facts.map(([k, v]) => <div key={k}><dt className="text-xs uppercase tracking-wide text-muted">{k}</dt><dd>{v}</dd></div>)}</dl>
      </header>

      <section aria-labelledby="why" className="space-y-4 rounded-card bg-surface p-5 shadow-card">
        <h2 id="why" className="font-display text-lg font-semibold">Why they were referred</h2>
        {([['Reason', r.reason], ['Clinical findings', r.findings], ['Treatment given at the clinic', r.treatmentGiven]] as const).map(([k, v]) => (
          <div key={k}><h3 className="text-xs font-medium uppercase tracking-wide text-muted">{k}</h3><p className="mt-1 whitespace-pre-line text-sm">{v || 'Not recorded'}</p></div>
        ))}
      </section>

      <section aria-labelledby="result" className="space-y-4 rounded-card bg-surface p-5 shadow-card">
        <h2 id="result" className="font-display text-lg font-semibold">What the hospital found</h2>
        {can(session, 'referrals.manage') ? (
          <ResultForm
            action={recordResult.bind(null, r.id)}
            initial={{ status: r.status, hospitalDiagnosis: r.hospitalDiagnosis ?? '', hospitalTreatment: r.hospitalTreatment ?? '', admittedOn: r.admittedOn ?? '', dischargedOn: r.dischargedOn ?? '', returnedOn: r.returnedOn ?? '', followUpInstructions: r.followUpInstructions ?? '', parentNotified: r.parentNotified, parentNotifiedHow: r.parentNotifiedHow ?? '' }}
          />
        ) : (
          <dl className="space-y-3 text-sm">
            {([['Hospital diagnosis', r.hospitalDiagnosis], ['Hospital treatment', r.hospitalTreatment], ['Follow-up instructions', r.followUpInstructions]] as const).map(([k, v]) => (
              <div key={k}><dt className="text-xs uppercase tracking-wide text-muted">{k}</dt><dd className="whitespace-pre-line">{v || 'Not recorded'}</dd></div>
            ))}
          </dl>
        )}
      </section>
    </div>
  );
}
