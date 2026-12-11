import { eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { db } from '@/lib/db';
import { patients, schoolClasses, schools } from '@/lib/db/schema';
import { classesForPromotion, runPromotion } from '@/lib/promotion/service';

const url = process.env.TEST_DATABASE_URL ? process.env.DATABASE_URL : undefined;
const suite = url ? describe : describe.skip;

suite('annual promotion', () => {
  let schoolId: number;
  let c1: number;
  let c2: number;
  let c3: number;

  beforeAll(async () => {
    const [s] = await db.insert(schools).values({ name: 'Promotion school' }).returning();
    schoolId = s!.id;
    const [x3] = await db.insert(schoolClasses).values({ schoolId, name: 'SS 3', level: 3, isFinal: true }).returning();
    const [x2] = await db.insert(schoolClasses).values({ schoolId, name: 'SS 2', level: 2, nextClassId: x3!.id }).returning();
    const [x1] = await db.insert(schoolClasses).values({ schoolId, name: 'SS 1', level: 1, nextClassId: x2!.id }).returning();
    [c1, c2, c3] = [x1!.id, x2!.id, x3!.id];
    const base = { schoolId, type: 'student' };
    await db.insert(patients).values([
      { ...base, clinicNo: 'PR-1', firstName: 'A', lastName: 'One', admissionNo: 'S1', schoolClassId: c1 },
      { ...base, clinicNo: 'PR-2', firstName: 'B', lastName: 'Two', admissionNo: 'S2', schoolClassId: c2 },
      { ...base, clinicNo: 'PR-3', firstName: 'C', lastName: 'Three', admissionNo: 'S3', schoolClassId: c3 },
      { ...base, clinicNo: 'PR-4', firstName: 'D', lastName: 'Four', admissionNo: 'S4', schoolClassId: c2 },
      { ...base, clinicNo: 'PR-5', firstName: 'E', lastName: 'Five', schoolClassId: c1, status: 'withdrawn' },
      { schoolId, type: 'staff', clinicNo: 'PR-6', firstName: 'F', lastName: 'Six', schoolClassId: c1 },
    ]);
  });

  it('counts the active students in each class, in level order, with where they go next', async () => {
    const rows = await classesForPromotion(schoolId);
    expect(rows.map((r) => [r.name, r.active, r.nextName])).toEqual([['SS 1', 1, 'SS 2'], ['SS 2', 2, 'SS 3'], ['SS 3', 1, null]]);
  });

  it('moves students up once, graduates the final class, holds back repeaters and leaves staff and withdrawn alone', async () => {
    const result = await runPromotion(schoolId, [c1, c2, c3], ['S4'], '2026-12-11T00:00:00Z');
    expect(result).toEqual({ promoted: 2, graduated: 1, held: 1 });
    const all = await db.select().from(patients).where(eq(patients.schoolId, schoolId));
    const by = Object.fromEntries(all.map((p) => [p.clinicNo, p]));
    expect(by['PR-1']!.schoolClassId).toBe(c2);
    expect(by['PR-2']!.schoolClassId).toBe(c3);
    expect(by['PR-3']).toMatchObject({ status: 'graduated', archiveReason: 'Graduated from SS 3' });
    expect(by['PR-4']!.schoolClassId).toBe(c2);
    expect(by['PR-5']).toMatchObject({ schoolClassId: c1, status: 'withdrawn' });
    expect(by['PR-6']!.schoolClassId).toBe(c1);
  });

  it('does not touch another school’s classes', async () => {
    const [o] = await db.insert(schools).values({ name: 'Other promotion school' }).returning();
    expect(await runPromotion(o!.id, [c1], [], '2026-12-11T00:00:00Z')).toEqual({ promoted: 0, graduated: 0, held: 0 });
  });
});
