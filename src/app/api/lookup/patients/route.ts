import { NextResponse, type NextRequest } from 'next/server';
import { can, getSession } from '@/lib/auth/session';
import { ageLabel, fullName, groupLabelFor, initials } from '@/lib/domain/patients/rules';
import { getTerms } from '@/lib/terminology';
import { todayIso } from '@/lib/time';
import { openVisitOf, searchPatientsForPicker } from '@/lib/visits/queries';

/** Live search behind the "who is the patient?" box. */
export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'signed_out' }, { status: 401 });
  if (!can(session, 'visits.create', 'patients.view', 'lab.request', 'incidents.manage', 'contacts.manage', 'sickbay.manage', 'referrals.manage', 'emergencies.manage', 'immunisations.manage')) return NextResponse.json({ error: 'forbidden' }, { status: 403 });

  const q = request.nextUrl.searchParams.get('q') ?? '';
  if (q.trim().length < 2) return NextResponse.json({ results: [] });
  const [rows, terms] = await Promise.all([searchPatientsForPicker(session.user.schoolId, q), getTerms(session.user.schoolId)]);
  const today = todayIso();
  const medical = can(session, 'patients.medical', 'pharmacy.dispense');
  const results = await Promise.all(
    rows.map(async (p) => ({
      id: p.id,
      name: fullName(p),
      initials: initials(p),
      clinicNo: p.clinicNo,
      admissionNo: p.admissionNo,
      class: groupLabelFor(terms, { type: p.type, className: p.className, armName: p.armName }),
      gender: p.gender,
      age: ageLabel(p.dateOfBirth, today),
      residence: p.residence,
      alert: medical && p.hasAlert,
      openVisitId: (await openVisitOf(session.user.schoolId, p.id))?.id ?? null,
    })),
  );
  return NextResponse.json({ results }, { headers: { 'Cache-Control': 'private, no-store' } });
}
