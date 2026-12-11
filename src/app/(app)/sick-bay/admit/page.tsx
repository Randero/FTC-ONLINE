import type { Metadata } from 'next';
import { and, eq, isNull } from 'drizzle-orm';
import { notFound } from 'next/navigation';
import { requirePermission } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { visits } from '@/lib/db/schema';
import { canViewRestricted } from '@/lib/domain/visits/rules';
import { pickerPayload } from '@/lib/patients/picker';
import { admitPatient } from '@/lib/sickbay/actions';
import { freeBeds } from '@/lib/sickbay/queries';
import { getTerms } from '@/lib/terminology';
import { clinicNowLocal } from '@/lib/time';
import { AdmitForm } from '../_components/forms';

export const metadata: Metadata = { title: 'Admit to the sick bay' };

export default async function AdmitPage({ searchParams }: { searchParams: Promise<{ patient?: string; visit?: string }> }) {
  const session = await requirePermission('sickbay.manage');
  const schoolId = session.user.schoolId;
  const terms = await getTerms(schoolId);
  if (!terms.features.sickBay) notFound();
  const sp = await searchParams;
  let patientId = Number(sp.patient);
  let visitId: number | null = null;
  let reason = '';
  const wanted = Number(sp.visit);
  if (Number.isSafeInteger(wanted) && wanted > 0) {
    const [v] = await db.select().from(visits).where(and(eq(visits.id, wanted), eq(visits.schoolId, schoolId), isNull(visits.deletedAt))).limit(1);
    if (v && canViewRestricted(v.restrictedCategory, session.restrictedAccess)) {
      visitId = v.id;
      patientId = v.patientId;
      reason = v.complaint;
    }
  }
  const [prefill, beds] = await Promise.all([pickerPayload(session, terms, patientId), freeBeds(schoolId)]);
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Admit to the {terms.one('sickbay').toLowerCase()}</h1>
        <p className="mt-1 text-sm text-muted">After admitting, record the first observation. {beds.length} {beds.length === 1 ? 'bed is' : 'beds are'} free.</p>
      </div>
      <AdmitForm action={admitPatient} prefill={prefill} visitId={visitId} reason={reason} beds={beds} nowLocal={clinicNowLocal()} />
    </div>
  );
}
