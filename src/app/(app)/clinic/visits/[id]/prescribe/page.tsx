import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { fullName } from '@/lib/domain/patients/rules';
import { canViewRestricted } from '@/lib/domain/visits/rules';
import { requirePharmacy } from '@/lib/pharmacy/access';
import { createPrescription } from '@/lib/pharmacy/rx-actions';
import { activeTemplates, prescribableDrugs, safetyProfile } from '@/lib/pharmacy/rx-queries';
import { todayIso } from '@/lib/time';
import { getVisit } from '@/lib/visits/queries';
import { PrescribeForm } from './prescribe-form';

export const metadata: Metadata = { title: 'Prescribe' };

export default async function PrescribePage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePharmacy('prescriptions.create');
  const { id } = await params;
  const visitId = Number.parseInt(id, 10);
  if (!Number.isInteger(visitId) || visitId < 1) notFound();
  const found = await getVisit(session.user.schoolId, visitId);
  if (!found) notFound();
  if (!canViewRestricted(found.visit.restrictedCategory, session.restrictedAccess)) redirect('/forbidden');
  if (found.visit.status === 'cancelled') redirect(`/clinic/visits/${visitId}`);

  const [drugs, templates, profile] = await Promise.all([prescribableDrugs(session.user.schoolId, todayIso()), activeTemplates(session.user.schoolId), safetyProfile(found.patient.id)]);
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <Link href={`/clinic/visits/${visitId}`} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to the visit</Link>
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Prescribe for {fullName(found.patient)}</h1>
        <p className="mt-1 text-sm text-muted">Visit {found.visit.visitNo}. The prescription goes straight to the pharmacy queue. Allergies, repeated drugs and weight-based doses are checked as you type.</p>
      </div>
      <PrescribeForm action={createPrescription.bind(null, visitId)} drugs={drugs} templates={templates} allergies={profile.allergies} medications={profile.medications} patientWeight={profile.weightKg} />
    </div>
  );
}
