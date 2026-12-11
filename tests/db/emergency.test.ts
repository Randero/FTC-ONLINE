import { and, eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { db } from '@/lib/db';
import { emergencies, emergencyProtocols, firstAidKitItems, firstAidKits, firstAidRestocks, guardians, patientAllergies, patientConditions, patientMedications, patients, schools, users, visits } from '@/lib/db/schema';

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
vi.mock('@/lib/terminology', () => ({ getTerms: async () => ({ features: { emergency: true, groups: true, subgroups: false }, category: () => 'Staff' }) }));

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

suite('emergency records, protocols and first-aid kits', () => {
  let schoolId: number;
  let nurse: number;
  let ada: number;
  let outsider: number;
  let visitId: number;

  beforeAll(async () => {
    const [s] = await db.insert(schools).values({ name: 'Emergency school' }).returning();
    schoolId = s!.id;
    const [other] = await db.insert(schools).values({ name: 'Other emergency school' }).returning();
    const [u] = await db.insert(users).values({ schoolId, name: 'Nurse Tolu', email: 'tolu@em.test', status: 'active' }).returning();
    nurse = u!.id;
    holder.session = { user: { id: nurse, name: 'Nurse Tolu', schoolId }, restrictedAccess: new Set<string>(), permissions: new Set(['emergencies.manage']), isSuperAdmin: false };
    const p = await db.insert(patients).values([{ schoolId, clinicNo: 'EM-1', type: 'student', firstName: 'Ada', lastName: 'One', gender: 'female', bloodGroup: 'O+', weightKg: '40.0' }, { schoolId: other!.id, clinicNo: 'EM-X', type: 'student', firstName: 'Zed', lastName: 'Far' }]).returning();
    [ada, outsider] = [p[0]!.id, p[1]!.id];
    const [v] = await db.insert(visits).values({ schoolId, visitNo: 'EMV-1', patientId: ada, status: 'with_clinician', complaint: 'Wheeze', arrivedAt: new Date().toISOString() }).returning();
    visitId = v!.id;
    await db.insert(patientAllergies).values([{ patientId: ada, allergen: 'Penicillin', severity: 'severe', reaction: 'Rash' }, { patientId: ada, allergen: 'Dust', severity: 'mild' }]);
    await db.insert(patientConditions).values([{ patientId: ada, name: 'Asthma', isSerious: true, isActive: true }, { patientId: ada, name: 'Old fracture', isActive: false }]);
    await db.insert(patientMedications).values({ patientId: ada, drugName: 'Salbutamol inhaler', isActive: true });
    await db.insert(guardians).values([{ patientId: ada, name: 'Mrs One', relationship: 'Mother', phone: '0803 123 4567', isPreferred: true }, { patientId: ada, name: 'Mr One', phone: '0805 000 1111' }]);
    await db.insert(emergencyProtocols).values([{ schoolId, slug: 'second', title: 'Second', steps: ['b'], sortOrder: 2 }, { schoolId, slug: 'first', title: 'First', steps: ['a1', 'a2'], warningSigns: ['blue lips'], sortOrder: 1 }]);
  });

  it('lists protocols in order and opens one, only within the school', async () => {
    const { getProtocol, listProtocols } = await import('@/lib/emergency/queries');
    const list = await listProtocols(schoolId);
    expect(list.map((p) => p.slug)).toEqual(['first', 'second']);
    expect((await getProtocol(schoolId, list[0]!.id))?.steps).toEqual(['a1', 'a2']);
    expect(await getProtocol(schoolId + 999, list[0]!.id)).toBeNull();
  });

  it('builds the emergency card: allergies, active conditions, medicines and who to call', async () => {
    const { emergencyCard } = await import('@/lib/emergency/queries');
    const card = await emergencyCard(schoolId, ada, terms);
    expect(card).toMatchObject({ name: 'Ada One', gender: 'Female', bloodGroup: 'O+', weight: '40.0', medications: ['Salbutamol inhaler'] });
    expect(card?.allergies.map((a) => a.name)).toEqual(['Penicillin', 'Dust']);
    expect(card?.conditions).toEqual([{ name: 'Asthma', serious: true }]);
    expect(card?.contacts.map((c) => [c.name, c.tel])).toEqual([['Mrs One', '+2348031234567'], ['Mr One', '+2348050001111']]);
    expect(await emergencyCard(schoolId, outsider, terms)).toBeNull();
  });

  it('records an emergency with a number, for a known or an unknown person', async () => {
    const { recordEmergency } = await import('@/lib/emergency/actions');
    const base = { occurredAt: '2026-12-01T09:30', eventType: 'asthma_attack', event: 'Asthma attack during football', location: 'Pitch' };
    expect(await redirectOf(recordEmergency({}, form({ ...base, patientId: String(ada), visitId: String(visitId), actionsTaken: 'Inhaler given' })))).toMatch(/^REDIRECT:\/emergency\/records\/\d+\?done=created$/);
    expect(await redirectOf(recordEmergency({}, form({ ...base, event: 'Unknown visitor fainted', eventType: 'fainting' })))).toMatch(/REDIRECT/);
    const rows = await db.select().from(emergencies).where(eq(emergencies.schoolId, schoolId));
    expect(rows.map((r) => [r.emergencyNo.replace(/-\d\d-/, '-YY-'), r.patientId, r.recordedBy]).sort()).toEqual([['EMG-YY-00001', ada, nurse], ['EMG-YY-00002', null, nurse]]);
    expect(new Date(rows.find((r) => r.patientId === ada)!.occurredAt).toISOString()).toBe('2026-12-01T08:30:00.000Z');
  });

  it('refuses a future time, a missing description, another school’s patient and someone else’s visit', async () => {
    const { recordEmergency } = await import('@/lib/emergency/actions');
    const base = { occurredAt: '2026-12-01T09:30', eventType: 'burn', event: 'Burn in lab' };
    expect((await recordEmergency({}, form({ ...base, occurredAt: '2999-01-01T09:00' }))).errors?.occurredAt).toMatch(/not happened/);
    expect((await recordEmergency({}, form({ ...base, event: '' }))).errors?.event).toBeTruthy();
    expect((await recordEmergency({}, form({ ...base, patientId: String(outsider) }))).errors?.patientId).toBeTruthy();
    const [bayo] = await db.insert(patients).values({ schoolId, clinicNo: 'EM-2', type: 'student', firstName: 'Bayo', lastName: 'Two' }).returning();
    expect((await recordEmergency({}, form({ ...base, patientId: String(bayo!.id), visitId: String(visitId) }))).errors?.visitId).toBeTruthy();
  });

  it('lists and filters records, opens one and updates its notes', async () => {
    const { getEmergency, listEmergencies } = await import('@/lib/emergency/queries');
    const { updateEmergency } = await import('@/lib/emergency/actions');
    const all = await listEmergencies(schoolId, { type: '', page: 1 }, terms);
    expect(all.total).toBe(2);
    expect(all.rows.find((r) => r.patientId === ada)).toMatchObject({ name: 'Ada One', recorder: 'Nurse Tolu' });
    expect(all.rows.find((r) => r.patientId === null)?.name).toBeNull();
    expect((await listEmergencies(schoolId, { type: 'fainting', page: 1 }, terms)).total).toBe(1);
    const mine = all.rows.find((r) => r.patientId === ada)!;
    const e = await getEmergency(schoolId, mine.id, terms);
    expect(e?.patient?.name).toBe('Ada One');
    expect(e?.contacts[0]?.tel).toBe('+2348031234567');
    expect(e?.visitNo).toBe('EMV-1');
    expect(await getEmergency(schoolId + 999, mine.id, terms)).toBeNull();
    expect((await updateEmergency(mine.id, {}, form({ actionsTaken: 'Inhaler, then ambulance', outcome: 'Sent to hospital' }))).saved).toMatch(/updated/);
    const [after] = await db.select().from(emergencies).where(eq(emergencies.id, mine.id));
    expect(after).toMatchObject({ actionsTaken: 'Inhaler, then ambulance', outcome: 'Sent to hospital', event: 'Asthma attack during football' });
  });

  it('adds a kit with the standard contents and refuses a missing name or place', async () => {
    const { addKit } = await import('@/lib/emergency/actions');
    expect((await addKit({}, form({ name: '', location: 'Hall' }))).errors?.name).toBeTruthy();
    expect((await addKit({}, form({ name: 'Hall kit', location: '' }))).errors?.location).toBeTruthy();
    expect(await redirectOf(addKit({}, form({ name: 'Hall kit', location: 'Main hall', custodian: 'Bursar' })))).toMatch(/^REDIRECT:\/emergency\/kits\/\d+\?done=added$/);
    const [k] = await db.select().from(firstAidKits).where(eq(firstAidKits.schoolId, schoolId));
    const items = await db.select().from(firstAidKitItems).where(eq(firstAidKitItems.firstAidKitId, k!.id));
    expect(items).toHaveLength(9);
    expect(items.every((i) => i.currentQty === i.expectedQty)).toBe(true);
  });

  it('updates details and adds an item, then a check records changes and sets the status', async () => {
    const { checkKit, updateKit } = await import('@/lib/emergency/actions');
    const { getKit, listKits } = await import('@/lib/emergency/queries');
    const [k] = await db.select().from(firstAidKits).where(eq(firstAidKits.schoolId, schoolId));
    expect((await updateKit(k!.id, {}, form({ name: 'Hall kit', location: 'Main hall', newItem: 'Burn gel', newExpected: '2' }))).saved).toMatch(/Burn gel added/);
    let kit = await getKit(schoolId, k!.id);
    const gel = kit!.items.find((i) => i.name === 'Burn gel')!;
    expect(gel).toMatchObject({ expectedQty: 2, currentQty: 0 });
    // a bad entry changes nothing
    expect((await checkKit(k!.id, {}, form({ [`qty_${gel.id}`]: 'many' }))).errors?.[`qty_${gel.id}`]).toBeTruthy();
    expect((await db.select().from(firstAidRestocks).where(eq(firstAidRestocks.firstAidKitId, k!.id)))).toHaveLength(0);

    const plasters = kit!.items.find((i) => i.name === 'Adhesive plasters')!;
    const first = await checkKit(k!.id, {}, form({ [`qty_${gel.id}`]: '2', [`qty_${plasters.id}`]: '12', [`expires_${plasters.id}`]: '2999-01-01', notes: 'Refilled' }));
    expect(first.saved).toMatch(/still need attention/);
    kit = await getKit(schoolId, k!.id);
    expect(kit).toMatchObject({ status: 'needs_restock' });
    expect(kit!.lastCheckedOn).toBeTruthy();
    expect(kit!.items.find((i) => i.id === plasters.id)).toMatchObject({ currentQty: 12, expiresOn: '2999-01-01' });
    expect(kit!.restocks[0]?.notes).toMatch(/^Refilled\n/);
    expect(kit!.restocks[0]?.notes).toContain('Adhesive plasters: 20 → 12');
    expect(kit!.restocks[0]?.notes).toContain('Burn gel: 0 → 2');
    expect(kit!.restocks[0]?.by).toBe('Nurse Tolu');

    const fixed = await checkKit(k!.id, {}, form({ [`qty_${plasters.id}`]: '20' }));
    expect(fixed.saved).toBe('Kit check saved: complete and in date.');
    expect((await getKit(schoolId, k!.id))?.status).toBe('ok');
    const [summary] = await listKits(schoolId);
    expect(summary).toMatchObject({ itemCount: 10, short: 0, expiring: 0 });
  });

  it('does not show or change another school’s kit', async () => {
    const { checkKit } = await import('@/lib/emergency/actions');
    const { getKit } = await import('@/lib/emergency/queries');
    const [other] = await db.select().from(schools).where(eq(schools.name, 'Other emergency school'));
    const [theirs] = await db.insert(firstAidKits).values({ schoolId: other!.id, name: 'Their kit', location: 'Elsewhere' }).returning();
    expect(await getKit(schoolId, theirs!.id)).toBeNull();
    expect(await redirectOf(checkKit(theirs!.id, {}, form({})))).toBe('NOT_FOUND');
    expect(await db.select().from(firstAidRestocks).where(and(eq(firstAidRestocks.firstAidKitId, theirs!.id)))).toHaveLength(0);
  });
});
