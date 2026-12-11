import type { Metadata } from 'next';
import { and, eq, isNull } from 'drizzle-orm';
import { notFound } from 'next/navigation';
import { requirePermission } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { visits } from '@/lib/db/schema';
import { reportIncident } from '@/lib/incidents/actions';
import { pickerPayload } from '@/lib/patients/picker';
import { getTerms } from '@/lib/terminology';
import { clinicNowLocal } from '@/lib/time';
import { IncidentForm } from '../incident-form';

export const metadata: Metadata = { title: 'Report an incident' };

export default async function NewIncidentPage({ searchParams }: { searchParams: Promise<{ patient?: string; visit?: string }> }) {
  const session = await requirePermission('incidents.manage');
  const terms = await getTerms(session.user.schoolId);
  if (!terms.features.incidents) notFound();
  const sp = await searchParams;
  let patientId = Number(sp.patient);
  let visitId: number | null = null;
  const wanted = Number(sp.visit);
  if (Number.isSafeInteger(wanted) && wanted > 0) {
    const [v] = await db.select({ id: visits.id, patientId: visits.patientId }).from(visits).where(and(eq(visits.id, wanted), eq(visits.schoolId, session.user.schoolId), isNull(visits.deletedAt))).limit(1);
    if (v) {
      visitId = v.id;
      patientId = v.patientId;
    }
  }
  const prefill = await pickerPayload(session, terms, patientId);
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Report an incident</h1>
        <p className="mt-1 text-sm text-muted">Write down what happened while it is fresh. The report can be printed.</p>
      </div>
      <IncidentForm action={reportIncident} prefill={prefill} visitId={visitId} nowLocal={clinicNowLocal()} />
    </div>
  );
}
