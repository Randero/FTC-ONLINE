import { ArrowLeft, Phone } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PrintButton } from '@/components/print-button';
import { buttonClass } from '@/components/ui/button';
import { recordAudit } from '@/lib/audit';
import { requirePermission } from '@/lib/auth/session';
import { EMERGENCY_TYPES } from '@/lib/domain/emergency/rules';
import { updateEmergency } from '@/lib/emergency/actions';
import { getEmergency } from '@/lib/emergency/queries';
import { env } from '@/lib/env';
import { getTerms } from '@/lib/terminology';
import { formatDateTime } from '@/lib/time';
import { UpdateEmergencyForm } from '../../_components/forms';

export const metadata: Metadata = { title: 'Emergency' };

export default async function EmergencyPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ done?: string }> }) {
  const session = await requirePermission('emergencies.manage');
  const schoolId = session.user.schoolId;
  const [{ id: raw }, { done }, terms] = await Promise.all([params, searchParams, getTerms(schoolId)]);
  if (!terms.features.emergency) notFound();
  const id = Number.parseInt(raw, 10);
  if (!Number.isInteger(id) || id < 1) notFound();
  const e = await getEmergency(schoolId, id, terms);
  if (!e) notFound();
  await recordAudit({ event: 'view', schoolId, userId: session.user.id, userName: session.user.name, type: 'emergencies', id: e.id, patientId: e.patientId ?? undefined, description: `Opened emergency ${e.emergencyNo}` });
  const tz = env().CLINIC_TIMEZONE;
  return (
    <div className="space-y-5">
      <Link href="/emergency/records" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink print:hidden"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Emergency records</Link>
      {done === 'created' ? <p role="status" className="rounded-xl bg-success-soft px-4 py-3 text-sm text-success print:hidden">Emergency recorded.</p> : null}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Emergency {e.emergencyNo}</h1>
          <p className="mt-1 text-sm text-muted">{EMERGENCY_TYPES[e.eventType as keyof typeof EMERGENCY_TYPES] ?? e.eventType} · {formatDateTime(e.occurredAt, tz)}</p>
        </div>
        <div className="flex gap-2 print:hidden">
          <PrintButton />
          {e.visitId ? <Link href={`/clinic/visits/${e.visitId}`} className={buttonClass('secondary')}>Linked visit</Link> : null}
        </div>
      </div>
      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <section aria-labelledby="what" className="space-y-4 rounded-card bg-surface p-5 shadow-card">
          <h2 id="what" className="font-display text-lg font-semibold">What happened</h2>
          <p className="text-base font-semibold">{e.event}</p>
          <UpdateEmergencyForm action={updateEmergency.bind(null, e.id)} initial={{ actionsTaken: e.actionsTaken ?? '', staffPresent: e.staffPresent ?? '', outcome: e.outcome ?? '' }} />
        </section>
        <div className="space-y-5">
          <section aria-labelledby="details" className="rounded-card bg-surface p-5 shadow-card">
            <h2 id="details" className="mb-3 font-display text-lg font-semibold">Details</h2>
            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-muted">Location</dt><dd className="font-medium">{e.location ?? '–'}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">Recorded by</dt><dd className="font-medium">{e.recorder ?? 'unknown'}</dd></div>
              {e.visitNo ? <div className="flex justify-between gap-3"><dt className="text-muted">Visit</dt><dd className="font-medium">{e.visitNo}</dd></div> : null}
            </dl>
          </section>
          {e.patient ? (
            <section aria-labelledby="who" className="rounded-card bg-surface p-5 shadow-card">
              <h2 id="who" className="mb-3 font-display text-lg font-semibold">{terms.t('{Person}')}</h2>
              <p className="font-medium"><Link href={`/patients/${e.patient.id}`} className="hover:text-brand-text">{e.patient.name}</Link></p>
              <p className="text-xs text-muted">{e.patient.group} · {e.patient.clinicNo}</p>
              {e.contacts.map((g) => (
                <p key={g.id} className="mt-2 flex flex-wrap items-center gap-1.5 text-sm"><b>{g.name}</b>{g.relationship ? ` (${g.relationship})` : ''}{g.tel ? <a href={`tel:${g.tel}`} className="inline-flex items-center gap-1 text-brand-text hover:underline"><Phone className="h-3.5 w-3.5" aria-hidden="true" />{g.phone}</a> : null}</p>
              ))}
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
