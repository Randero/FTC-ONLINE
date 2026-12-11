import { eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { db } from '@/lib/db';
import { patients, schools } from '@/lib/db/schema';
import { getPatient, listPatients, parseFilters, patientTotals, PAGE_SIZE } from '@/lib/patients/queries';
import { nextSequence } from '@/lib/patients/sequence';

const url = process.env.TEST_DATABASE_URL ? process.env.DATABASE_URL : undefined;
const suite = url ? describe : describe.skip;
const f = (raw: Record<string, string> = {}) => parseFilters(raw);

suite('patients data layer', () => {
  let schoolId: number;
  let otherSchoolId: number;

  beforeAll(async () => {
    // its own school: the other database tests share the first one, and their patients would change these counts
    const [mine] = await db.insert(schools).values({ name: 'Patients test school' }).returning();
    schoolId = mine!.id;
    const [other] = await db.insert(schools).values({ name: 'Another school' }).returning();
    otherSchoolId = other!.id;
    const base = { schoolId, type: 'student', gender: 'male', residence: 'day' };
    await db.insert(patients).values([
      { ...base, clinicNo: 'T-00001', firstName: 'Tunde', lastName: 'Adeyemi', admissionNo: 'A100' },
      { ...base, clinicNo: 'T-00002', firstName: 'Ngozi', lastName: 'Okafor', gender: 'female', residence: 'boarding', hasAlert: true },
      { ...base, clinicNo: 'T-00003', firstName: 'Musa', otherNames: 'Ibrahim', lastName: 'Bello', status: 'graduated' },
      { ...base, clinicNo: 'T-00004', firstName: '100%', lastName: 'Literal' },
      { ...base, schoolId: otherSchoolId, clinicNo: 'X-00001', firstName: 'Tunde', lastName: 'Elsewhere' },
    ]);
    for (let i = 0; i < 30; i++) {
      await db.insert(patients).values({ ...base, clinicNo: `P-${i}`, firstName: `Pupil${String(i).padStart(2, '0')}`, lastName: 'Zzz' });
    }
  });
  it('hands out gap-free numbers even when many people register at once', async () => {
    const numbers = await Promise.all(Array.from({ length: 20 }, () => db.transaction((tx) => nextSequence(tx, schoolId, 'clinic_no', 'CLN', 5))));
    expect(new Set(numbers).size).toBe(20);
    const values = numbers.map((n) => Number(n.split('-')[1])).sort((a, b) => a - b);
    expect(values[19]! - values[0]!).toBe(19);
    expect(numbers[0]).toMatch(/^CLN-\d{5}$/);
  });

  it('keeps each school\'s numbering separate', async () => {
    const a = await db.transaction((tx) => nextSequence(tx, otherSchoolId, 'clinic_no', 'ZZ', 3));
    expect(a).toBe('ZZ-001');
  });

  it('searches by every word across name and numbers, case-insensitively', async () => {
    expect((await listPatients(schoolId, f({ q: 'tunde' }))).rows.map((r) => r.lastName)).toEqual(['Adeyemi']);
    expect((await listPatients(schoolId, f({ q: 'musa bello', status: 'all' }))).total).toBe(1);
    expect((await listPatients(schoolId, f({ q: 'musa okafor', status: 'all' }))).total).toBe(0);
    expect((await listPatients(schoolId, f({ q: 'a100' }))).total).toBe(1);
    expect((await listPatients(schoolId, f({ q: 't-00002' }))).total).toBe(1);
  });

  it('treats % and _ in the search as plain characters', async () => {
    expect((await listPatients(schoolId, f({ q: '%' }))).rows.map((r) => r.firstName)).toEqual(['100%']);
    expect((await listPatients(schoolId, f({ q: 'T_00' }))).total).toBe(0);
  });

  it('never shows another school\'s patients', async () => {
    const all = await listPatients(schoolId, f({ q: 'elsewhere' }));
    expect(all.total).toBe(0);
    const [foreign] = await db.select().from(patients).where(eq(patients.schoolId, otherSchoolId));
    expect(await getPatient(schoolId, foreign!.id)).toBeNull();
    expect(await getPatient(otherSchoolId, foreign!.id)).not.toBeNull();
  });

  it('filters by status, gender, residence and alert', async () => {
    expect((await listPatients(schoolId, f({ status: 'archived' }))).rows.map((r) => r.lastName)).toEqual(['Bello']);
    expect((await listPatients(schoolId, f({ gender: 'female' }))).rows.map((r) => r.lastName)).toEqual(['Okafor']);
    expect((await listPatients(schoolId, f({ residence: 'boarding' }))).total).toBe(1);
    expect((await listPatients(schoolId, f({ alert: '1' }))).total).toBe(1);
  });

  it('pages in 25s ordered by last then first name', async () => {
    const first = await listPatients(schoolId, f());
    expect(first.rows).toHaveLength(PAGE_SIZE);
    expect(first.total).toBe(33);
    expect(first.pageCount).toBe(2);
    expect(first.rows[0]!.lastName).toBe('Adeyemi');
    const second = await listPatients(schoolId, f({ page: '2' }));
    expect(second.rows).toHaveLength(8);
    const ids = new Set([...first.rows, ...second.rows].map((r) => r.id));
    expect(ids.size).toBe(33);
  });

  it('counts the register for the header', async () => {
    expect(await patientTotals(schoolId)).toEqual({ active: 33, archived: 1, alerts: 1 });
  });

  it('ignores filter values that are not valid', () => {
    const filters = f({ class: 'abc', gender: 'robot', status: 'weird', page: '-3' });
    expect(filters).toMatchObject({ class: undefined, gender: undefined, status: 'active', page: 1 });
  });
});
