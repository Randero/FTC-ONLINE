import { eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { db } from '@/lib/db';
import { dispensings, items, patientAllergies, patients, prescriptionItems, prescriptions, schools, users, visits } from '@/lib/db/schema';
import { checkSafety, parseRxForm } from '@/lib/domain/pharmacy/prescribing';
import { getPrescription, listPrescriptions, prescribableDrugs, prescriptionsForVisit, safetyProfile, waitingPrescriptionCount } from '@/lib/pharmacy/rx-queries';
import { cancelRx, createRx, dispenseLines } from '@/lib/pharmacy/rx-service';
import { receiveStock, StockError } from '@/lib/pharmacy/stock-service';

const url = process.env.TEST_DATABASE_URL ? process.env.DATABASE_URL : undefined;
const suite = url ? describe : describe.skip;
const TODAY = '2026-12-10';

suite('prescribing and dispensing', () => {
  let schoolId: number;
  let userId: number;
  let patientId: number;
  let visitId: number;
  let para: number;
  let amox: number;

  const form = (rows: Record<string, string>[]) => {
    const f = new FormData();
    for (const r of rows) for (const k of ['rxItem', 'rxDose', 'rxFreq', 'rxRoute', 'rxDays', 'rxQty', 'rxInstr']) f.append(k, r[k] ?? '');
    return f;
  };
  const prescribe = async (rows: Record<string, string>[]) => {
    const drugs = await prescribableDrugs(schoolId, TODAY);
    const parsed = parseRxForm(form(rows), new Map(drugs.map((d) => [d.id, d.name])));
    if (!parsed.ok) throw new Error(JSON.stringify(parsed.errors));
    return createRx(schoolId, userId, { visitId, patientId }, parsed.input, 30, parsed.input.lines.map(() => []), false);
  };
  const drugMap = async () => new Map((await prescribableDrugs(schoolId, TODAY)).map((d) => [d.id, { name: d.name, unit: d.unit }]));

  beforeAll(async () => {
    const [s] = await db.insert(schools).values({ name: 'Rx school' }).returning();
    schoolId = s!.id;
    const [u] = await db.insert(users).values({ schoolId, name: 'Dr Rx', email: 'dr@rx.test', status: 'active' }).returning();
    userId = u!.id;
    const [p] = await db.insert(patients).values({ schoolId, clinicNo: 'RX-001', type: 'student', firstName: 'Tolu', lastName: 'Rx', weightKg: '30.0' }).returning();
    patientId = p!.id;
    const [v] = await db.insert(visits).values({ schoolId, visitNo: 'V-RX-1', patientId, status: 'with_clinician', priority: 'routine', complaint: 'Fever', arrivedAt: new Date().toISOString() }).returning();
    visitId = v!.id;
    const made = await db
      .insert(items)
      .values([
        { schoolId, type: 'drug', genericName: 'Paracetamol', strength: '500 mg', form: 'tablet', unit: 'tablet', drugClass: 'paracetamol', strengthMg: '500', maxSingleMgPerKg: '15', maxDailyMgPerKg: '60' },
        { schoolId, type: 'drug', genericName: 'Amoxicillin', strength: '500 mg', form: 'capsule', unit: 'capsule', drugClass: 'penicillin', strengthMg: '500', maxDailyMgPerKg: '90' },
        { schoolId, type: 'consumable', genericName: 'Gauze', unit: 'pack' },
      ])
      .returning();
    [para, amox] = [made[0]!.id, made[1]!.id];
    await receiveStock(schoolId, userId, { supplierId: null, invoiceNo: null, receivedOn: TODAY, notes: null }, [
      { itemId: para, batchNo: 'P-NEAR', quantity: 6, unitCost: 2, manufacturedOn: null, expiresOn: '2027-01-10' },
      { itemId: para, batchNo: 'P-FAR', quantity: 50, unitCost: 2, manufacturedOn: null, expiresOn: '2027-09-01' },
      { itemId: amox, batchNo: 'A-OLD', quantity: 100, unitCost: 5, manufacturedOn: null, expiresOn: '2026-12-01' },
    ]);
  });

  it('offers only drugs for prescribing, with usable stock (expired batches do not count)', async () => {
    const drugs = await prescribableDrugs(schoolId, TODAY);
    expect(drugs.map((d) => d.name)).toEqual(['Amoxicillin 500 mg capsule', 'Paracetamol 500 mg tablet']);
    expect(drugs.find((d) => d.id === para)?.onHand).toBe(56);
    expect(drugs.find((d) => d.id === amox)?.onHand).toBe(0);
  });

  it('writes a numbered prescription with its lines and the patient safety profile', async () => {
    await db.insert(patientAllergies).values({ patientId, type: 'drug', allergen: 'Penicillin', severity: 'severe', reaction: 'Rash' });
    const profile = await safetyProfile(patientId);
    expect(profile.weightKg).toBe(30);
    expect(profile.allergies).toHaveLength(1);
    const drugs = await prescribableDrugs(schoolId, TODAY);
    const warnings = checkSafety({ ...profile, item: drugs.find((d) => d.id === amox)!, doseQty: 1, dosesPerDay: 3 });
    expect(warnings[0]).toMatchObject({ level: 'danger', type: 'allergy' });

    const rx = await prescribe([{ rxItem: String(para), rxDose: '1', rxFreq: 'TDS', rxRoute: 'oral', rxDays: '2', rxQty: '6' }, { rxItem: String(amox), rxDose: '1', rxFreq: 'BD', rxRoute: 'oral', rxDays: '5', rxQty: '10' }]);
    expect(rx.rxNo).toMatch(/^RX-\d{2}-\d{5}$/);
    const view = await getPrescription(schoolId, rx.id, TODAY);
    expect(view?.status).toBe('pending');
    expect(view?.lines.map((l) => [l.name, l.quantity, l.onHand])).toEqual([['Paracetamol 500 mg tablet', 6, 56], ['Amoxicillin 500 mg capsule', 10, 0]]);
    expect(await getPrescription(schoolId + 999, rx.id, TODAY)).toBeNull();
    expect((await prescriptionsForVisit(schoolId, visitId)).map((r) => r.id)).toContain(rx.id);
    expect(await waitingPrescriptionCount(schoolId)).toBe(1);
  });

  it('dispenses part of a line from the earliest-expiring batch, then the rest, and records who gave what', async () => {
    const [rx] = await db.select().from(prescriptions).where(eq(prescriptions.schoolId, schoolId));
    const lines = await db.select().from(prescriptionItems).where(eq(prescriptionItems.prescriptionId, rx!.id));
    const paraLine = lines.find((l) => l.itemId === para)!;
    const drugs = await drugMap();

    const first = await dispenseLines(schoolId, userId, rx!.id, new Map([[paraLine.id, 4]]), drugs, TODAY);
    expect(first.status).toBe('partial');
    expect(first.given[0]).toContain('batch P-NEAR');

    // 2 left in P-NEAR, so the last 2 tablets also come from there; nothing is taken from P-FAR yet
    const second = await dispenseLines(schoolId, userId, rx!.id, new Map([[paraLine.id, 2]]), drugs, TODAY);
    expect(second.given[0]).toContain('batch P-NEAR');
    const view = await getPrescription(schoolId, rx!.id, TODAY);
    expect(view?.lines.find((l) => l.itemId === para)).toMatchObject({ dispensed: 6, left: 0, status: 'dispensed' });
    expect(view?.given.map((g) => [g.batchNo, g.quantity])).toEqual([['P-NEAR', 4], ['P-NEAR', 2]]);
    expect(view?.status).toBe('partial');
    expect(await db.select().from(dispensings).where(eq(dispensings.prescriptionItemId, paraLine.id))).toHaveLength(2);
  });

  it('refuses more than is left, or a drug with no usable stock, and takes nothing when one line fails', async () => {
    const [rx] = await db.select().from(prescriptions).where(eq(prescriptions.schoolId, schoolId));
    const lines = await db.select().from(prescriptionItems).where(eq(prescriptionItems.prescriptionId, rx!.id));
    const paraLine = lines.find((l) => l.itemId === para)!;
    const amoxLine = lines.find((l) => l.itemId === amox)!;
    const drugs = await drugMap();
    await expect(dispenseLines(schoolId, userId, rx!.id, new Map([[paraLine.id, 1]]), drugs, TODAY)).rejects.toThrow('only 0 left');
    // the amoxicillin batch expired on 2026-12-01
    await expect(dispenseLines(schoolId, userId, rx!.id, new Map([[amoxLine.id, 2]]), drugs, TODAY)).rejects.toBeInstanceOf(StockError);
    const view = await getPrescription(schoolId, rx!.id, TODAY);
    expect(view?.lines.find((l) => l.itemId === amox)?.dispensed).toBe(0);
  });

  it('cannot cancel once something has been given, but can cancel an untouched prescription', async () => {
    const [rx] = await db.select().from(prescriptions).where(eq(prescriptions.schoolId, schoolId));
    await expect(cancelRx(schoolId, rx!.id)).rejects.toThrow('already been given');
    const fresh = await prescribe([{ rxItem: String(para), rxDose: '1', rxFreq: 'OD', rxRoute: 'oral', rxDays: '1', rxQty: '1' }]);
    expect(await cancelRx(schoolId, fresh.id)).toMatchObject({ rxNo: fresh.rxNo });
    expect((await getPrescription(schoolId, fresh.id, TODAY))?.status).toBe('cancelled');
    await expect(cancelRx(schoolId, fresh.id)).rejects.toThrow('already cancelled');
    await expect(dispenseLines(schoolId, userId, fresh.id, new Map(), await drugMap(), TODAY)).rejects.toThrow('cancelled');
    await expect(cancelRx(schoolId + 999, fresh.id)).rejects.toThrow('no longer exists');
  });

  it('lists prescriptions by waiting / dispensed / cancelled and searches by patient or number', async () => {
    const open = await listPrescriptions(schoolId, 'open', '', 1);
    expect(open.rows).toHaveLength(1);
    expect(open.rows[0]).toMatchObject({ patientName: 'Tolu Rx', lines: 2, status: 'partial' });
    expect(open.counts).toEqual({ open: 1, dispensed: 0, cancelled: 1 });
    expect((await listPrescriptions(schoolId, 'open', 'tolu', 1)).total).toBe(1);
    expect((await listPrescriptions(schoolId, 'open', 'nobody', 1)).total).toBe(0);
    expect((await listPrescriptions(schoolId, 'cancelled', open.rows[0]!.rxNo, 1)).total).toBe(0);
    expect((await listPrescriptions(schoolId + 999, 'open', '', 1)).total).toBe(0);
  });
});
