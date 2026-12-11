import { and, eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { db } from '@/lib/db';
import { dosingTemplates, items, schools, stockBatches, stockMovements, users } from '@/lib/db/schema';
import { allTemplates } from '@/lib/pharmacy/rx-queries';
import { receiveStock, StockError } from '@/lib/pharmacy/stock-service';
import { finaliseStocktake, getStocktake, listStocktakes, saveCounts, startStocktake } from '@/lib/pharmacy/stocktake';

const url = process.env.TEST_DATABASE_URL ? process.env.DATABASE_URL : undefined;
const suite = url ? describe : describe.skip;

suite('stock-take', () => {
  let schoolId: number;
  let otherSchool: number;
  let userId: number;
  let para: number;
  let amox: number;

  beforeAll(async () => {
    const [s] = await db.insert(schools).values({ name: 'Stock-take school' }).returning();
    schoolId = s!.id;
    const [o] = await db.insert(schools).values({ name: 'Other stock-take school' }).returning();
    otherSchool = o!.id;
    const [u] = await db.insert(users).values({ schoolId, name: 'Counter', email: 'count@st.test', status: 'active' }).returning();
    userId = u!.id;
    const made = await db
      .insert(items)
      .values([
        { schoolId, type: 'drug', genericName: 'Paracetamol', strength: '500 mg', form: 'tablet', unit: 'tablet' },
        { schoolId, type: 'drug', genericName: 'Amoxicillin', strength: '250 mg', form: 'capsule', unit: 'capsule' },
      ])
      .returning();
    [para, amox] = [made[0]!.id, made[1]!.id];
  });

  it('refuses to start with nothing to count', async () => {
    await expect(startStocktake(schoolId, userId, { title: 'Empty', countedOn: '2026-12-10', notes: null })).rejects.toBeInstanceOf(StockError);
  });

  it('starts a count with a line per batch, only one open at a time', async () => {
    await receiveStock(schoolId, userId, { supplierId: null, invoiceNo: null, receivedOn: '2026-12-01', notes: null }, [
      { itemId: para, batchNo: 'P1', quantity: 100, unitCost: 2, manufacturedOn: null, expiresOn: '2027-06-01' },
      { itemId: amox, batchNo: 'A1', quantity: 20, unitCost: 5, manufacturedOn: null, expiresOn: '2027-03-01' },
    ]);
    const st = await startStocktake(schoolId, userId, { title: 'Term count', countedOn: '2026-12-10', notes: null });
    expect(st.reference).toBe('ST-0001');
    await expect(startStocktake(schoolId, userId, { title: 'Second', countedOn: '2026-12-10', notes: null })).rejects.toThrow(/already in progress/);
    const full = await getStocktake(schoolId, st.id);
    expect(full?.lines.map((l) => [l.item, l.batchNo, l.systemQty, l.countedQty])).toEqual([
      ['Amoxicillin 250 mg capsule', 'A1', 20, null],
      ['Paracetamol 500 mg tablet', 'P1', 100, null],
    ]);
    expect(await getStocktake(otherSchool, st.id)).toBeNull();
  });

  it('saves counts, reports the variances and their value, then finishes by adjusting only counted batches', async () => {
    const [open] = await listStocktakes(schoolId);
    const sheet = (await getStocktake(schoolId, open!.id))!;
    const amoxLine = sheet.lines.find((l) => l.batchNo === 'A1')!;
    await saveCounts(schoolId, open!.id, new Map([[amoxLine.id, { counted: 17, note: 'three broken' }]]));
    const mid = (await getStocktake(schoolId, open!.id))!;
    expect(mid.summary).toEqual({ counted: 1, total: 2, variances: 1, shortage: 15, surplus: 0 });

    const done = await finaliseStocktake(schoolId, open!.id, userId);
    expect(done).toEqual({ reference: 'ST-0001', adjusted: 1 });
    const [a] = await db.select().from(stockBatches).where(and(eq(stockBatches.schoolId, schoolId), eq(stockBatches.batchNo, 'A1')));
    const [p] = await db.select().from(stockBatches).where(and(eq(stockBatches.schoolId, schoolId), eq(stockBatches.batchNo, 'P1')));
    expect(Number(a!.quantityRemaining)).toBe(17);
    expect(Number(p!.quantityRemaining)).toBe(100); // not counted, so left alone
    const moves = await db.select().from(stockMovements).where(and(eq(stockMovements.schoolId, schoolId), eq(stockMovements.type, 'stocktake')));
    expect(moves).toHaveLength(1);
    expect(Number(moves[0]!.quantity)).toBe(-3);
    expect(moves[0]!.reason).toContain('ST-0001: three broken');
  });

  it('cannot be changed or finished twice', async () => {
    const [done] = await listStocktakes(schoolId);
    expect(done!.status).toBe('finalised');
    await expect(saveCounts(schoolId, done!.id, new Map())).rejects.toThrow(/finalised/);
    await expect(finaliseStocktake(schoolId, done!.id, userId)).rejects.toThrow(/already finalised/);
    await expect(finaliseStocktake(otherSchool, done!.id, userId)).rejects.toThrow(/no longer exists/);
  });

  it('lets a new count start once the last one is finished', async () => {
    const next = await startStocktake(schoolId, userId, { title: 'Next', countedOn: '2026-12-11', notes: null });
    expect(next.reference).toBe('ST-0002');
    const sheet = (await getStocktake(schoolId, next.id))!;
    expect(sheet.lines.find((l) => l.batchNo === 'A1')?.systemQty).toBe(17);
  });
});

suite('dosing templates list', () => {
  it('shows every template of a school with its drug, switched off ones too', async () => {
    const [s] = await db.insert(schools).values({ name: 'Template school' }).returning();
    const [i] = await db.insert(items).values({ schoolId: s!.id, type: 'drug', genericName: 'Artemether', strength: '20 mg', form: 'tablet', unit: 'tablet' }).returning();
    await db.insert(dosingTemplates).values([
      { schoolId: s!.id, name: 'ACT 5-14 kg', conditionName: 'Malaria', itemId: i!.id, weightMinKg: '5', weightMaxKg: '14', doseQty: '1', frequency: 'BD', dosesPerDay: 2, route: 'oral', durationDays: 3, isActive: true },
      { schoolId: s!.id, name: 'Old', itemId: i!.id, doseQty: '2', frequency: 'OD', dosesPerDay: 1, route: 'oral', durationDays: 1, isActive: false },
    ]);
    const list = await allTemplates(s!.id);
    expect(list.map((t) => [t.name, t.isActive, t.itemName, t.weightMin, t.weightMax])).toEqual([
      ['ACT 5-14 kg', true, 'Artemether 20 mg tablet', 5, 14],
      ['Old', false, 'Artemether 20 mg tablet', null, null],
    ]);
  });
});
