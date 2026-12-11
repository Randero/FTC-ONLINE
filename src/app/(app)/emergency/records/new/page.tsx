import { and, eq, isNull } from 'drizzle-orm';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requirePermission } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { visits } from '@/lib/db/schema';
import { parseType } from '@/lib/domain/emergency/rules';
import { canViewRestricted } from '@/lib/domain/visits/rules';
import { recordEmergency } from '@/lib/emergency/actions';
import { listProtocols } from '@/lib/emergency/queries';
import { pickerPayload } from '@/lib/patients/picker';
import { getTerms } from '@/lib/terminology';
import { clinicNowLocal } from '@/lib/time';
import { EmergencyForm } from '../../_components/forms';

export const metadata: Metadata = { title: 'Record an emergency' };

export default async function NewEmergencyPage({ searchParams }: { searchParams: Promise<{ patient?: string; visit?: string; type?: string }> }) {
  const session = await requirePermission('emergencies.manage');
  const schoolId = session.user.schoolId;
  const terms = await getTerms(schoolId);
  if (!terms.features.emergency) notFound();
  const sp = await searchParams;
  let patientId = Number(sp.patient);
  let visitId: number | null = null;
  const wanted = Number(sp.visit);
  if (Number.isSafeInteger(wanted) && wanted > 0) {
    const [v] = await db.select().from(visits).where(and(eq(visits.id, wanted), eq(visits.schoolId, schoolId), isNull(visits.deletedAt))).limit(1);
    if (v && canViewRestricted(v.restrictedCategory, session.restrictedAccess)) {
      visitId = v.id;
      patientId = v.patientId;
    }
  }
  const [prefill, protocols] = await Promise.all([pickerPayload(session, terms, patientId), listProtocols(schoolId)]);
  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Record an emergency</h1>
        <p className="mt-1 text-sm text-muted">Pick the person to see allergies, conditions and contacts at once.</p>
      </div>
      <EmergencyForm action={recordEmergency} prefill={prefill} visitId={visitId} initialType={parseType(sp.type)} nowLocal={clinicNowLocal()}>
        <section aria-labelledby="proto" className="space-y-2 rounded-card bg-surface p-5 shadow-card">
          <h2 id="proto" className="font-display text-base font-semibold">Protocol for this emergency</h2>
          <ul className="grid gap-1.5">
            {protocols.map((p) => <li key={p.id}><Link href={`/emergency/protocols/${p.id}`} target="_blank" rel="noopener" className="flex items-center justify-between rounded-xl border border-line px-3.5 py-2.5 text-sm font-medium hover:bg-danger-soft hover:text-danger">{p.title}<span aria-hidden="true">↗</span><span className="sr-only"> (opens in a new tab)</span></Link></li>)}
          </ul>
        </section>
      </EmergencyForm>
    </div>
  );
}
