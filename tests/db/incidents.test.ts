import { beforeAll, describe, expect, it } from 'vitest';
import { db } from '@/lib/db';
import { guardians, incidents, parentContacts, patients, schools, users } from '@/lib/db/schema';
import { getIncident, guardiansOf, listContacts, listIncidents } from '@/lib/incidents/queries';

const url = process.env.TEST_DATABASE_URL ? process.env.DATABASE_URL : undefined;
const suite = url ? describe : describe.skip;

suite('incidents and the guardian contact log', () => {
  let schoolId: number;
  let otherSchool: number;
  let userId: number;
  let patientId: number;
  let guardianId: number;

  beforeAll(async () => {
    const [s] = await db.insert(schools).values({ name: 'Incident school' }).returning();
    schoolId = s!.id;
    const [o] = await db.insert(schools).values({ name: 'Other incident school' }).returning();
    otherSchool = o!.id;
    const [u] = await db.insert(users).values({ schoolId, name: 'Nurse Inc', email: 'inc@inc.test', status: 'active' }).returning();
    userId = u!.id;
    const [p] = await db.insert(patients).values({ schoolId, clinicNo: 'INC-001', type: 'student', firstName: 'Ada', lastName: 'Okoro' }).returning();
    patientId = p!.id;
    const [g] = await db.insert(guardians).values({ patientId, name: 'Mrs Okoro', relationship: 'Mother', phone: '0800', isPreferred: true }).returning();
    guardianId = g!.id;
    await db.insert(guardians).values({ patientId, name: 'Deleted Guardian', deletedAt: new Date().toISOString() });
    const at = (d: string) => new Date(d).toISOString();
    await db.insert(incidents).values([
      { schoolId, incidentNo: 'INC-00001', patientId, occurredAt: at('2026-12-01T10:00:00Z'), type: 'fall', location: 'Football pitch', severity: 'moderate', description: 'Fell', reportedBy: userId },
      { schoolId, incidentNo: 'INC-00002', occurredAt: at('2026-12-05T10:00:00Z'), type: 'fight', location: 'Dining hall', severity: 'severe', description: 'Fight, no one named' },
      { schoolId, incidentNo: 'INC-00003', occurredAt: at('2026-12-03T10:00:00Z'), type: 'fall', location: 'Stairs', severity: 'mild', description: 'Tripped' },
      { schoolId: otherSchool, incidentNo: 'INC-00001', occurredAt: at('2026-12-06T10:00:00Z'), type: 'fall', location: 'Elsewhere', severity: 'mild', description: 'Not ours' },
    ]);
    await db.insert(parentContacts).values([
      { schoolId, patientId, guardianId, method: 'sms', purpose: 'Injury', contactedBy: userId, contactedAt: at('2026-12-01T11:00:00Z') },
      { schoolId, patientId, method: 'phone_call', purpose: 'Follow-up', contactedBy: userId, contactedAt: at('2026-12-02T11:00:00Z') },
    ]);
  });

  it('lists a school’s incidents newest first, including ones with no person named', async () => {
    const all = await listIncidents(schoolId, { type: '', severity: '', location: '', page: 1 });
    expect(all.rows.map((r) => r.incidentNo)).toEqual(['INC-00002', 'INC-00003', 'INC-00001']);
    expect(all.total).toBe(3);
    expect(all.rows[0]!.patientName).toBeNull();
    expect(all.rows[2]).toMatchObject({ patientName: 'Ada Okoro', clinicNo: 'INC-001', reporter: 'Nurse Inc' });
  });

  it('filters by kind, severity and a part of the place', async () => {
    expect((await listIncidents(schoolId, { type: 'fall', severity: '', location: '', page: 1 })).total).toBe(2);
    expect((await listIncidents(schoolId, { type: '', severity: 'severe', location: '', page: 1 })).rows.map((r) => r.incidentNo)).toEqual(['INC-00002']);
    expect((await listIncidents(schoolId, { type: '', severity: '', location: 'PITCH', page: 1 })).total).toBe(1);
    expect((await listIncidents(schoolId, { type: '', severity: '', location: '%', page: 1 })).total).toBe(0);
  });

  it('opens one incident only inside its own school', async () => {
    const [mine] = (await listIncidents(schoolId, { type: '', severity: '', location: 'Stairs', page: 1 })).rows;
    expect((await getIncident(schoolId, mine!.id))?.location).toBe('Stairs');
    expect(await getIncident(otherSchool, mine!.id)).toBeNull();
  });

  it('lists contacts newest first and searches by patient', async () => {
    const all = await listContacts(schoolId, { method: '', q: '', page: 1 });
    expect(all.rows.map((r) => [r.method, r.guardian])).toEqual([['phone_call', null], ['sms', 'Mrs Okoro']]);
    expect((await listContacts(schoolId, { method: 'sms', q: '', page: 1 })).total).toBe(1);
    expect((await listContacts(schoolId, { method: '', q: 'okoro ada', page: 1 })).total).toBe(2);
    expect((await listContacts(schoolId, { method: '', q: 'nobody', page: 1 })).total).toBe(0);
    expect((await listContacts(otherSchool, { method: '', q: '', page: 1 })).total).toBe(0);
  });

  it('offers a patient’s guardians, preferred first, without removed ones', async () => {
    const list = await guardiansOf(patientId);
    expect(list.map((g) => g.id)).toEqual([guardianId]);
  });
});
