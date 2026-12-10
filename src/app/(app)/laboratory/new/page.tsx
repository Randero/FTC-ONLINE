import type { Metadata } from 'next';
import { and, eq, isNull } from 'drizzle-orm';
import { can } from '@/lib/auth/session';
import { requireLaboratory } from '@/lib/laboratory/access';
import { db } from '@/lib/db';
import { arms, patients, schoolClasses, visits } from '@/lib/db/schema';
import { ageLabel, fullName, groupLabelFor, initials } from '@/lib/domain/patients/rules';
import { createLabRequest } from '@/lib/laboratory/actions';
import { listActiveTests } from '@/lib/laboratory/queries';
import { getTerms } from '@/lib/terminology';
import { todayIso } from '@/lib/time';
import { openVisitOf } from '@/lib/visits/queries';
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

  let prefill = null;
  if (Number.isSafeInteger(patientId) && patientId > 0) {
    const [p] = await db
      .select({ p: patients, className: schoolClasses.name, armName: arms.name })
      .from(patients)
      .leftJoin(schoolClasses, eq(schoolClasses.id, patients.schoolClassId))
      .leftJoin(arms, eq(arms.id, patients.armId))
      .where(and(eq(patients.id, patientId), eq(patients.schoolId, schoolId), isNull(patients.deletedAt)))
      .limit(1);
    if (p) {
      prefill = {
        id: p.p.id,
        name: fullName(p.p),
        initials: initials(p.p),
        clinicNo: p.p.clinicNo,
        admissionNo: p.p.admissionNo,
        class: groupLabelFor(terms, { type: p.p.type, className: p.className, armName: p.armName }),
        gender: p.p.gender,
        age: ageLabel(p.p.dateOfBirth, todayIso()),
        residence: p.p.residence,
        alert: can(session, 'patients.medical', 'pharmacy.dispense') && p.p.hasAlert,
        openVisitId: (await openVisitOf(schoolId, p.p.id))?.id ?? null,
      };
    }
  }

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
