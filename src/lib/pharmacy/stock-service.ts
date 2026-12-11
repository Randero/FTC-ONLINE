import 'server-only';
import { and, eq, gt, lt, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { items, stockBatches, stockMovements, stockReceipts } from '@/lib/db/schema';
import { adjustDelta, formatQty, planTake, receiptTotal, round2, shortageMessage, type MovementType, type ReceiptHeader, type ReceiptLine } from '@/lib/domain/pharmacy/stock';
import { nextSequence } from '@/lib/patients/sequence';

/** A refusal the person can fix (not enough stock, batch would go below zero). Shown as the message. */
export class StockError extends Error {}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const num = (v: string | number | null | undefined) => Number(v ?? 0);

/** One line of the ledger. `balanceAfter` is what the item has on hand in all batches after this change. */
async function record(tx: Tx, schoolId: number, itemId: number, batchId: number | null, type: MovementType, quantity: number, reason: string | null, ref: { type: string; id: number } | null, userId: number | null) {
  const [balance] = await tx.select({ n: sql<string>`coalesce(sum(${stockBatches.quantityRemaining}), 0)` }).from(stockBatches).where(and(eq(stockBatches.itemId, itemId), eq(stockBatches.schoolId, schoolId)));
  await tx.insert(stockMovements).values({
    schoolId,
    itemId,
    batchId,
    type,
    quantity: String(quantity),
    balanceAfter: String(round2(num(balance?.n))),
    reason: reason ? reason.slice(0, 255) : null,
    referenceType: ref?.type ?? null,
    referenceId: ref?.id ?? null,
    userId,
  });
}

/** Goods received: a numbered receipt, one batch per line, one ledger line per batch, and the catalogue cost kept current. */
export async function receiveStock(schoolId: number, userId: number, header: ReceiptHeader, lines: readonly ReceiptLine[]): Promise<{ id: number; receiptNo: string }> {
  return db.transaction(async (tx) => {
    const receiptNo = await nextSequence(tx, schoolId, 'receipt_no', 'GRN', 5);
    const now = new Date().toISOString();
    const [receipt] = await tx
      .insert(stockReceipts)
      .values({ schoolId, receiptNo, supplierId: header.supplierId, invoiceNo: header.invoiceNo, receivedOn: header.receivedOn, totalCost: String(receiptTotal(lines)), notes: header.notes, receivedBy: userId, createdAt: now, updatedAt: now })
      .returning({ id: stockReceipts.id });
    for (const line of lines) {
      const [batch] = await tx
        .insert(stockBatches)
        .values({
          schoolId,
          itemId: line.itemId,
          stockReceiptId: receipt!.id,
          supplierId: header.supplierId,
          batchNo: line.batchNo,
          manufacturedOn: line.manufacturedOn,
          expiresOn: line.expiresOn,
          quantityReceived: String(line.quantity),
          quantityRemaining: String(line.quantity),
          unitCost: String(line.unitCost),
          createdAt: now,
          updatedAt: now,
        })
        .returning({ id: stockBatches.id });
      await record(tx, schoolId, line.itemId, batch!.id, 'received', line.quantity, `Received on ${receiptNo}${header.invoiceNo ? ` (invoice ${header.invoiceNo})` : ''}`, { type: 'stock_receipts', id: receipt!.id }, userId);
      await tx.update(items).set({ unitCost: String(line.unitCost), updatedAt: now }).where(and(eq(items.id, line.itemId), eq(items.schoolId, schoolId)));
    }
    return { id: receipt!.id, receiptNo };
  });
}

export interface Allocation { batchId: number; batchNo: string; expiresOn: string | null; quantity: number }

/**
 * Takes stock out, earliest expiry first, inside the caller's transaction. Batches are locked while it works, so two
 * people dispensing the same drug at once cannot both take the last tablets.
 */
export async function takeStock(tx: Tx, schoolId: number, item: { id: number; name: string; unit: string }, qty: number, type: MovementType, reason: string | null, ref: { type: string; id: number } | null, userId: number, today: string): Promise<Allocation[]> {
  const batches = await tx
    .select({ id: stockBatches.id, batchNo: stockBatches.batchNo, quantityRemaining: stockBatches.quantityRemaining, isQuarantined: stockBatches.isQuarantined, expiresOn: stockBatches.expiresOn })
    .from(stockBatches)
    .where(and(eq(stockBatches.itemId, item.id), eq(stockBatches.schoolId, schoolId), gt(stockBatches.quantityRemaining, '0')))
    .for('update');
  const view = batches.map((b) => ({ id: b.id, quantityRemaining: num(b.quantityRemaining), isQuarantined: b.isQuarantined, expiresOn: b.expiresOn }));
  const plan = planTake(view, qty, today);
  if (!plan.ok) throw new StockError(shortageMessage(item.name, item.unit, plan, qty));
  const out: Allocation[] = [];
  for (const a of plan.allocations) {
    await tx
      .update(stockBatches)
      .set({ quantityRemaining: sql`${stockBatches.quantityRemaining} - ${String(a.quantity)}`, updatedAt: new Date().toISOString() })
      .where(eq(stockBatches.id, a.batchId));
    await record(tx, schoolId, item.id, a.batchId, type, -a.quantity, reason, ref, userId);
    const info = batches.find((b) => b.id === a.batchId)!;
    out.push({ batchId: a.batchId, batchNo: info.batchNo, expiresOn: info.expiresOn, quantity: a.quantity });
  }
  return out;
}

/** Changes one batch by hand: damaged, expired, returned to the supplier, transferred, or a count correction. */
export async function adjustBatch(schoolId: number, batchId: number, type: 'damaged' | 'expired' | 'returned' | 'adjusted' | 'transferred', quantity: number, direction: 'in' | 'out' | undefined, reason: string, userId: number): Promise<{ delta: number; unit: string }> {
  return db.transaction(async (tx) => {
    const [batch] = await tx.select().from(stockBatches).where(and(eq(stockBatches.id, batchId), eq(stockBatches.schoolId, schoolId))).for('update').limit(1);
    if (!batch) throw new StockError('That batch no longer exists.');
    const [item] = await tx.select({ unit: items.unit }).from(items).where(eq(items.id, batch.itemId)).limit(1);
    const delta = adjustDelta(type, quantity, direction);
    if (num(batch.quantityRemaining) + delta < -0.0001) throw new StockError(`That would take the batch below zero. Only ${formatQty(num(batch.quantityRemaining))} left in batch ${batch.batchNo}.`);
    await tx.update(stockBatches).set({ quantityRemaining: sql`${stockBatches.quantityRemaining} + ${String(delta)}`, updatedAt: new Date().toISOString() }).where(eq(stockBatches.id, batchId));
    await record(tx, schoolId, batch.itemId, batchId, type, delta, reason, null, userId);
    return { delta, unit: item?.unit ?? '' };
  });
}

/** Writes off every expired batch that still shows stock. Returns how many batches. */
export async function writeOffExpired(schoolId: number, userId: number, today: string): Promise<number> {
  return db.transaction(async (tx) => {
    const expired = await tx
      .select({ id: stockBatches.id, itemId: stockBatches.itemId, remaining: stockBatches.quantityRemaining, expiresOn: stockBatches.expiresOn })
      .from(stockBatches)
      .where(and(eq(stockBatches.schoolId, schoolId), gt(stockBatches.quantityRemaining, '0'), lt(stockBatches.expiresOn, today)))
      .for('update');
    for (const b of expired) {
      await tx.update(stockBatches).set({ quantityRemaining: '0', updatedAt: new Date().toISOString() }).where(eq(stockBatches.id, b.id));
      await record(tx, schoolId, b.itemId, b.id, 'expired', -num(b.remaining), `Expired ${b.expiresOn}: written off`, null, userId);
    }
    return expired.length;
  });
}

export async function setQuarantine(schoolId: number, batchId: number): Promise<boolean | null> {
  const [row] = await db
    .update(stockBatches)
    .set({ isQuarantined: sql`not ${stockBatches.isQuarantined}`, updatedAt: new Date().toISOString() })
    .where(and(eq(stockBatches.id, batchId), eq(stockBatches.schoolId, schoolId)))
    .returning({ q: stockBatches.isQuarantined });
  return row ? row.q : null;
}

/** Sets one batch to the quantity found in a stock-take. Writes the difference to the ledger; returns it (0 when it already matched). */
export async function applyCount(tx: Tx, schoolId: number, batchId: number, counted: number, reason: string, ref: { type: string; id: number }, userId: number): Promise<number> {
  const [batch] = await tx.select().from(stockBatches).where(and(eq(stockBatches.id, batchId), eq(stockBatches.schoolId, schoolId))).for('update').limit(1);
  if (!batch) return 0;
  const delta = round2(counted - num(batch.quantityRemaining));
  if (Math.abs(delta) <= 0.0001) return 0;
  await tx.update(stockBatches).set({ quantityRemaining: String(round2(counted)), updatedAt: new Date().toISOString() }).where(eq(stockBatches.id, batchId));
  await record(tx, schoolId, batch.itemId, batchId, 'stocktake', delta, reason, ref, userId);
  return delta;
}
