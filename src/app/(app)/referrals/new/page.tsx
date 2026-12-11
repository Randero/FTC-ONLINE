import { and, eq, isNull } from 'drizzle-orm';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requirePermission } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { visits } from '@/lib/db/schema';
import { canViewRestricted } from '@/lib/domain/visits/rules';
import { pickerPayload } from '@/lib/patients/picker';
import { createReferral } from '@/lib/referrals/actions';
import { activeHospitals, activeStaff, referralPrefill } from '@/lib/referrals/queries';
import { getTerms } from '@/lib/terminology';
import { clinicNowLocal } from '@/lib/time';
import { ReferralForm } from '../_components/forms';

export const metadata: Metadata = { title: 'New referral' };

export default async function NewReferralPage({ searchParams }: { searchParams: Promise<{ patient?: string; visit?: string }> }) {
  const session = await requirePermission('referrals.manage');
  const schoolId = session.user.schoolId;
  const terms = await getTerms(schoolId);
  if (!terms.features.referrals) notFound();
  const sp = await searchParams;
  let patientId = Number(sp.patient);
  let visitId: number | null = null;
  let defaults = { reason: '', findings: '', given: '' };
  const wanted = Number(sp.visit);
  if (Number.isSafeInteger(wanted) && wanted > 0) {
    const [v] = await db.select().from(visits).where(and(eq(visits.id, wanted), eq(visits.schoolId, schoolId), isNull(visits.deletedAt))).limit(1);
    if (v && canViewRestricted(v.restrictedCategory, session.restrictedAccess)) {
      visitId = v.id;
      patientId = v.patientId;
      defaults = await referralPrefill(schoolId, v.id);
    }
  }
  const [prefill, hospitals, staff] = await Promise.all([pickerPayload(session, terms, patientId), activeHospitals(schoolId), activeStaff(schoolId)]);
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">New hospital referral</h1>
        <p className="mt-1 text-sm text-muted">After saving you can print the letter for the escort to carry.</p>
      </div>
      {hospitals.length === 0 ? (
        <p role="status" className="rounded-xl bg-warning-soft px-4 py-3 text-sm text-warning">The hospital directory is empty. <Link href="/referrals/hospitals" className="font-semibold underline">Add a hospital first</Link>.</p>
      ) : null}
      <ReferralForm
        action={createReferral}
        prefill={prefill}
        visitId={visitId}
        hospitals={hospitals.map((h) => ({ id: h.id, label: `${h.name}${h.distanceKm ? ` (${h.distanceKm} km)` : ''}` }))}
        staff={staff.map((s) => ({ id: s.id, label: s.name }))}
        defaults={defaults}
        nowLocal={clinicNowLocal()}
      />
    </div>
  );
}
