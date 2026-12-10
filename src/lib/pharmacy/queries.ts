import 'server-only';
import { and, asc, count, desc, eq, gt, gte, ilike, isNull, lte, or, sql, type SQL } from 'drizzle-orm';
import { db } from '@/lib/db';
import { items, stockBatches, stockMovements, stockReceipts, suppliers, users } from '@/lib/db/schema';
import { addDaysIso, EXPIRY_WARNING_DAYS, stockLevel, type StockLevel } from '@/lib/domain/pharmacy/stock';

export const PAGE = 40;
const num = (v: string | number | null | undefined) => Number(v ?? 0);
const like = (q: string) => `%${q.replace(/[\\%_]/g, '\\$&')}%`;

export interface ItemRow {
  id: number;
  type: string;
  genericName: string;
  brandName: string | null;
  form: string | null;
  strength: string | null;
  unit: string;
  category: string | null;
  drugClass: string | null;
  reorderLevel: number;
  trackExpiry: boolean;
  unitCost: number;
  shelfLocation: string | null;
  isActive: boolean;
  onHand: number;
  usable: number;
  nextExpiry: string | null;
  level: StockLevel;
}

export const displayName = (i: { genericName: string; strength?: string | null; form?: string | null }) => [i.genericName, i.strength, i.form].filter(Boolean).join(' ');
export const fullLabel = (i: { genericName: string; strength?: string | null; form?: string | null; brandName?: string | null }) => `${displayName(i)}${i.brandName ? ` (${i.brandName})` : ''}`;

export interface ItemFilter { q: string; type: string; category: string; stock: string; inactive: boolean }

/** The catalogue with what is on hand, what is usable (not expired or quarantined) and the next expiry. */
export async function listItems(schoolId: number, f: ItemFilter, today: string): Promise<{ rows: ItemRow[]; counts: { all: number; low: number; out: number; expiring: number }; value: number }> {
  const c: SQL[] = [eq(items.schoolId, schoolId), isNull(items.deletedAt)];
  if (!f.inactive) c.push(eq(items.isActive, true));
  if (f.type) c.push(eq(items.type, f.type));
  if (f.category) c.push(eq(items.category, f.category));
  if (f.q) c.push(or(ilike(items.genericName, like(f.q)), ilike(items.brandName, like(f.q)), ilike(items.category, like(f.q)), ilike(items.drugClass, like(f.q)))!);

  const raw = await db
    .select({
      item: items,
      onHand: sql<string>`coalesce(sum(${stockBatches.quantityRemaining}), 0)`,
      usable: sql<string>`coalesce(sum(${stockBatches.quantityRemaining}) filter (where ${stockBatches.quantityRemaining} > 0 and not ${stockBatches.isQuarantined} and (${stockBatches.expiresOn} is null or ${stockBatches.expiresOn} >= ${today}::date)), 0)`,
      nextExpiry: sql<string | null>`min(${stockBatches.expiresOn}) filter (where ${stockBatches.quantityRemaining} > 0 and ${stockBatches.expiresOn} is not null)`,
    })
    .from(items)
    .leftJoin(stockBatches, eq(stockBatches.itemId, items.id))
    .where(and(...c))
    .groupBy(items.id)
    .orderBy(asc(items.type), asc(items.genericName));

  const all: ItemRow[] = raw.map((r) => {
    const usable = num(r.usable);
    return {
      id: r.item.id, type: r.item.type, genericName: r.item.genericName, brandName: r.item.brandName, form: r.item.form, strength: r.item.strength, unit: r.item.unit, category: r.item.category, drugClass: r.item.drugClass,
      reorderLevel: num(r.item.reorderLevel), trackExpiry: r.item.trackExpiry, unitCost: num(r.item.unitCost), shelfLocation: r.item.shelfLocation, isActive: r.item.isActive,
      onHand: num(r.onHand), usable, nextExpiry: r.nextExpiry, level: stockLevel(usable, num(r.item.reorderLevel)),
    };
  });
  const soon = addDaysIso(today, EXPIRY_WARNING_DAYS);
  const isExpiring = (i: ItemRow) => !!i.nextExpiry && i.nextExpiry <= soon;
  const counts = { all: all.length, low: all.filter((i) => i.level === 'low').length, out: all.filter((i) => i.level === 'out').length, expiring: all.filter(isExpiring).length };
  const rows = f.stock === 'low' ? all.filter((i) => i.level === 'low') : f.stock === 'out' ? all.filter((i) => i.level === 'out') : f.stock === 'expiring' ? all.filter(isExpiring) : f.stock === 'ok' ? all.filter((i) => i.level === 'ok') : all;
  const [v] = await db.select({ v: sql<string>`coalesce(sum(${stockBatches.quantityRemaining} * ${stockBatches.unitCost}), 0)` }).from(stockBatches).where(and(eq(stockBatches.schoolId, schoolId), gt(stockBatches.quantityRemaining, '0')));
  return { rows, counts, value: num(v?.v) };
}

export async function itemCategories(schoolId: number): Promise<string[]> {
  const rows = await db.selectDistinct({ c: items.category }).from(items).where(and(eq(items.schoolId, schoolId), isNull(items.deletedAt))).orderBy(asc(items.category));
  return rows.map((r) => r.c).filter((c): c is string => !!c);
}

export async function getItem(schoolId: number, id: number) {
  const [row] = await db.select().from(items).where(and(eq(items.id, id), eq(items.schoolId, schoolId), isNull(items.deletedAt))).limit(1);
  return row ?? null;
}

export interface BatchRow {
  id: number;
  itemId: number;
  itemName: string;
  unit: string;
  batchNo: string;
  expiresOn: string | null;
  received: number;
  remaining: number;
  unitCost: number;
  quarantined: boolean;
  supplier: string | null;
}

const batchColumns = {
  id: stockBatches.id,
  itemId: stockBatches.itemId,
  genericName: items.genericName,
  strength: items.strength,
  form: items.form,
  unit: items.unit,
  batchNo: stockBatches.batchNo,
  expiresOn: stockBatches.expiresOn,
  received: stockBatches.quantityReceived,
  remaining: stockBatches.quantityRemaining,
  unitCost: stockBatches.unitCost,
  quarantined: stockBatches.isQuarantined,
  supplier: suppliers.name,
};
const toBatch = (r: { id: number; itemId: number; genericName: string; strength: string | null; form: string | null; unit: string; batchNo: string; expiresOn: string | null; received: string; remaining: string; unitCost: string; quarantined: boolean; supplier: string | null }): BatchRow => ({
  id: r.id, itemId: r.itemId, itemName: displayName(r), unit: r.unit, batchNo: r.batchNo, expiresOn: r.expiresOn, received: num(r.received), remaining: num(r.remaining), unitCost: num(r.unitCost), quarantined: r.quarantined, supplier: r.supplier,
});

export async function itemBatches(schoolId: number, itemId: number): Promise<BatchRow[]> {
  const rows = await db
    .select(batchColumns)
    .from(stockBatches)
    .innerJoin(items, eq(items.id, stockBatches.itemId))
    .leftJoin(suppliers, eq(suppliers.id, stockBatches.supplierId))
    .where(and(eq(stockBatches.schoolId, schoolId), eq(stockBatches.itemId, itemId)))
    .orderBy(sql`case when ${stockBatches.quantityRemaining} > 0 then 0 else 1 end`, asc(stockBatches.expiresOn), asc(stockBatches.id));
  return rows.map(toBatch);
}

export interface BatchFilter { q: string; band: string; page: number }

export async function listBatches(schoolId: number, f: BatchFilter, today: string): Promise<{ rows: BatchRow[]; total: number; pageCount: number; expiredCount: number }> {
  const c: SQL[] = [eq(stockBatches.schoolId, schoolId), gt(stockBatches.quantityRemaining, '0')];
  if (f.q) c.push(or(ilike(items.genericName, like(f.q)), ilike(items.brandName, like(f.q)), ilike(stockBatches.batchNo, like(f.q)))!);
  if (f.band === 'expired') c.push(sql`${stockBatches.expiresOn} < ${today}::date`);
  else if (/^d\d{1,3}$/.test(f.band)) c.push(gte(stockBatches.expiresOn, today), lte(stockBatches.expiresOn, addDaysIso(today, Number(f.band.slice(1)))));
  else if (f.band === 'quarantined') c.push(eq(stockBatches.isQuarantined, true));
  const where = and(...c);
  const [rows, total, expired] = await Promise.all([
    db
      .select(batchColumns)
      .from(stockBatches)
      .innerJoin(items, eq(items.id, stockBatches.itemId))
      .leftJoin(suppliers, eq(suppliers.id, stockBatches.supplierId))
      .where(where)
      .orderBy(sql`case when ${stockBatches.expiresOn} is null then 1 else 0 end`, asc(stockBatches.expiresOn), asc(stockBatches.id))
      .limit(PAGE)
      .offset((f.page - 1) * PAGE),
    db.select({ n: count() }).from(stockBatches).innerJoin(items, eq(items.id, stockBatches.itemId)).where(where),
    db.select({ n: count() }).from(stockBatches).where(and(eq(stockBatches.schoolId, schoolId), gt(stockBatches.quantityRemaining, '0'), sql`${stockBatches.expiresOn} < ${today}::date`)),
  ]);
  const t = total[0]?.n ?? 0;
  return { rows: rows.map(toBatch), total: t, pageCount: Math.max(1, Math.ceil(t / PAGE)), expiredCount: expired[0]?.n ?? 0 };
}

export interface MovementRow {
  id: number;
  at: string;
  type: string;
  itemId: number;
  itemName: string;
  batchNo: string | null;
  quantity: number;
  balanceAfter: number | null;
  reason: string | null;
  by: string | null;
}

export interface MovementFilter { type: string; item: number | null; from: string; to: string; page: number }

export async function listMovements(schoolId: number, f: MovementFilter, timeZone: string, limit = PAGE): Promise<{ rows: MovementRow[]; total: number; pageCount: number }> {
  const c: SQL[] = [eq(stockMovements.schoolId, schoolId)];
  if (f.type) c.push(eq(stockMovements.type, f.type));
  if (f.item) c.push(eq(stockMovements.itemId, f.item));
  if (f.from) c.push(sql`(${stockMovements.createdAt} at time zone ${timeZone})::date >= ${f.from}::date`);
  if (f.to) c.push(sql`(${stockMovements.createdAt} at time zone ${timeZone})::date <= ${f.to}::date`);
  const where = and(...c);
  const [rows, total] = await Promise.all([
    db
      .select({ id: stockMovements.id, at: stockMovements.createdAt, type: stockMovements.type, itemId: stockMovements.itemId, genericName: items.genericName, strength: items.strength, form: items.form, batchNo: stockBatches.batchNo, quantity: stockMovements.quantity, balanceAfter: stockMovements.balanceAfter, reason: stockMovements.reason, by: users.name })
      .from(stockMovements)
      .innerJoin(items, eq(items.id, stockMovements.itemId))
      .leftJoin(stockBatches, eq(stockBatches.id, stockMovements.batchId))
      .leftJoin(users, eq(users.id, stockMovements.userId))
      .where(where)
      .orderBy(desc(stockMovements.createdAt), desc(stockMovements.id))
      .limit(limit)
      .offset((f.page - 1) * limit),
    db.select({ n: count() }).from(stockMovements).where(where),
  ]);
  const t = total[0]?.n ?? 0;
  return {
    rows: rows.map((r) => ({ id: r.id, at: r.at, type: r.type, itemId: r.itemId, itemName: displayName(r), batchNo: r.batchNo, quantity: num(r.quantity), balanceAfter: r.balanceAfter === null ? null : num(r.balanceAfter), reason: r.reason, by: r.by })),
    total: t,
    pageCount: Math.max(1, Math.ceil(t / limit)),
  };
}

/** Dispensed per month for the last six months, for one item (a quantity, positive). */
export async function monthlyUsage(schoolId: number, itemId: number, timeZone: string): Promise<{ month: string; used: number }[]> {
  const rows = await db
    .select({ month: sql<string>`to_char(date_trunc('month', ${stockMovements.createdAt} at time zone ${timeZone}), 'YYYY-MM')`, used: sql<string>`-sum(${stockMovements.quantity})` })
    .from(stockMovements)
    .where(and(eq(stockMovements.schoolId, schoolId), eq(stockMovements.itemId, itemId), eq(stockMovements.type, 'dispensed'), sql`${stockMovements.createdAt} >= date_trunc('month', now()) - interval '5 months'`))
    .groupBy(sql`1`);
  return rows.map((r) => ({ month: r.month, used: num(r.used) }));
}

export async function activeItems(schoolId: number, type?: string) {
  return db
    .select({ id: items.id, type: items.type, genericName: items.genericName, brandName: items.brandName, strength: items.strength, form: items.form, unit: items.unit, unitCost: items.unitCost, trackExpiry: items.trackExpiry, drugClass: items.drugClass })
    .from(items)
    .where(and(eq(items.schoolId, schoolId), eq(items.isActive, true), isNull(items.deletedAt), type ? eq(items.type, type) : undefined))
    .orderBy(asc(items.type), asc(items.genericName));
}

// ------------------------------------------------------------------------------------------------- suppliers and receipts

export async function listSuppliers(schoolId: number, q: string) {
  const rows = await db
    .select({ s: suppliers, receipts: count(stockReceipts.id), spend: sql<string>`coalesce(sum(${stockReceipts.totalCost}), 0)` })
    .from(suppliers)
    .leftJoin(stockReceipts, eq(stockReceipts.supplierId, suppliers.id))
    .where(and(eq(suppliers.schoolId, schoolId), isNull(suppliers.deletedAt), q ? ilike(suppliers.name, like(q)) : undefined))
    .groupBy(suppliers.id)
    .orderBy(asc(suppliers.name));
  return rows.map((r) => ({ ...r.s, receipts: r.receipts, spend: num(r.spend) }));
}

export async function getSupplier(schoolId: number, id: number) {
  const [row] = await db.select().from(suppliers).where(and(eq(suppliers.id, id), eq(suppliers.schoolId, schoolId), isNull(suppliers.deletedAt))).limit(1);
  return row ?? null;
}

export async function activeSuppliers(schoolId: number) {
  return db.select({ id: suppliers.id, name: suppliers.name }).from(suppliers).where(and(eq(suppliers.schoolId, schoolId), eq(suppliers.isActive, true), isNull(suppliers.deletedAt))).orderBy(asc(suppliers.name));
}

export async function listReceipts(schoolId: number, page: number, supplierId?: number) {
  const where = and(eq(stockReceipts.schoolId, schoolId), supplierId ? eq(stockReceipts.supplierId, supplierId) : undefined);
  const [rows, total] = await Promise.all([
    db
      .select({ id: stockReceipts.id, receiptNo: stockReceipts.receiptNo, receivedOn: stockReceipts.receivedOn, invoiceNo: stockReceipts.invoiceNo, totalCost: stockReceipts.totalCost, supplier: suppliers.name, receiver: users.name, lines: sql<number>`(select count(*) from stock_batches b where b.stock_receipt_id = ${stockReceipts.id})`.mapWith(Number) })
      .from(stockReceipts)
      .leftJoin(suppliers, eq(suppliers.id, stockReceipts.supplierId))
      .leftJoin(users, eq(users.id, stockReceipts.receivedBy))
      .where(where)
      .orderBy(desc(stockReceipts.receivedOn), desc(stockReceipts.id))
      .limit(25)
      .offset((page - 1) * 25),
    db.select({ n: count() }).from(stockReceipts).where(where),
  ]);
  const t = total[0]?.n ?? 0;
  return { rows: rows.map((r) => ({ ...r, totalCost: num(r.totalCost) })), total: t, pageCount: Math.max(1, Math.ceil(t / 25)) };
}

export async function getReceipt(schoolId: number, id: number) {
  const [head] = await db
    .select({ r: stockReceipts, supplier: suppliers.name, receiver: users.name })
    .from(stockReceipts)
    .leftJoin(suppliers, eq(suppliers.id, stockReceipts.supplierId))
    .leftJoin(users, eq(users.id, stockReceipts.receivedBy))
    .where(and(eq(stockReceipts.id, id), eq(stockReceipts.schoolId, schoolId)))
    .limit(1);
  if (!head) return null;
  const batches = await db
    .select(batchColumns)
    .from(stockBatches)
    .innerJoin(items, eq(items.id, stockBatches.itemId))
    .leftJoin(suppliers, eq(suppliers.id, stockBatches.supplierId))
    .where(and(eq(stockBatches.stockReceiptId, id), eq(stockBatches.schoolId, schoolId)))
    .orderBy(asc(stockBatches.id));
  return { ...head, batches: batches.map(toBatch) };
}

/** For the dashboard: medicines at or below their reorder level, and batches expiring within the warning period. */
export async function pharmacyAlertCounts(schoolId: number, today: string): Promise<{ lowStock: number; expiringSoon: number; expired: number }> {
  const [low, soon, expired] = await Promise.all([
    db
      .select({ n: count() })
      .from(
        db
          .select({ id: items.id })
          .from(items)
          .leftJoin(stockBatches, and(eq(stockBatches.itemId, items.id), gt(stockBatches.quantityRemaining, '0'), eq(stockBatches.isQuarantined, false), sql`(${stockBatches.expiresOn} is null or ${stockBatches.expiresOn} >= ${today}::date)`))
          .where(and(eq(items.schoolId, schoolId), eq(items.isActive, true), isNull(items.deletedAt), gt(items.reorderLevel, '0')))
          .groupBy(items.id)
          .having(sql`coalesce(sum(${stockBatches.quantityRemaining}), 0) <= ${items.reorderLevel}`)
          .as('low'),
      ),
    db.select({ n: count() }).from(stockBatches).where(and(eq(stockBatches.schoolId, schoolId), gt(stockBatches.quantityRemaining, '0'), gte(stockBatches.expiresOn, today), lte(stockBatches.expiresOn, addDaysIso(today, EXPIRY_WARNING_DAYS)))),
    db.select({ n: count() }).from(stockBatches).where(and(eq(stockBatches.schoolId, schoolId), gt(stockBatches.quantityRemaining, '0'), sql`${stockBatches.expiresOn} < ${today}::date`)),
  ]);
  return { lowStock: low[0]?.n ?? 0, expiringSoon: soon[0]?.n ?? 0, expired: expired[0]?.n ?? 0 };
}
