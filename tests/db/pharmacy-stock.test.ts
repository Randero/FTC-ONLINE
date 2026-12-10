import { eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { db } from '@/lib/db';
import { items, schools, stockBatches, stockMovements, users } from '@/lib/db/schema';
import { getReceipt, itemBatches, listBatches, listItems, listMovements, pharmacyAlertCounts } from '@/lib/pharmacy/queries';
import { adjustBatch, receiveStock, setQuarantine, StockError, takeStock, writeOffExpired } from '@/lib/pharmacy/stock-service';

const url = process.env.TEST_DATABASE_URL ? process.env.DATABASE_URL : undefined;
const suite = url ? describe : describe.skip;
const TODAY = '2026-12-10';
const filter = { q: '', type: '', category: '', stock: '', inactive: false };

suite('pharmacy stock service', () => {
  let schoolId: number;
  let otherSchool: number;
  let userId: number;
  let para: number;
  let amox: number;
  let gloves: number;

  beforeAll(async () => {
    const [s] = await db.insert(schools).values({ name: 'Pharmacy school' }).returning();
    schoolId = s!.id;
    const [o] = await db.insert(schools).values({ name: 'Other pharmacy school' }).returning();
    otherSchool = o!.id;
    const [u] = await db.insert(users).values({ schoolId, name: 'Pharm', email: 'pharm@stock.test', status: 'active' }).returning();
    userId = u!.id;
    const made = await db
      .insert(items)
      .values([
        { schoolId, type: 'drug', genericName: 'Paracetamol', strength: '500 mg', form: 'tablet', unit: 'tablet', reorderLevel: '50' },
        { schoolId, type: 'drug', genericName: 'Amoxicillin', strength: '250 mg', form: 'capsule', unit: 'capsule', reorderLevel: '20' },
        { schoolId, type: 'consumable', genericName: 'Gloves', unit: 'pair', trackExpiry: false, reorderLevel: '0' },
        { schoolId: otherSchool, type: 'drug', genericName: 'Elsewhere', unit: 'tablet' },
      ])
      .returning();
    [para, amox, gloves] = [made[0]!.id, made[1]!.id, made[2]!.id];
  });

  it('receives stock as a numbered receipt, with a batch and a ledger line per row', async () => {
    const r1 = await receiveStock(schoolId, userId, { supplierId: null, invoiceNo: 'INV-1', receivedOn: TODAY, notes: null }, [
      { itemId: para, batchNo: 'P-LATE', quantity: 100, unitCost: 2, manufacturedOn: null, expiresOn: '2027-06-01' },
      { itemId: para, batchNo: 'P-EARLY', quantity: 30, unitCost: 2.5, manufacturedOn: null, expiresOn: '2027-01-15' },
      { itemId: gloves, batchNo: 'G1', quantity: 40, unitCost: 1, manufacturedOn: null, expiresOn: null },
    ]);
    const r2 = await receiveStock(schoolId, userId, { supplierId: null, invoiceNo: null, receivedOn: TODAY, notes: null }, [{ itemId: amox, batchNo: 'A1', quantity: 10, unitCost: 5, manufacturedOn: null, expiresOn: '2027-02-01' }]);
    expect(r1.receiptNo).toMatch(/^GRN-\d{5}$/);
    expect(r2.receiptNo).not.toBe(r1.receiptNo);
    const receipt = await getReceipt(schoolId, r1.id);
    expect(receipt?.batches).toHaveLength(3);
    expect(Number(receipt?.r.totalCost)).toBe(100 * 2 + 30 * 2.5 + 40);
    const [item] = await db.select().from(items).where(eq(items.id, para));
    expect(Number(item!.unitCost)).toBe(2.5);
    expect(await getReceipt(otherSchool, r1.id)).toBeNull();
  });

  it('dispenses earliest expiry first and records each batch in the ledger', async () => {
    const allocations = await db.transaction((tx) => takeStock(tx, schoolId, { id: para, name: 'Paracetamol 500 mg tablet', unit: 'tablet' }, 40, 'dispensed', 'Test', null, userId, TODAY));
    expect(allocations.map((a) => [a.batchNo, a.quantity])).toEqual([['P-EARLY', 30], ['P-LATE', 10]]);
    const moves = await listMovements(schoolId, { type: 'dispensed', item: para, from: '', to: '', page: 1 }, 'Africa/Lagos');
    expect(moves.rows.map((m) => [m.quantity, m.balanceAfter])).toEqual([[-10, 90], [-30, 100]]);
  });

  it('refuses to dispense more than is usable and changes nothing', async () => {
    const before = await itemBatches(schoolId, para);
    await expect(db.transaction((tx) => takeStock(tx, schoolId, { id: para, name: 'Paracetamol', unit: 'tablet' }, 500, 'dispensed', null, null, userId, TODAY))).rejects.toThrow(StockError);
    expect(await itemBatches(schoolId, para)).toEqual(before);
  });

  it('two people dispensing the last stock at once cannot both get it', async () => {
    const results = await Promise.allSettled(
      Array.from({ length: 4 }, () => db.transaction((tx) => takeStock(tx, schoolId, { id: amox, name: 'Amoxicillin', unit: 'capsule' }, 4, 'dispensed', null, null, userId, TODAY))),
    );
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(2);
    const [batch] = await itemBatches(schoolId, amox);
    expect(batch!.remaining).toBe(2);
  });

  it('adjusts a batch, refusing to go below zero', async () => {
    const [late] = (await itemBatches(schoolId, para)).filter((b) => b.batchNo === 'P-LATE');
    await adjustBatch(schoolId, late!.id, 'damaged', 5, undefined, 'Dropped', userId);
    await adjustBatch(schoolId, late!.id, 'adjusted', 3, 'in', 'Count correction', userId);
    expect((await itemBatches(schoolId, para)).find((b) => b.batchNo === 'P-LATE')!.remaining).toBe(88);
    await expect(adjustBatch(schoolId, late!.id, 'damaged', 1000, undefined, 'Too many', userId)).rejects.toThrow(/below zero/);
    await expect(adjustBatch(otherSchool, late!.id, 'damaged', 1, undefined, 'Wrong school', userId)).rejects.toThrow(/no longer exists/);
  });

  it('quarantined batches are skipped and shown as such', async () => {
    const [early] = await db.select().from(stockBatches).where(eq(stockBatches.batchNo, 'A1'));
    expect(await setQuarantine(schoolId, early!.id)).toBe(true);
    await expect(db.transaction((tx) => takeStock(tx, schoolId, { id: amox, name: 'Amoxicillin', unit: 'capsule' }, 1, 'dispensed', null, null, userId, TODAY))).rejects.toThrow(/Only 0/);
    expect((await listBatches(schoolId, { q: '', band: 'quarantined', page: 1 }, TODAY)).total).toBe(1);
    expect(await setQuarantine(schoolId, early!.id)).toBe(false);
    expect(await setQuarantine(otherSchool, early!.id)).toBeNull();
  });

  it('writes off expired batches and never dispenses them', async () => {
    await db.insert(stockBatches).values({ schoolId, itemId: amox, batchNo: 'OLD', quantityReceived: '9', quantityRemaining: '9', expiresOn: '2026-11-01' });
    await expect(db.transaction((tx) => takeStock(tx, schoolId, { id: amox, name: 'Amoxicillin', unit: 'capsule' }, 5, 'dispensed', null, null, userId, TODAY))).rejects.toThrow(/9 more are expired/);
    expect((await listBatches(schoolId, { q: '', band: 'expired', page: 1 }, TODAY)).expiredCount).toBe(1);
    expect(await writeOffExpired(schoolId, userId, TODAY)).toBe(1);
    expect(await writeOffExpired(schoolId, userId, TODAY)).toBe(0);
    const [ledger] = await db.select().from(stockMovements).where(eq(stockMovements.type, 'expired'));
    expect(Number(ledger!.quantity)).toBe(-9);
  });

  it('lists the catalogue with balances, levels and counts, never another school', async () => {
    const { rows, counts, value } = await listItems(schoolId, filter, TODAY);
    const by = Object.fromEntries(rows.map((r) => [r.genericName, r]));
    expect(by.Paracetamol).toMatchObject({ onHand: 88, level: 'ok' });
    expect(by.Gloves).toMatchObject({ onHand: 40, level: 'ok', nextExpiry: null });
    expect(by.Amoxicillin!.level).toBe('low');
    expect(rows.some((r) => r.genericName === 'Elsewhere')).toBe(false);
    expect(counts.all).toBe(3);
    expect(value).toBeGreaterThan(0);
    expect((await listItems(schoolId, { ...filter, stock: 'low' }, TODAY)).rows.map((r) => r.genericName)).toEqual(['Amoxicillin']);
    expect((await listItems(schoolId, { ...filter, q: 'glov' }, TODAY)).rows).toHaveLength(1);
  });

  it('counts what needs attention for the dashboard', async () => {
    const counts = await pharmacyAlertCounts(schoolId, TODAY);
    expect(counts.lowStock).toBe(1);
    expect(counts.expiringSoon).toBeGreaterThanOrEqual(1);
    expect(counts.expired).toBe(0);
  });
});
