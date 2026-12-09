import type { Metadata } from 'next';
import { and, eq, isNull } from 'drizzle-orm';
import { requirePermission, can } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { arms, patients, schoolClasses } from '@/lib/db/schema';
import { ageLabel, fullName, groupLabelFor, initials } from '@/lib/domain/patients/rules';
import { RESTRICTED_CATEGORIES } from '@/lib/domain/visits/rules';
import { getTerms } from '@/lib/terminology';
import { todayIso } from '@/lib/time';
import { signInPatient } from '@/lib/visits/actions';
import { listComplaints, openVisitOf } from '@/lib/visits/queries';
import { SignInForm } from './sign-in-form';

export const generateMetadata = async (): Promise<Metadata> => ({ title: 'Sign in' });

export default async function NewVisitPage({ searchParams }: { searchParams: Promise<{ patient?: string; signedIn?: string }> }) {
  const session = await requirePermission('visits.create');
  const schoolId = session.user.schoolId;
  const [flags, terms] = await Promise.all([searchParams, getTerms(schoolId)]);

  let prefill = null;
  const wanted = Number(flags.patient);
  if (Number.isSafeInteger(wanted) && wanted > 0) {
    const [p] = await db
      .select({ p: patients, className: schoolClasses.name, armName: arms.name })
      .from(patients)
      .leftJoin(schoolClasses, eq(schoolClasses.id, patients.schoolClassId))
      .leftJoin(arms, eq(arms.id, patients.armId))
      .where(and(eq(patients.id, wanted), eq(patients.schoolId, schoolId), eq(patients.status, 'active'), isNull(patients.deletedAt)))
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

  const complaints = await listComplaints(schoolId);
  const restricted = (Object.keys(RESTRICTED_CATEGORIES) as (keyof typeof RESTRICTED_CATEGORIES)[]).filter((k) => session.restrictedAccess.has(k));

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">{terms.t('Sign in a {person}')}</h1>
        <p className="mt-1 text-sm text-muted">{terms.t('Find the {person}, say why they came, and they join the queue.')}</p>
      </div>
      {flags.signedIn ? (
        <p role="status" className="rounded-xl bg-success-soft px-4 py-3 text-sm text-success">
          {flags.signedIn} was signed in. {terms.t('You can sign in the next {person}.')}
        </p>
      ) : null}
      <SignInForm action={signInPatient} prefill={prefill} complaints={complaints} restricted={restricted} />
    </div>
  );
}
