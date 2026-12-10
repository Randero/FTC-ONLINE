import { beforeAll, describe, expect, it } from 'vitest';
import { db } from '@/lib/db';
import { labRequestItems, labRequests, labTests, patients, schools, users } from '@/lib/db/schema';
import { createTerms, resolveVocabulary } from '@/lib/domain/terminology';
import { getLabRequest, labCounts, listActiveTests, listLabRequests } from '@/lib/laboratory/queries';

const url = process.env.TEST_DATABASE_URL ? process.env.DATABASE_URL : undefined;
const suite = url ? describe : describe.skip;
const terms = createTerms(resolveVocabulary({ preset: 'school' }));

suite('laboratory data layer', () => {
  let schoolId: number;
  let ids: Record<string, number> = {};

  beforeAll(async () => {
    const [school] = await db.insert(schools).values({ name: 'Lab school' }).returning();
    schoolId = school!.id;
    const [other] = await db.insert(schools).values({ name: 'Other lab school' }).returning();
    const [doctor] = await db.insert(users).values({ schoolId, name: 'Dr Lab', email: 'dr@lab.test', status: 'active' }).returning();
    const [p] = await db.insert(patients).values({ schoolId, clinicNo: 'LB-1', firstName: 'Tunde', lastName: 'Ade', gender: 'male', residence: 'day', status: 'active' }).returning();
    const [hb, rdt, off] = await db
      .insert(labTests)
      .values([
        { schoolId, name: 'Haemoglobin', category: 'Haematology', resultType: 'numeric', unit: 'g/dL', refLow: '11.50', refHigh: '15.50' },
        { schoolId, name: 'Malaria RDT', category: 'Parasitology', resultType: 'choice', options: 'Positive,Negative', refText: 'Negative' },
        { schoolId, name: 'Retired test', category: 'Other', resultType: 'text', isActive: false },
      ])
      .returning();
    await db.insert(labTests).values({ schoolId: other!.id, name: 'Other school test', category: 'Other' });

    const mk = (requestNo: string, status: string, priority = 'routine', over: Record<string, unknown> = {}) => ({ schoolId, requestNo, patientId: p!.id, requestedBy: doctor!.id, status, priority, requestedAt: new Date().toISOString(), ...over });
    const reqs = await db
      .insert(labRequests)
      .values([mk('LAB-T-1', 'requested'), mk('LAB-T-2', 'collected', 'urgent'), mk('LAB-T-3', 'completed'), mk('LAB-T-4', 'cancelled'), mk('LAB-T-5', 'requested', 'routine', { deletedAt: new Date().toISOString() })])
      .returning({ id: labRequests.id, requestNo: labRequests.requestNo });
    ids = Object.fromEntries(reqs.map((r) => [r.requestNo, r.id]));
    await db.insert(labRequestItems).values([
      { labRequestId: ids['LAB-T-1']!, labTestId: hb!.id },
      { labRequestId: ids['LAB-T-2']!, labTestId: hb!.id, resultValue: '9', resultNumeric: '9', flag: 'low', resultedAt: new Date().toISOString() },
      { labRequestId: ids['LAB-T-2']!, labTestId: rdt!.id },
      { labRequestId: ids['LAB-T-3']!, labTestId: rdt!.id, resultValue: 'Negative', flag: 'normal', resultedAt: new Date().toISOString() },
    ]);
    void off;
  });

  it('lists open requests with urgent ones first, leaving out withdrawn ones', async () => {
    const r = await listLabRequests(schoolId, { filter: 'open', q: '', page: 1 }, terms);
    expect(r.rows.map((x) => x.requestNo)).toEqual(['LAB-T-2', 'LAB-T-1']);
    expect(r.total).toBe(2);
  });

  it('shows how far each request has got and whether anything is abnormal', async () => {
    const r = (await listLabRequests(schoolId, { filter: 'open', q: '', page: 1 }, terms)).rows.find((x) => x.requestNo === 'LAB-T-2')!;
    expect(r).toMatchObject({ resulted: 1, abnormal: true, patientName: 'Tunde Ade', requester: 'Dr Lab' });
    expect(r.tests).toEqual(['Haemoglobin', 'Malaria RDT']);
  });

  it('filters completed and cancelled, and searches by number or name', async () => {
    expect((await listLabRequests(schoolId, { filter: 'completed', q: '', page: 1 }, terms)).rows.map((x) => x.requestNo)).toEqual(['LAB-T-3']);
    expect((await listLabRequests(schoolId, { filter: 'cancelled', q: '', page: 1 }, terms)).total).toBe(1);
    expect((await listLabRequests(schoolId, { filter: 'open', q: 'LAB-T-1', page: 1 }, terms)).total).toBe(1);
    expect((await listLabRequests(schoolId, { filter: 'open', q: 'tunde', page: 1 }, terms)).total).toBe(2);
    expect((await listLabRequests(schoolId, { filter: 'open', q: 'nobody', page: 1 }, terms)).total).toBe(0);
  });

  it('counts by status', async () => {
    expect(await labCounts(schoolId)).toEqual({ open: 2, urgentOpen: 1, completed: 1, cancelled: 1 });
  });

  it('opens one request with its tests, and not a withdrawn or foreign one', async () => {
    const lab = await getLabRequest(schoolId, ids['LAB-T-2']!, terms);
    expect(lab?.items.map((i) => i.test.name)).toEqual(['Haemoglobin', 'Malaria RDT']);
    expect(await getLabRequest(schoolId, ids['LAB-T-5']!, terms)).toBeNull();
    expect(await getLabRequest(schoolId + 9999, ids['LAB-T-2']!, terms)).toBeNull();
    expect(await getLabRequest(schoolId, -1, terms)).toBeNull();
  });

  it('offers only active tests of this school, by category', async () => {
    const groups = await listActiveTests(schoolId);
    expect(groups.map((g) => g.category)).toEqual(['Haematology', 'Parasitology']);
    expect(groups.flatMap((g) => g.tests.map((t) => t.name))).toEqual(['Haemoglobin', 'Malaria RDT']);
  });
});
