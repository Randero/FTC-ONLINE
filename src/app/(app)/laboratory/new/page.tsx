import type { Metadata } from 'next';
import { and, eq, isNull } from 'drizzle-orm';
import { requireLaboratory } from '@/lib/laboratory/access';
import { db } from '@/lib/db';
import { visits } from '@/lib/db/schema';
import { createLabRequest } from '@/lib/laboratory/actions';
import { listActiveTests } from '@/lib/laboratory/queries';
import { getTerms } from '@/lib/terminology';
import { pickerPayload } from '@/lib/patients/picker';
import { LabRequestForm } from './lab-request-form';

export const metadata: Metadata = { title: 'New laboratory request' };

export default async function NewLabRequestPage({ searchParams }: { searchParams: Promise<{ patient?: string; visit?: string }> }) {
  const session = await requireLaboratory('lab.request');
  const schoolId = session.user.schoolId;
  const [sp, terms, groups] = await Promise.all([searchParams, getTerms(schoolId), listActiveTests(schoolId)]);

  let patientId = Number(sp.patient);
  let visitId: number | null = null;
  const wantedVisit = Number(sp.visit);
  if (Number.isSafeInteger(wantedVisit) && wantedVisit > 0) {
    const [v] = await db.select({ id: visits.id, patientId: visits.patientId }).from(visits).where(and(eq(visits.id, wantedVisit), eq(visits.schoolId, schoolId), isNull(visits.deletedAt))).limit(1);
    if (v) {
      visitId = v.id;
      patientId = v.patientId;
    }
  }

  const prefill = await pickerPayload(session, terms, patientId);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">New laboratory request</h1>
        <p className="mt-1 text-sm text-muted">Choose the {terms.t('{person}')} and the tests. The laboratory is told straight away.</p>
      </div>
      <LabRequestForm action={createLabRequest} prefill={prefill} visitId={visitId} groups={groups.map((g) => ({ category: g.category, tests: g.tests.map((t) => ({ id: t.id, name: t.name, specimen: t.specimen })) }))} />
    </div>
  );
}
