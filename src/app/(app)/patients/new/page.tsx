import type { Metadata } from 'next';
import { requirePermission } from '@/lib/auth/session';
import { createPatient } from '@/lib/patients/actions';
import { getPatientLookups } from '@/lib/patients/queries';
import { PatientForm } from '../patient-form';

export const metadata: Metadata = { title: 'Register a patient' };

export default async function NewPatientPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const session = await requirePermission('patients.create');
  const [{ type }, lookups] = await Promise.all([searchParams, getPatientLookups(session.user.schoolId)]);
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Register a patient</h1>
        <p className="mt-1 text-sm text-muted">A clinic number is given automatically when you save.</p>
      </div>
      <PatientForm
        action={createPatient}
        lookups={lookups}
        initial={{ type: type === 'staff' ? 'staff' : 'student', residence: 'day' }}
        withGuardian
        cancelHref="/patients"
        submitLabel="Register patient"
      />
    </div>
  );
}
