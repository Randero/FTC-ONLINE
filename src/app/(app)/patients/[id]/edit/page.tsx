import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requirePermission } from '@/lib/auth/session';
import { updatePatient } from '@/lib/patients/actions';
import { getPatient, getPatientLookups } from '@/lib/patients/queries';
import { PatientForm } from '../../patient-form';

export const metadata: Metadata = { title: 'Edit patient' };

export default async function EditPatientPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePermission('patients.update');
  const { id } = await params;
  const found = await getPatient(session.user.schoolId, Number(id));
  if (!found) notFound();
  const lookups = await getPatientLookups(session.user.schoolId);
  const p = found.patient;
  const initial: Record<string, string> = {
    type: p.type,
    gender: p.gender ?? '',
    firstName: p.firstName,
    lastName: p.lastName,
    otherNames: p.otherNames ?? '',
    dateOfBirth: p.dateOfBirth ?? '',
    admissionNo: p.admissionNo ?? '',
    staffNo: p.staffNo ?? '',
    schoolClassId: p.schoolClassId?.toString() ?? '',
    armId: p.armId?.toString() ?? '',
    houseId: p.houseId?.toString() ?? '',
    hostelId: p.hostelId?.toString() ?? '',
    residence: p.residence,
    admissionSessionId: p.admissionSessionId?.toString() ?? '',
    bloodGroup: p.bloodGroup ?? '',
    genotype: p.genotype ?? '',
    heightCm: p.heightCm ?? '',
    weightKg: p.weightKg ?? '',
    disabilities: p.disabilities ?? '',
    specialNeeds: p.specialNeeds ?? '',
    phone: p.phone ?? '',
    address: p.address ?? '',
  };
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Edit {p.firstName} {p.lastName}</h1>
        <p className="mt-1 text-sm text-muted">Clinic number {p.clinicNo}</p>
      </div>
      <PatientForm action={updatePatient.bind(null, p.id)} lookups={lookups} initial={initial} withGuardian={false} cancelHref={`/patients/${p.id}`} submitLabel="Save changes" />
    </div>
  );
}
