import { beforeAll, describe, expect, it } from 'vitest';
import { db } from '@/lib/db';
import { patients, schools, users, visits, vitals } from '@/lib/db/schema';
import { evaluateVitals, isCritical } from '@/lib/domain/vitals/rules';
import { seedFoundation } from '@/lib/seed/foundation';
import { getNormalRanges, listVisitVitals } from '@/lib/visits/vitals';

const url = process.env.TEST_DATABASE_URL ? process.env.DATABASE_URL : undefined;
const suite = url ? describe : describe.skip;

suite('vitals data layer', () => {
  let schoolId: number;
  let otherSchoolId: number;
  let visitId: number;

  beforeAll(async () => {
    ({ schoolId } = await seedFoundation(db as never));
    const [other] = await db.insert(schools).values({ name: 'Vitals other school' }).returning();
    otherSchoolId = other!.id;
    const [nurse] = await db.insert(users).values({ schoolId, name: 'Nurse Bisi', email: 'bisi@vitals.test', status: 'active' }).returning();
    const [p] = await db.insert(patients).values({ schoolId, clinicNo: 'VT-1', firstName: 'Kemi', lastName: 'Vital', gender: 'female', residence: 'day' }).returning();
    const [v] = await db.insert(visits).values({ schoolId, visitNo: 'VT-V1', patientId: p!.id, arrivedAt: new Date().toISOString(), complaint: 'Fever', priority: 'routine', sentBy: 'self', status: 'waiting' }).returning();
    visitId = v!.id;
    const t = Date.now();
    await db.insert(vitals).values([
      { schoolId, patientId: p!.id, visitId, recordedAt: new Date(t).toISOString(), temperatureC: '38.4', pulse: 96, flags: { temperature_c: { status: 'high', value: 38.4, message: 'x' } }, recordedBy: nurse!.id },
      { schoolId, patientId: p!.id, visitId, recordedAt: new Date(t - 3_600_000).toISOString(), temperatureC: '37.0', systolic: 110, diastolic: 70, weightKg: '48.5' },
    ]);
  });

  it('seeds the complaints and the normal ranges once', async () => {
    const before = (await getNormalRanges(schoolId)).length;
    expect(before).toBeGreaterThan(10);
    await seedFoundation(db as never);
    expect((await getNormalRanges(schoolId)).length).toBe(before);
    expect(await getNormalRanges(otherSchoolId)).toEqual([]);
  });

  it('flags readings against the seeded ranges for a teenager', async () => {
    const ranges = await getNormalRanges(schoolId);
    const flags = evaluateVitals(14, { temperature_c: 38.4, pulse: 80, spo2: 90, resp_rate: 18 }, ranges);
    expect(Object.keys(flags).sort()).toEqual(['spo2', 'temperature_c']);
    expect(isCritical({ spo2: 90 })).toBe(true);
    expect(evaluateVitals(14, { temperature_c: 36.8, pulse: 72, spo2: 98 }, ranges)).toEqual({});
  });

  it('lists a visit\'s readings oldest first with numbers, flags and who took them', async () => {
    const list = await listVisitVitals(schoolId, visitId);
    expect(list).toHaveLength(2);
    expect(list[0]).toMatchObject({ temperatureC: 37, systolic: 110, diastolic: 70, weightKg: 48.5, flags: {}, recordedBy: null });
    expect(list[1]).toMatchObject({ temperatureC: 38.4, pulse: 96, recordedBy: 'Nurse Bisi' });
    expect(list[1]!.flags.temperature_c).toMatchObject({ status: 'high' });
  });

  it('never lists another school\'s readings', async () => {
    expect(await listVisitVitals(otherSchoolId, visitId)).toEqual([]);
  });
});
