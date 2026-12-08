import { eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { db } from '@/lib/db';
import { academicSessions, patients, schools, settings, terms, users, visits } from '@/lib/db/schema';
import { getQueue, getVisit, listVisits, openVisitOf, parseVisitFilters, searchPatientsForPicker, termContaining } from '@/lib/visits/queries';
import { todayIso } from '@/lib/time';

const url = process.env.TEST_DATABASE_URL ? process.env.DATABASE_URL : undefined;
const suite = url ? describe : describe.skip;
const TZ = 'Africa/Lagos';
const iso = (minutesAgo: number) => new Date(Date.now() - minutesAgo * 60_000).toISOString();

suite('visits data layer', () => {
  let schoolId: number;
  let otherSchoolId: number;
  let nurseId: number;
  const patient: Record<string, number> = {};
  const none = new Set<string>();
  const today = todayIso();

  beforeAll(async () => {
    const [school] = await db.insert(schools).values({ name: 'Visits test school' }).returning();
    schoolId = school!.id;
    const [other] = await db.insert(schools).values({ name: 'Other school' }).returning();
    otherSchoolId = other!.id;
    const [nurse] = await db.insert(users).values({ schoolId, name: 'Nurse Ada', email: 'ada@visits.test', status: 'active' }).returning();
    nurseId = nurse!.id;

    const [session] = await db.insert(academicSessions).values({ schoolId, name: 'Test year', isCurrent: true }).returning();
    const start = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);
    const end = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
    const [term] = await db.insert(terms).values({ schoolId, academicSessionId: session!.id, name: 'Test term', startsOn: start, endsOn: end, isCurrent: true }).returning();
    await db.insert(settings).values({ schoolId, key: 'frequent_visit_threshold', value: '3' });

    const names = ['Alpha', 'Bravo', 'Charlie', 'Delta'];
    for (const n of names) {
      const [p] = await db.insert(patients).values({ schoolId, clinicNo: `V-${n}`, firstName: n, lastName: 'Pupil', gender: 'male', residence: 'day', status: n === 'Delta' ? 'graduated' : 'active' }).returning();
      patient[n] = p!.id;
    }
    const base = { schoolId, termId: term!.id, sentBy: 'self', status: 'waiting' };
    await db.insert(visits).values([
      { ...base, visitNo: 'V-1', patientId: patient.Alpha!, priority: 'routine', complaint: 'Headache', arrivedAt: iso(60) },
      { ...base, visitNo: 'V-2', patientId: patient.Bravo!, priority: 'emergency', complaint: 'Collapse', arrivedAt: iso(10) },
      { ...base, visitNo: 'V-3', patientId: patient.Charlie!, priority: 'urgent', complaint: 'Deep cut', arrivedAt: iso(30), status: 'in_triage', attendedBy: nurseId, calledAt: iso(20) },
      { ...base, visitNo: 'V-4', patientId: patient.Charlie!, priority: 'routine', complaint: 'Anxiety', arrivedAt: iso(300), status: 'completed', outcome: 'returned_to_class', restrictedCategory: 'counselling' },
      { ...base, visitNo: 'V-5', patientId: patient.Charlie!, priority: 'routine', complaint: 'Cough', arrivedAt: iso(400), status: 'cancelled' },
      // a visit of another school with the same wording must never show up
      { schoolId: otherSchoolId, visitNo: 'X-1', patientId: patient.Alpha!, priority: 'emergency', complaint: 'Headache', arrivedAt: iso(5), sentBy: 'self', status: 'waiting' },
    ]);
  });

  it('finds the term that contains a date', async () => {
    expect((await termContaining(schoolId, today))?.name).toBe('Test term');
    expect(await termContaining(schoolId, '1990-01-01')).toBeNull();
    expect(await termContaining(otherSchoolId, today)).toBeNull();
  });

  it('orders the queue emergency, urgent, routine and leaves out finished and other schools\' visits', async () => {
    const q = await getQueue(schoolId, none, new Date(), today);
    expect(q.entries.map((e) => e.visitNo)).toEqual(['V-2', 'V-3', 'V-1']);
    expect(q.stats).toMatchObject({ waiting: 2, triage: 1, clinician: 0 });
    expect(q.entries[1]).toMatchObject({ attendedBy: 'Nurse Ada', status: 'in_triage' });
    expect(q.entries[1]!.waitingMinutes).toBe(10);
  });

  it('flags a frequent visitor from the school\'s own threshold (3 this term)', async () => {
    const q = await getQueue(schoolId, none, new Date(), today);
    const charlie = q.entries.find((e) => e.patientName.startsWith('Charlie'))!;
    expect(charlie).toMatchObject({ termVisits: 3, frequent: true });
    expect(q.entries.find((e) => e.patientName.startsWith('Alpha'))).toMatchObject({ termVisits: 1, frequent: false });
  });

  it('hides a restricted visit\'s complaint from staff who are not named', async () => {
    const all = { ...parseVisitFilters({ from: '2000-01-01', to: '2100-01-01' }, today) };
    const hiddenFor = await listVisits(schoolId, all, none, TZ);
    const restricted = hiddenFor.rows.find((r) => r.visitNo === 'V-4')!;
    expect(restricted).toMatchObject({ complaint: 'Restricted visit', hidden: true, outcome: null });
    const namedFor = await listVisits(schoolId, all, new Set(['counselling']), TZ);
    expect(namedFor.rows.find((r) => r.visitNo === 'V-4')).toMatchObject({ complaint: 'Anxiety', hidden: false, outcome: 'returned_to_class' });
  });

  it('lists the register by day, status and search, newest first', async () => {
    const filters = (raw: Record<string, string>) => parseVisitFilters({ from: '2000-01-01', to: '2100-01-01', ...raw }, today);
    const everything = await listVisits(schoolId, filters({}), none, TZ);
    expect(everything.total).toBe(5);
    expect(everything.rows[0]!.visitNo).toBe('V-2');
    expect(everything.summary).toMatchObject({ waiting: 2, in_triage: 1, completed: 1, cancelled: 1 });
    expect((await listVisits(schoolId, filters({ status: 'completed' }), none, TZ)).total).toBe(1);
    expect((await listVisits(schoolId, filters({ q: 'deep cut' }), none, TZ)).rows.map((r) => r.visitNo)).toEqual(['V-3']);
    expect((await listVisits(schoolId, filters({ q: 'charlie cough' }), none, TZ)).rows.map((r) => r.visitNo)).toEqual(['V-5']);
    expect((await listVisits(schoolId, filters({ from: '1999-01-01', to: '1999-01-02' }), none, TZ)).total).toBe(0);
  });

  it('shows only a visit of the asking school', async () => {
    const [mine] = await db.select().from(visits).where(eq(visits.visitNo, 'V-1'));
    const [foreign] = await db.select().from(visits).where(eq(visits.visitNo, 'X-1'));
    expect((await getVisit(schoolId, mine!.id))?.visit.visitNo).toBe('V-1');
    expect(await getVisit(schoolId, foreign!.id)).toBeNull();
    expect(await getVisit(schoolId, -1)).toBeNull();
  });

  it('knows who already has an open visit', async () => {
    expect((await openVisitOf(schoolId, patient.Alpha!))?.visitNo).toBe('V-1');
    expect(await openVisitOf(schoolId, patient.Delta!)).toBeNull();
    // Charlie's only open visit is the one in triage; the finished and cancelled ones do not count
    expect((await openVisitOf(schoolId, patient.Charlie!))?.visitNo).toBe('V-3');
  });

  it('offers only active patients in the picker', async () => {
    const found = await searchPatientsForPicker(schoolId, 'pupil');
    expect(found.map((p) => p.firstName).sort()).toEqual(['Alpha', 'Bravo', 'Charlie']);
    expect(await searchPatientsForPicker(schoolId, 'a')).not.toBeNull();
    expect(await searchPatientsForPicker(otherSchoolId, 'pupil')).toEqual([]);
    expect(await searchPatientsForPicker(schoolId, '   ')).toEqual([]);
  });
});
