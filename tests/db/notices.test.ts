import { beforeAll, describe, expect, it } from 'vitest';
import { db } from '@/lib/db';
import { excuseSlips, patients, schoolClasses, schools, visits } from '@/lib/db/schema';
import { noticesFor } from '@/lib/notices/queries';

const url = process.env.TEST_DATABASE_URL ? process.env.DATABASE_URL : undefined;
const suite = url ? describe : describe.skip;

suite('class notices query', () => {
  let schoolId: number;
  let classA: number;
  let classB: number;
  const terms = { features: { groups: true, subgroups: false }, category: () => 'Staff' } as never;

  beforeAll(async () => {
    const [s] = await db.insert(schools).values({ name: 'Notices school' }).returning();
    schoolId = s!.id;
    const cls = await db.insert(schoolClasses).values([{ schoolId, name: 'JSS 1' }, { schoolId, name: 'JSS 2' }]).returning();
    [classA, classB] = [cls[0]!.id, cls[1]!.id];
    const people = await db
      .insert(patients)
      .values([
        { schoolId, clinicNo: 'N-1', type: 'student', firstName: 'Ada', lastName: 'One', schoolClassId: classA },
        { schoolId, clinicNo: 'N-2', type: 'student', firstName: 'Bayo', lastName: 'Two', schoolClassId: classB },
      ])
      .returning();
    const at = (iso: string) => new Date(iso).toISOString();
    const base = { schoolId, status: 'completed', complaint: 'x', arrivedAt: at('2026-12-10T09:00:00Z') };
    await db.insert(visits).values([
      { ...base, visitNo: 'NV-1', patientId: people[0]!.id, outcome: 'returned_to_class' },
      { ...base, visitNo: 'NV-2', patientId: people[1]!.id, outcome: 'sent_home' },
      { ...base, visitNo: 'NV-3', patientId: people[0]!.id, outcome: 'sent_home', restrictedCategory: 'counselling' },
      { ...base, visitNo: 'NV-4', patientId: people[0]!.id, status: 'waiting' },
      { ...base, visitNo: 'NV-5', patientId: people[0]!.id, outcome: 'returned_to_class', arrivedAt: at('2026-11-01T09:00:00Z') },
    ]);
    await db.insert(excuseSlips).values({ schoolId, slipNo: 'ES-1', patientId: people[0]!.id, type: 'games', fromDate: '2026-12-09', toDate: '2026-12-12' });
  });

  it('shows completed, unrestricted visits in the window with their outcome and the excuse slip in force', async () => {
    const all = await noticesFor(schoolId, { classId: null, houseId: null }, '2026-12-04', '2026-12-10', terms);
    expect(all.map((n) => [n.name, n.outcome, n.slip?.type ?? null]).sort()).toEqual([['Ada One', 'returned_to_class', 'games'], ['Bayo Two', 'sent_home', null]]);
    expect(all[0]!.group).toMatch(/JSS/);
  });
  it('limits a teacher to their own class', async () => {
    const mine = await noticesFor(schoolId, { classId: classB, houseId: null }, '2026-12-04', '2026-12-10', terms);
    expect(mine.map((n) => n.name)).toEqual(['Bayo Two']);
  });
  it('leaves out visits before the window', async () => {
    expect(await noticesFor(schoolId, { classId: null, houseId: null }, '2026-12-11', '2026-12-11', terms)).toEqual([]);
  });
});
