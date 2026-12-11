import { and, eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { db } from '@/lib/db';
import { clinicalNotes, guardians, hospitals, items, patientAllergies, dispensings, patients, referrals, stockBatches, schools, treatments, users, visits, vitals } from '@/lib/db/schema';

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
vi.mock('@/lib/terminology', () => ({ getTerms: async () => ({ features: { referrals: true, groups: true, subgroups: false }, category: () => 'Staff' }) }));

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
const terms = { features: { groups: true, subgroups: false }, category: () => 'Staff' } as never;

suite('referrals and the hospital directory', () => {
  let schoolId: number;
  let nurse: number;
  let ada: number;
  let otherPatient: number;
  let visitId: number;
  let hospitalId: number;

  beforeAll(async () => {
    const [s] = await db.insert(schools).values({ name: 'Referral school' }).returning();
    schoolId = s!.id;
    const [other] = await db.insert(schools).values({ name: 'Another school' }).returning();
    const [u] = await db.insert(users).values({ schoolId, name: 'Nurse Kemi', email: 'kemi@ref.test', status: 'active' }).returning();
    nurse = u!.id;
    holder.session = { user: { id: nurse, name: 'Nurse Kemi', schoolId }, restrictedAccess: new Set<string>(), permissions: new Set(['referrals.manage']), isSuperAdmin: false };
    const p = await db.insert(patients).values([{ schoolId, clinicNo: 'RF-1', type: 'student', firstName: 'Ada', lastName: 'One', gender: 'female', dateOfBirth: '2012-05-01' }, { schoolId: other!.id, clinicNo: 'RF-X', type: 'student', firstName: 'Zed', lastName: 'Far' }]).returning();
    [ada, otherPatient] = [p[0]!.id, p[1]!.id];
    const [v] = await db.insert(visits).values({ schoolId, visitNo: 'RFV-1', patientId: ada, status: 'with_clinician', complaint: 'Twisted ankle', arrivedAt: new Date().toISOString() }).returning();
    visitId = v!.id;
    await db.insert(guardians).values({ patientId: ada, name: 'Mrs One', relationship: 'Mother', phone: '0801' });
    await db.insert(patientAllergies).values({ patientId: ada, allergen: 'Penicillin', severity: 'severe' });
    await db.insert(vitals).values({ schoolId, patientId: ada, visitId, recordedAt: new Date().toISOString(), temperatureC: '37.0', systolic: 110, diastolic: 70, pulse: 90 });
    await db.insert(clinicalNotes).values({ schoolId, visitId, patientId: ada, kind: 'nurse', examination: 'Swollen ankle', assessment: 'Possible fracture', authorId: nurse });
    await db.insert(treatments).values({ schoolId, visitId, patientId: ada, type: 'other', description: 'Ice and splint', givenAt: new Date().toISOString() });
    const [item] = await db.insert(items).values({ schoolId, genericName: 'Ibuprofen', strength: '400 mg', form: 'tablet' }).returning();
    const [batch] = await db.insert(stockBatches).values({ schoolId, itemId: item!.id, batchNo: 'B1', quantityReceived: '10', quantityRemaining: '10' }).returning();
    await db.insert(dispensings).values({ schoolId, patientId: ada, visitId, itemId: item!.id, batchId: batch!.id, quantity: '2', dispensedBy: nurse, dispensedAt: new Date().toISOString() });
    await db.insert(hospitals).values({ schoolId: other!.id, name: 'Other school hospital' });
  });

  it('adds directory entries, rejects bad ones, edits and hides one', async () => {
    const { addHospital, updateHospital } = await import('@/lib/referrals/actions');
    const { activeHospitals, listHospitals } = await import('@/lib/referrals/queries');
    expect((await addHospital({}, form({ name: '', type: 'hospital' }))).errors?.name).toBeTruthy();
    expect((await addHospital({}, form({ name: 'Far Clinic', type: 'clinic', distanceKm: '12', specialties: 'Eyes' }))).saved).toBe('Added Far Clinic.');
    expect((await addHospital({}, form({ name: 'City General', type: 'hospital', distanceKm: '3.5', phone: '0802' }))).saved).toBe('Added City General.');
    await addHospital({}, form({ name: 'No distance lab', type: 'laboratory' }));
    const list = await listHospitals(schoolId, { q: '', type: '' });
    expect(list.map((h) => h.name)).toEqual(['City General', 'Far Clinic', 'No distance lab']);
    expect((await listHospitals(schoolId, { q: 'eyes', type: '' })).map((h) => h.name)).toEqual(['Far Clinic']);
    expect((await listHospitals(schoolId, { q: '', type: 'laboratory' })).map((h) => h.name)).toEqual(['No distance lab']);
    hospitalId = list[0]!.id;
    const far = list[1]!;
    expect((await updateHospital(far.id, {}, form({ name: 'Far Clinic', type: 'clinic', isActive: 'off' }))).saved).toMatch(/updated/);
    expect((await activeHospitals(schoolId)).map((h) => h.name)).toEqual(['City General', 'No distance lab']);
  });

  it('prefills a referral from the visit: reason, findings and what was given', async () => {
    const { referralPrefill } = await import('@/lib/referrals/queries');
    const p = await referralPrefill(schoolId, visitId);
    expect(p.reason).toBe('Twisted ankle');
    expect(p.findings).toBe('Vitals: temp 37.0 °C, BP 110/70, pulse 90, SpO₂ –%.\nSwollen ankle\nPossible fracture');
    expect(p.given).toBe('Ice and splint\nDrugs given: Ibuprofen 400 mg tablet');
  });

  it('creates a referral, numbering it and completing the open visit as referred', async () => {
    const { createReferral } = await import('@/lib/referrals/actions');
    const base = { patientId: String(ada), visitId: String(visitId), hospitalId: String(hospitalId), urgency: 'urgent', reason: 'Suspected fracture', transport: 'ambulance', parentNotified: 'on', parentNotifiedHow: 'Phone call' };
    expect(await redirectOf(createReferral({}, form(base)))).toMatch(/^REDIRECT:\/referrals\/\d+\?done=created$/);
    const [r] = await db.select().from(referrals).where(eq(referrals.schoolId, schoolId));
    expect(r).toMatchObject({ patientId: ada, hospitalId, visitId, status: 'pending', referredBy: nurse, transport: 'ambulance', parentNotified: true, parentNotifiedBy: nurse, parentNotifiedHow: 'Phone call' });
    expect(r!.referralNo).toMatch(/^REF-\d\d-00001$/);
    const [v] = await db.select().from(visits).where(eq(visits.id, visitId));
    expect(v).toMatchObject({ status: 'completed', outcome: 'referred', attendedBy: nurse });
  });

  it('refuses a missing choice, another school’s patient or hospital, and a visit of someone else', async () => {
    const { createReferral } = await import('@/lib/referrals/actions');
    const base = { patientId: String(ada), hospitalId: String(hospitalId), urgency: 'routine', reason: 'Check-up' };
    expect((await createReferral({}, form({ ...base, reason: '', urgency: 'x' }))).errors).toMatchObject({ reason: expect.any(String), urgency: expect.any(String) });
    expect((await createReferral({}, form({ ...base, patientId: String(otherPatient) }))).errors?.patientId).toBeTruthy();
    const [foreign] = await db.select().from(hospitals).where(eq(hospitals.name, 'Other school hospital'));
    expect((await createReferral({}, form({ ...base, hospitalId: String(foreign!.id) }))).errors?.hospitalId).toBeTruthy();
    const [far] = await db.select().from(hospitals).where(and(eq(hospitals.schoolId, schoolId), eq(hospitals.name, 'Far Clinic')));
    expect((await createReferral({}, form({ ...base, hospitalId: String(far!.id) }))).errors?.hospitalId).toMatch(/directory/);
    const [elsewhere] = await db.insert(visits).values({ schoolId, visitNo: 'RFV-2', patientId: ada, status: 'completed', complaint: 'x', arrivedAt: new Date().toISOString() }).returning();
    const [bayo] = await db.insert(patients).values({ schoolId, clinicNo: 'RF-2', type: 'student', firstName: 'Bayo', lastName: 'Two' }).returning();
    expect((await createReferral({}, form({ ...base, patientId: String(bayo!.id), visitId: String(elsewhere!.id) }))).errors?.visitId).toBeTruthy();
    expect((await createReferral({}, form({ ...base, escortUserId: '999999' }))).errors?.escortUserId).toBeTruthy();
  });

  it('shows the list, filters it, and opens a referral with the letter details', async () => {
    const { getReferral, listReferrals } = await import('@/lib/referrals/queries');
    const all = await listReferrals(schoolId, { status: '', urgency: '', hospital: null, q: '', page: 1 }, terms);
    expect(all).toMatchObject({ total: 1, open: 1 });
    expect(all.rows[0]).toMatchObject({ name: 'Ada One', hospital: 'City General' });
    expect((await listReferrals(schoolId, { status: 'closed', urgency: '', hospital: null, q: '', page: 1 }, terms)).total).toBe(0);
    expect((await listReferrals(schoolId, { status: '', urgency: 'urgent', hospital: hospitalId, q: 'ada', page: 1 }, terms)).total).toBe(1);
    const r = await getReferral(schoolId, all.rows[0]!.id, terms);
    expect(r?.guardians.map((g) => g.name)).toEqual(['Mrs One']);
    expect(r?.allergies.map((a) => a.allergen)).toEqual(['Penicillin']);
    expect(r?.referrer).toBe('Nurse Kemi');
    expect(await getReferral(schoolId + 999, all.rows[0]!.id, terms)).toBeNull();
  });

  it('records the hospital result, stamping who told the parent only once', async () => {
    const { recordResult } = await import('@/lib/referrals/actions');
    const [r] = await db.select().from(referrals).where(eq(referrals.schoolId, schoolId));
    expect((await recordResult(r!.id, {}, form({ status: 'discharged', admittedOn: '2026-12-05', dischargedOn: '2026-12-02' }))).errors?.dischargedOn).toBeTruthy();
    const before = r!.parentNotifiedAt;
    expect((await recordResult(r!.id, {}, form({ status: 'admitted', hospitalDiagnosis: 'Fracture', admittedOn: '2026-12-02', parentNotified: 'on' }))).saved).toBe('Hospital result recorded.');
    const [after] = await db.select().from(referrals).where(eq(referrals.id, r!.id));
    expect(after).toMatchObject({ status: 'admitted', hospitalDiagnosis: 'Fracture', admittedOn: '2026-12-02', resultRecordedBy: nurse, parentNotified: true });
    expect(after!.parentNotifiedAt).toBe(before);
    await recordResult(r!.id, {}, form({ status: 'returned', returnedOn: '2026-12-09' }));
    const [last] = await db.select().from(referrals).where(eq(referrals.id, r!.id));
    expect(last).toMatchObject({ status: 'returned', parentNotified: false, parentNotifiedAt: null });
  });

  it('hides a hospital that has referrals and removes one that has none', async () => {
    const { removeHospital } = await import('@/lib/referrals/actions');
    expect((await removeHospital(hospitalId)).saved).toMatch(/hidden instead of deleted/);
    const [h] = await db.select().from(hospitals).where(eq(hospitals.id, hospitalId));
    expect(h!.isActive).toBe(false);
    const [lab] = await db.select().from(hospitals).where(and(eq(hospitals.schoolId, schoolId), eq(hospitals.name, 'No distance lab')));
    expect((await removeHospital(lab!.id)).saved).toBe('Removed from the directory.');
    expect((await removeHospital(lab!.id)).message).toMatch(/already removed/);
    const [foreign] = await db.select().from(hospitals).where(eq(hospitals.name, 'Other school hospital'));
    expect((await removeHospital(foreign!.id)).message).toMatch(/already removed/);
  });
});
