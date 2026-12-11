import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PrintButton } from '@/components/print-button';
import { recordAudit } from '@/lib/audit';
import { requirePermission } from '@/lib/auth/session';
import { INCIDENT_SEVERITIES, INCIDENT_TYPES } from '@/lib/domain/incidents/rules';
import { fullName } from '@/lib/domain/patients/rules';
import { env } from '@/lib/env';
import { getIncident } from '@/lib/incidents/queries';
import { getBranding } from '@/lib/branding';
import { formatDateTime } from '@/lib/time';

export const metadata: Metadata = { title: 'Incident report' };

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-muted print:text-black">{label}</dt>
      <dd className="mt-0.5 whitespace-pre-line text-sm">{children || '–'}</dd>
    </div>
  );
}

export default async function IncidentPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ done?: string }> }) {
  const session = await requirePermission('incidents.manage');
  const [{ id: raw }, { done }] = await Promise.all([params, searchParams]);
  const id = Number.parseInt(raw, 10);
  if (!Number.isInteger(id) || id < 1) notFound();
  const [i, brand] = await Promise.all([getIncident(session.user.schoolId, id), getBranding()]);
  if (!i) notFound();
  await recordAudit({ event: 'view', schoolId: session.user.schoolId, userId: session.user.id, userName: session.user.name, type: 'incidents', id: i.id, patientId: i.patientId, description: `Opened incident ${i.incidentNo}` });
  const tz = env().CLINIC_TIMEZONE;
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link href="/clinic/incidents" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink print:hidden"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Incidents</Link>
      {done ? <p role="status" className="rounded-xl bg-success-soft px-4 py-3 text-sm text-success print:hidden">Incident report saved.</p> : null}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="hidden text-sm print:block">{brand.organisationName}</p>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Incident report {i.incidentNo}</h1>
          <p className="mt-1 text-sm text-muted print:text-black">Reported by {i.reporter ?? 'unknown'} · {formatDateTime(i.createdAt ?? i.occurredAt, tz)}</p>
        </div>
        <div className="print:hidden"><PrintButton /></div>
      </div>
      <dl className="grid gap-4 rounded-card bg-surface p-5 shadow-card sm:grid-cols-2 print:shadow-none">
        <Item label="Who">{i.patient ? <Link href={`/patients/${i.patient.id}`} className="font-medium hover:text-brand-text">{fullName(i.patient)} ({i.patient.clinicNo})</Link> : 'No one named'}</Item>
        <Item label="When">{formatDateTime(i.occurredAt, tz)}</Item>
        <Item label="Kind">{INCIDENT_TYPES[i.type as keyof typeof INCIDENT_TYPES] ?? i.type}</Item>
        <Item label="Severity">{INCIDENT_SEVERITIES[i.severity as keyof typeof INCIDENT_SEVERITIES] ?? i.severity}</Item>
        <Item label="Where">{i.location}</Item>
        <Item label="What they were doing">{i.activity}</Item>
        <div className="sm:col-span-2"><Item label="What happened">{i.description}</Item></div>
        <Item label="Witnesses">{i.witnesses}</Item>
        <Item label="What was done">{i.actionTaken}</Item>
        {i.visitId ? <Item label="Clinic visit"><Link href={`/clinic/visits/${i.visitId}`} className="hover:text-brand-text print:hidden">Open the visit</Link></Item> : null}
      </dl>
    </div>
  );
}
