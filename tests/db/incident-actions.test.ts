import { eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { db } from '@/lib/db';
import { guardians, incidents, parentContacts, patients, schools, users, visits } from '@/lib/db/schema';

const holder = vi.hoisted(() => ({ session: null as unknown }));
vi.mock('@/lib/auth/session', () => ({ requirePermission: async () => holder.session, can: () => true }));
vi.mock('next/cache', () => ({ revalidatePath: () => undefined }));
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
  notFound: () => {
    throw new Error('NOT_FOUND');
  },
}));
vi.mock('@/lib/terminology', () => ({ getTerms: async () => ({ features: { incidents: true, contactLog: true } }) }));

const url = process.env.TEST_DATABASE_URL ? process.env.DATABASE_URL : undefined;
const suite = url ? describe : describe.skip;
const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
const redirectOf = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (e) {
    return (e as Error).message;
  }
  return null;
};

suite('incident and contact actions', () => {
  let schoolId: number;
  let userId: number;
  let adaId: number;
  let otherPatient: number;
  let guardianId: number;
  let visitId: number;

  beforeAll(async () => {
    const [s] = await db.insert(schools).values({ name: 'Incident actions school' }).returning();
    schoolId = s!.id;
    const [o] = await db.insert(schools).values({ name: 'Elsewhere school' }).returning();
    const [u] = await db.insert(users).values({ schoolId, name: 'Nurse Ife', email: 'ife@ia.test', status: 'active' }).returning();
    userId = u!.id;
    holder.session = { user: { id: userId, name: 'Nurse Ife', schoolId }, restrictedAccess: new Set<string>(), permissions: new Set(['incidents.manage', 'contacts.manage']), isSuperAdmin: false };
    const p = await db.insert(patients).values([{ schoolId, clinicNo: 'IA-1', type: 'student', firstName: 'Ada', lastName: 'One' }, { schoolId: o!.id, clinicNo: 'IA-X', type: 'student', firstName: 'Zed', lastName: 'Far' }]).returning();
    [adaId, otherPatient] = [p[0]!.id, p[1]!.id];
    const [g] = await db.insert(guardians).values({ patientId: adaId, name: 'Mrs One' }).returning();
    guardianId = g!.id;
    const [v] = await db.insert(visits).values({ schoolId, visitNo: 'IAV-1', patientId: adaId, status: 'completed', complaint: 'Fall', arrivedAt: new Date().toISOString() }).returning();
    visitId = v!.id;
  });

  it('reports an incident, numbering it and linking the visit', async () => {
    const { reportIncident } = await import('@/lib/incidents/actions');
    const good = { patientId: String(adaId), visitId: String(visitId), occurredAt: '2026-12-01T09:30', type: 'fall', location: 'Pitch', severity: 'moderate', description: 'Slipped' };
    expect(await redirectOf(reportIncident({}, form(good)))).toMatch(/^REDIRECT:\/clinic\/incidents\/\d+\?done=saved$/);
    expect(await redirectOf(reportIncident({}, form({ ...good, patientId: '', visitId: '', location: 'Hall' })))).toMatch(/REDIRECT/);
    const rows = await db.select().from(incidents).where(eq(incidents.schoolId, schoolId));
    expect(rows.map((r) => [r.incidentNo, r.patientId, r.visitId, r.reportedBy]).sort()).toEqual([['INC-00001', adaId, visitId, userId], ['INC-00002', null, null, userId]]);
    // 09:30 in Lagos is 08:30 UTC
    expect(new Date(rows.find((r) => r.incidentNo === 'INC-00001')!.occurredAt).toISOString()).toBe('2026-12-01T08:30:00.000Z');
  });

  it('refuses a future time, another school’s patient and a visit that belongs to someone else', async () => {
    const { reportIncident } = await import('@/lib/incidents/actions');
    const base = { occurredAt: '2026-12-01T09:30', type: 'fall', location: 'Pitch', severity: 'mild', description: 'x' };
    expect((await reportIncident({}, form({ ...base, occurredAt: '2999-01-01T09:00' }))).errors?.occurredAt).toMatch(/not happened/);
    expect((await reportIncident({}, form({ ...base, patientId: String(otherPatient) }))).errors?.patientId).toBeTruthy();
    expect((await reportIncident({}, form({ ...base, visitId: String(visitId) }))).errors?.visitId).toBeTruthy();
    expect((await reportIncident({}, form({ ...base, type: 'x', description: '' }))).errors).toMatchObject({ type: expect.any(String), description: expect.any(String) });
  });

  it('logs a contact, checking the guardian belongs to the patient', async () => {
    const { logContact } = await import('@/lib/incidents/actions');
    expect((await logContact({}, form({ patientId: String(adaId), guardianId: String(guardianId), method: 'sms', purpose: 'Fall' }))).saved).toMatch(/logged/);
    expect((await logContact({}, form({ patientId: String(adaId), guardianId: '999999', method: 'sms' }))).errors?.guardianId).toBeTruthy();
    expect((await logContact({}, form({ patientId: String(otherPatient), method: 'sms' }))).errors?.patientId).toBeTruthy();
    expect((await logContact({}, form({ patientId: String(adaId), method: 'sms', contactedAt: '2999-01-01T09:00' }))).errors?.contactedAt).toMatch(/not happened/);
    const rows = await db.select().from(parentContacts).where(eq(parentContacts.schoolId, schoolId));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ patientId: adaId, guardianId, method: 'sms', contactedBy: userId });
  });
});
