import { and, eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { db } from '@/lib/db';
import { guardians, patients, schoolClasses, schools } from '@/lib/db/schema';
import { checkFile, writeRows } from '@/lib/patients/import';

const url = process.env.TEST_DATABASE_URL ? process.env.DATABASE_URL : undefined;
const suite = url ? describe : describe.skip;
const csv = (lines: string[]) => Buffer.from(lines.join('\n'), 'utf8');
const HEAD = 'admission_no,first_name,last_name,gender,date_of_birth,class,guardian_name,guardian_phone';

suite('student import', () => {
  let schoolId: number;
  let classId: number;

  beforeAll(async () => {
    const [s] = await db.insert(schools).values({ name: 'Import school' }).returning();
    schoolId = s!.id;
    const [c] = await db.insert(schoolClasses).values({ schoolId, name: 'JSS1' }).returning();
    classId = c!.id;
  });

  it('checks a file, writes only the good rows with a guardian, and numbers them', async () => {
    const checked = await checkFile(schoolId, csv([HEAD, 'I-1,Ada,Okafor,female,2012-03-14,jss1,Mrs Okafor,0803', 'I-2,Bayo,,male,,,,', 'I-3,Chidi,Eze,male,,JSS9,,']), 'csv', '2026-12-10');
    expect([checked.ok, checked.bad]).toEqual([1, 2]);
    expect(await writeRows(schoolId, checked.rows, false)).toEqual({ created: 1, updated: 0, skipped: 2 });
    const [ada] = await db.select().from(patients).where(and(eq(patients.schoolId, schoolId), eq(patients.admissionNo, 'I-1')));
    expect(ada).toMatchObject({ firstName: 'Ada', gender: 'female', schoolClassId: classId, type: 'student', status: 'active', dateOfBirth: '2012-03-14' });
    expect(ada!.clinicNo).toMatch(/\d{5}$/);
    const g = await db.select().from(guardians).where(eq(guardians.patientId, ada!.id));
    expect(g).toHaveLength(1);
    expect(g[0]).toMatchObject({ name: 'Mrs Okafor', phone: '0803', isPreferred: true });
  });

  it('skips students already on the register, or updates them without wiping what the sheet leaves empty', async () => {
    const again = await checkFile(schoolId, csv([HEAD, 'I-1,Adaeze,Okafor,female,,,,']), 'csv', '2026-12-10');
    expect(again.duplicates).toBe(1);
    expect(await writeRows(schoolId, again.rows, false)).toEqual({ created: 0, updated: 0, skipped: 1 });
    expect(await writeRows(schoolId, again.rows, true)).toEqual({ created: 0, updated: 1, skipped: 0 });
    const [ada] = await db.select().from(patients).where(and(eq(patients.schoolId, schoolId), eq(patients.admissionNo, 'I-1')));
    expect(ada).toMatchObject({ firstName: 'Adaeze', dateOfBirth: '2012-03-14', schoolClassId: classId });
  });

  it('does not match an admission number in another school', async () => {
    const [o] = await db.insert(schools).values({ name: 'Other import school' }).returning();
    const checked = await checkFile(o!.id, csv([HEAD, 'I-1,Zed,Other,male,,,,']), 'csv', '2026-12-10');
    expect(checked.duplicates).toBe(0);
  });
});
