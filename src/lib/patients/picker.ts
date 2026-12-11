import 'server-only';
import { and, eq, isNull } from 'drizzle-orm';
import type { PickedPatient } from '@/app/(app)/clinic/visits/new/patient-picker';
import { can, type StaffSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { arms, patients, schoolClasses } from '@/lib/db/schema';
import { ageLabel, fullName, groupLabelFor, initials } from '@/lib/domain/patients/rules';
import type { Terms } from '@/lib/domain/terminology';
import { todayIso } from '@/lib/time';
import { openVisitOf } from '@/lib/visits/queries';

/** What the patient picker shows for a patient chosen in advance (from a link). Null when there is no such patient here. */
export async function pickerPayload(session: StaffSession, terms: Terms, patientId: number): Promise<PickedPatient | null> {
  if (!Number.isSafeInteger(patientId) || patientId < 1) return null;
  const schoolId = session.user.schoolId;
  const [p] = await db
    .select({ p: patients, className: schoolClasses.name, armName: arms.name })
    .from(patients)
    .leftJoin(schoolClasses, eq(schoolClasses.id, patients.schoolClassId))
    .leftJoin(arms, eq(arms.id, patients.armId))
    .where(and(eq(patients.id, patientId), eq(patients.schoolId, schoolId), isNull(patients.deletedAt)))
    .limit(1);
  if (!p) return null;
  return {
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
