import { and, eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { db } from '@/lib/db';
import { beds, normalRanges, patients, schools, shiftHandovers, sickbayAdmissions, users, visits, vitals, wards } from '@/lib/db/schema';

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
vi.mock('@/lib/terminology', () => ({ getTerms: async () => ({ features: { sickBay: true, referrals: true } }) }));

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

suite('sick bay actions and queries', () => {
  let schoolId: number;
  let nurse: number;
  let ada: number;
  let bayo: number;
  let bedA: number;
  let bedB: number;
  let visitId: number;

  beforeAll(async () => {
    const [s] = await db.insert(schools).values({ name: 'Sick bay school' }).returning();
    schoolId = s!.id;
    const [u] = await db.insert(users).values({ schoolId, name: 'Nurse Joy', email: 'joy@sb.test', status: 'active' }).returning();
    nurse = u!.id;
    holder.session = { user: { id: nurse, name: 'Nurse Joy', schoolId }, restrictedAccess: new Set<string>(), permissions: new Set(['sickbay.manage']), isSuperAdmin: false };
    const [w] = await db.insert(wards).values({ schoolId, name: 'Girls ward', gender: 'female' }).returning();
    const made = await db.insert(beds).values([{ schoolId, wardId: w!.id, label: 'G1' }, { schoolId, wardId: w!.id, label: 'G2' }, { schoolId, wardId: w!.id, label: 'G3', isActive: false }]).returning();
    [bedA, bedB] = [made[0]!.id, made[1]!.id];
    const p = await db.insert(patients).values([{ schoolId, clinicNo: 'SB-1', type: 'student', firstName: 'Ada', lastName: 'One', dateOfBirth: '2012-01-01' }, { schoolId, clinicNo: 'SB-2', type: 'student', firstName: 'Bayo', lastName: 'Two' }]).returning();
    [ada, bayo] = [p[0]!.id, p[1]!.id];
    const [v] = await db.insert(visits).values({ schoolId, visitNo: 'SBV-1', patientId: ada, status: 'completed', complaint: 'Fever', arrivedAt: new Date().toISOString() }).returning();
    visitId = v!.id;
    await db.insert(normalRanges).values([{ schoolId, parameter: 'temperature_c', ageMin: '0', ageMax: '120', minValue: '36', maxValue: '37.5' }]);
  });

  it('admits someone to a free bed, numbering the admission and writing the visit outcome', async () => {
    const { admitPatient } = await import('@/lib/sickbay/actions');
    expect(await redirectOf(admitPatient({}, form({ patientId: String(ada), visitId: String(visitId), bedId: String(bedA), reason: 'Fever and vomiting', obsIntervalMinutes: '60' })))).toMatch(/^REDIRECT:\/sick-bay\/admissions\/\d+\?done=admitted$/);
    const [a] = await db.select().from(sickbayAdmissions).where(eq(sickbayAdmissions.patientId, ada));
    expect(a).toMatchObject({ admissionNo: 'ADM-00001', bedId: bedA, status: 'admitted', obsIntervalMinutes: 60, visitId });
  });

  it('refuses a second admission of the same person and a bed that is taken or switched off', async () => {
    const { admitPatient } = await import('@/lib/sickbay/actions');
    expect((await admitPatient({}, form({ patientId: String(ada), reason: 'again' }))).errors?.patientId).toMatch(/already in the sick bay/);
    expect((await admitPatient({}, form({ patientId: String(bayo), bedId: String(bedA), reason: 'x' }))).errors?.bedId).toMatch(/not free/);
    const [off] = await db.select().from(beds).where(and(eq(beds.schoolId, schoolId), eq(beds.label, 'G3')));
    expect((await admitPatient({}, form({ patientId: String(bayo), bedId: String(off!.id), reason: 'x' }))).errors?.bedId).toMatch(/not free/);
    expect((await admitPatient({}, form({ patientId: String(bayo), reason: 'x', admittedAt: '2999-01-01T10:00' }))).errors?.admittedAt).toMatch(/not happened/);
  });

  it('records an observation with flagged readings, and a note-only round', async () => {
    const { recordObservation } = await import('@/lib/sickbay/actions');
    const [a] = await db.select().from(sickbayAdmissions).where(eq(sickbayAdmissions.patientId, ada));
    expect((await recordObservation(a!.id, {}, form({})) ).errors?.notes).toMatch(/at least one/);
    const hot = await recordObservation(a!.id, {}, form({ temperatureC: '39', pulse: '110', meal: 'partial', fluidIntakeMl: '200' }));
    expect(hot.saved).toMatch(/^Observation saved\./);
    expect((await recordObservation(a!.id, {}, form({ notes: 'Sleeping' }))).saved).toBe('Observation recorded.');
    const v = await db.select().from(vitals).where(eq(vitals.sickbayAdmissionId, a!.id));
    expect(v).toHaveLength(1);
    expect(Number(v[0]!.temperatureC)).toBe(39);
    expect(v[0]!.flags).toHaveProperty('temperature_c');
  });

  it('shows the board, the admission and the list', async () => {
    const { bedBoard, freeBeds, getAdmission, listAdmissions } = await import('@/lib/sickbay/queries');
    const terms = { features: { groups: true, subgroups: false }, category: () => 'Staff' } as never;
    const board = await bedBoard(schoolId, terms, 24, new Date());
    expect(board.stats).toMatchObject({ beds: 2, occupied: 1, unbedded: 0 });
    expect(board.wards[0]!.beds.map((b) => [b.label, b.occupant?.name ?? null])).toEqual([['G1', 'Ada One'], ['G2', null]]);
    expect((await freeBeds(schoolId)).map((b) => b.label)).toEqual(['G2']);
    const [a] = await db.select().from(sickbayAdmissions).where(eq(sickbayAdmissions.patientId, ada));
    const full = await getAdmission(schoolId, a!.id, terms);
    expect(full?.observations.map((o) => o.notes ?? o.vital?.temperatureC)).toEqual(['Sleeping', 39]);
    expect(await getAdmission(schoolId + 999, a!.id, terms)).toBeNull();
    const list = await listAdmissions(schoolId, { status: 'admitted', from: '', to: '', q: 'ada', page: 1 }, terms);
    expect(list.total).toBe(1);
  });

  it('moves to another free bed, and refuses an occupied one', async () => {
    const { moveBed } = await import('@/lib/sickbay/actions');
    const [a] = await db.select().from(sickbayAdmissions).where(eq(sickbayAdmissions.patientId, ada));
    expect((await moveBed(a!.id, {}, form({ bedId: String(bedA) }))).errors?.bedId).toMatch(/not free/);
    expect((await moveBed(a!.id, {}, form({ bedId: String(bedB) }))).saved).toMatch(/Moved to bed G2/);
  });

  it('discharges once, with an outcome and summary', async () => {
    const { dischargePatient } = await import('@/lib/sickbay/actions');
    const [a] = await db.select().from(sickbayAdmissions).where(eq(sickbayAdmissions.patientId, ada));
    expect((await dischargePatient(a!.id, {}, form({ dischargeOutcome: 'sent_home' }))).errors?.dischargeSummary).toBeTruthy();
    expect(await redirectOf(dischargePatient(a!.id, {}, form({ dischargeOutcome: 'returned_to_class', dischargeSummary: 'Better' })))).toBe('REDIRECT:/sick-bay?done=discharged');
    expect((await dischargePatient(a!.id, {}, form({ dischargeOutcome: 'sent_home', dischargeSummary: 'again' }))).message).toMatch(/Already discharged/);
    const [after] = await db.select().from(sickbayAdmissions).where(eq(sickbayAdmissions.id, a!.id));
    expect(after).toMatchObject({ status: 'discharged', dischargeOutcome: 'returned_to_class', dischargedBy: nurse });
  });

  it('refers on to the referral form when discharged as referred', async () => {
    const { admitPatient, dischargePatient } = await import('@/lib/sickbay/actions');
    await redirectOf(admitPatient({}, form({ patientId: String(bayo), reason: 'Chest pain' })));
    const [a] = await db.select().from(sickbayAdmissions).where(eq(sickbayAdmissions.patientId, bayo));
    expect(await redirectOf(dischargePatient(a!.id, {}, form({ dischargeOutcome: 'referred', dischargeSummary: 'To hospital' })))).toBe(`REDIRECT:/referrals/new?patient=${bayo}`);
  });

  it('writes a handover note that the next shift acknowledges once', async () => {
    const { acknowledgeHandover, saveHandover } = await import('@/lib/sickbay/actions');
    const { handoverBoard } = await import('@/lib/sickbay/queries');
    expect((await saveHandover({}, form({ shift: 'night' }))).errors?.notes).toBeTruthy();
    expect((await saveHandover({}, form({ shift: 'night', notes: 'All quiet', pendingTasks: 'Check Bayo at 3' }))).saved).toMatch(/saved/);
    const [h] = await db.select().from(shiftHandovers).where(eq(shiftHandovers.schoolId, schoolId));
    await acknowledgeHandover(h!.id);
    await acknowledgeHandover(h!.id);
    const board = await handoverBoard(schoolId);
    expect(board.handovers).toHaveLength(1);
    expect(board.handovers[0]).toMatchObject({ author: 'Nurse Joy', acknowledger: 'Nurse Joy', pendingTasks: 'Check Bayo at 3' });
  });

  it('adds a ward with numbered beds, refuses a duplicate name, adds and removes a bed', async () => {
    const { addBed, addWard, removeBed } = await import('@/lib/sickbay/ward-actions');
    expect((await addWard({}, form({ name: 'Boys ward', gender: 'male', beds: '3' }))).saved).toBe('Added Boys ward.');
    expect((await addWard({}, form({ name: 'boys WARD', gender: 'male' }))).errors?.name).toMatch(/already exists/);
    expect((await addWard({}, form({ name: '', gender: 'male' }))).errors?.name).toBeTruthy();
    const [w] = await db.select().from(wards).where(and(eq(wards.schoolId, schoolId), eq(wards.name, 'Boys ward')));
    expect((await db.select().from(beds).where(eq(beds.wardId, w!.id))).map((b) => b.label).sort()).toEqual(['B-1', 'B-2', 'B-3']);
    expect((await addBed(w!.id, {}, form({ label: 'b-1' }))).errors?.label).toMatch(/already has/);
    expect((await addBed(w!.id, {}, form({ label: 'Cot' }))).saved).toBe('Added Cot.');
    const [cot] = await db.select().from(beds).where(and(eq(beds.wardId, w!.id), eq(beds.label, 'Cot')));
    expect((await removeBed(cot!.id)).saved).toMatch(/removed/);
    expect((await removeBed(cot!.id)).message).toMatch(/already out of use/);
  });

  it('will not close a ward or take a bed out of use while someone is in it', async () => {
    const { closeWard, removeBed } = await import('@/lib/sickbay/ward-actions');
    const { admitPatient } = await import('@/lib/sickbay/actions');
    const [w] = await db.select().from(wards).where(and(eq(wards.schoolId, schoolId), eq(wards.name, 'Boys ward')));
    const [b] = await db.select().from(beds).where(and(eq(beds.wardId, w!.id), eq(beds.label, 'B-1')));
    const [c] = await db.insert(patients).values({ schoolId, clinicNo: 'SB-3', type: 'student', firstName: 'Chike', lastName: 'Three' }).returning();
    await redirectOf(admitPatient({}, form({ patientId: String(c!.id), bedId: String(b!.id), reason: 'Rest' })));
    expect((await removeBed(b!.id)).message).toMatch(/Someone is in this bed/);
    expect((await closeWard(w!.id)).message).toMatch(/Discharge them first/);
    await db.update(sickbayAdmissions).set({ status: 'discharged' }).where(eq(sickbayAdmissions.patientId, c!.id));
    expect((await closeWard(w!.id)).saved).toMatch(/Ward closed/);
    expect(await db.select().from(beds).where(and(eq(beds.wardId, w!.id), eq(beds.isActive, true)))).toHaveLength(0);
  });
});

