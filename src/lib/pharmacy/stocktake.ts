import 'server-only';
import { and, asc, count, desc, eq, gt } from 'drizzle-orm';
import { db } from '@/lib/db';
import { items, stockBatches, stocktakeLines, stocktakes, users } from '@/lib/db/schema';
import { summariseCount } from '@/lib/domain/pharmacy/stocktake';
import { nextSequence } from '@/lib/patients/sequence';
import { applyCount, StockError } from './stock-service';

const n = (v: string | null) => Number(v ?? 0);

export async function listStocktakes(schoolId: number) {
  const rows = await db
    .select({ s: stocktakes, creator: users.name, lines: count(stocktakeLines.id) })
    .from(stocktakes)
    .leftJoin(users, eq(users.id, stocktakes.createdBy))
    .leftJoin(stocktakeLines, eq(stocktakeLines.stocktakeId, stocktakes.id))
    .where(eq(stocktakes.schoolId, schoolId))
    .groupBy(stocktakes.id, users.name)
    .orderBy(desc(stocktakes.countedOn), desc(stocktakes.id))
    .limit(50);
  return rows.map((r) => ({ ...r.s, creator: r.creator, lines: r.lines }));
}

export async function getStocktake(schoolId: number, id: number) {
  const [head] = await db.select({ s: stocktakes, creator: users.name }).from(stocktakes).leftJoin(users, eq(users.id, stocktakes.createdBy)).where(and(eq(stocktakes.id, id), eq(stocktakes.schoolId, schoolId))).limit(1);
  if (!head) return null;
  const rows = await db
    .select({ line: stocktakeLines, name: items.genericName, strength: items.strength, form: items.form, unit: items.unit, batchNo: stockBatches.batchNo, expiresOn: stockBatches.expiresOn })
    .from(stocktakeLines)
    .innerJoin(items, eq(items.id, stocktakeLines.itemId))
    .leftJoin(stockBatches, eq(stockBatches.id, stocktakeLines.batchId))
    .where(eq(stocktakeLines.stocktakeId, id))
    .orderBy(asc(items.genericName), asc(items.strength), asc(stockBatches.expiresOn), asc(stocktakeLines.id));
  const lines = rows.map((r) => ({ id: r.line.id, item: [r.name, r.strength, r.form].filter(Boolean).join(' '), unit: r.unit, batchNo: r.batchNo, expiresOn: r.expiresOn, systemQty: n(r.line.systemQty), countedQty: r.line.countedQty === null ? null : n(r.line.countedQty), unitCost: n(r.line.unitCost), note: r.line.note }));
  return { ...head.s, creator: head.creator, lines, summary: summariseCount(lines) };
}

/** Starts a count: one line per batch that has stock, with what the system says is there. Only one count can be open at a time. */
export async function startStocktake(schoolId: number, userId: number, input: { title: string; countedOn: string; notes: string | null }): Promise<{ id: number; reference: string }> {
  return db.transaction(async (tx) => {
    const [open] = await tx.select({ id: stocktakes.id }).from(stocktakes).where(and(eq(stocktakes.schoolId, schoolId), eq(stocktakes.status, 'draft'))).limit(1);
    if (open) throw new StockError('A stock-take is already in progress. Finish it before starting another.');
    const batches = await tx.select({ id: stockBatches.id, itemId: stockBatches.itemId, qty: stockBatches.quantityRemaining, cost: stockBatches.unitCost }).from(stockBatches).where(and(eq(stockBatches.schoolId, schoolId), gt(stockBatches.quantityRemaining, '0')));
    if (batches.length === 0) throw new StockError('There is no stock to count yet.');
    const now = new Date().toISOString();
    const reference = await nextSequence(tx, schoolId, 'stocktake', 'ST', 4);
    const [st] = await tx.insert(stocktakes).values({ schoolId, reference, title: input.title, countedOn: input.countedOn, notes: input.notes, status: 'draft', createdBy: userId, createdAt: now, updatedAt: now }).returning({ id: stocktakes.id });
    await tx.insert(stocktakeLines).values(batches.map((b) => ({ stocktakeId: st!.id, itemId: b.itemId, batchId: b.id, systemQty: b.qty, unitCost: b.cost })));
    return { id: st!.id, reference };
  });
}

export async function saveCounts(schoolId: number, id: number, counts: ReadonlyMap<number, { counted: number | null; note: string | null }>): Promise<void> {
  await db.transaction(async (tx) => {
    const [st] = await tx.select({ status: stocktakes.status }).from(stocktakes).where(and(eq(stocktakes.id, id), eq(stocktakes.schoolId, schoolId))).for('update').limit(1);
    if (!st) throw new StockError('That stock-take no longer exists.');
    if (st.status !== 'draft') throw new StockError('This stock-take is finalised and can no longer be changed.');
    const lines = await tx.select({ id: stocktakeLines.id, systemQty: stocktakeLines.systemQty, note: stocktakeLines.note }).from(stocktakeLines).where(eq(stocktakeLines.stocktakeId, id));
    for (const line of lines) {
      const c = counts.get(line.id);
      if (!c) continue;
      await tx.update(stocktakeLines).set({ countedQty: c.counted === null ? null : String(c.counted), variance: c.counted === null ? null : String(Math.round((c.counted - n(line.systemQty)) * 100) / 100), note: c.note ?? line.note }).where(eq(stocktakeLines.id, line.id));
    }
  });
}

/** Posts the difference for every counted line into the ledger and closes the count. Lines not counted are left alone. */
export async function finaliseStocktake(schoolId: number, id: number, userId: number): Promise<{ reference: string; adjusted: number }> {
  return db.transaction(async (tx) => {
    const [st] = await tx.select().from(stocktakes).where(and(eq(stocktakes.id, id), eq(stocktakes.schoolId, schoolId))).for('update').limit(1);
    if (!st) throw new StockError('That stock-take no longer exists.');
    if (st.status !== 'draft') throw new StockError('This stock-take is already finalised.');
    const lines = await tx.select().from(stocktakeLines).where(eq(stocktakeLines.stocktakeId, id));
    let adjusted = 0;
    for (const line of lines) {
      if (line.countedQty === null || line.batchId === null) continue;
      const delta = await applyCount(tx, schoolId, line.batchId, n(line.countedQty), `Stock-take ${st.reference}${line.note ? `: ${line.note}` : ''}`, { type: 'stocktake', id }, userId);
      if (delta !== 0) adjusted += 1;
    }
    const now = new Date().toISOString();
    await tx.update(stocktakes).set({ status: 'finalised', finalisedBy: userId, finalisedAt: now, updatedAt: now }).where(eq(stocktakes.id, id));
    return { reference: st.reference, adjusted };
  });
}
