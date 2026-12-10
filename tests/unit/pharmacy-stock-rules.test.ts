import { describe, expect, it } from 'vitest';
import {
  adjustDelta, adjustInputSchema, daysUntil, expiryState, fefoOrder, formatQty, isUsableBatch, itemInputSchema, parseReceiptForm, planTake, receiptTotal, shortageMessage, stockLevel, supplierInputSchema,
  type BatchLike,
} from '@/lib/domain/pharmacy/stock';

const TODAY = '2026-12-10';
const b = (id: number, qty: number, expiresOn: string | null, extra: Partial<BatchLike> = {}): BatchLike => ({ id, quantityRemaining: qty, isQuarantined: false, expiresOn, ...extra });

describe('expiry', () => {
  it('counts days and classifies', () => {
    expect(daysUntil('2026-12-20', TODAY)).toBe(10);
    expect(expiryState(null, TODAY)).toBe('none');
    expect(expiryState('2026-12-09', TODAY)).toBe('expired');
    expect(expiryState('2026-12-10', TODAY)).toBe('soon30');
    expect(expiryState('2027-01-09', TODAY)).toBe('soon30');
    expect(expiryState('2027-01-20', TODAY)).toBe('soon60');
    expect(expiryState('2027-03-01', TODAY)).toBe('soon90');
    expect(expiryState('2027-06-01', TODAY)).toBe('ok');
  });
});

describe('usable batches and FEFO', () => {
  it('a batch is usable only with stock, released and not expired', () => {
    expect(isUsableBatch(b(1, 5, '2026-12-10'), TODAY)).toBe(true);
    expect(isUsableBatch(b(1, 5, '2026-12-09'), TODAY)).toBe(false);
    expect(isUsableBatch(b(1, 0, null), TODAY)).toBe(false);
    expect(isUsableBatch(b(1, 5, null, { isQuarantined: true }), TODAY)).toBe(false);
    expect(isUsableBatch(b(1, 5, null), TODAY)).toBe(true);
  });
  it('orders earliest expiry first, no-expiry last, then oldest', () => {
    const order = fefoOrder([b(4, 1, null), b(3, 1, '2027-02-01'), b(2, 1, '2027-01-01'), b(1, 1, '2027-01-01')]).map((x) => x.id);
    expect(order).toEqual([1, 2, 3, 4]);
  });
  it('takes from the earliest batch first and spills into the next', () => {
    const plan = planTake([b(1, 4, '2027-03-01'), b(2, 6, '2027-01-01')], 8, TODAY);
    expect(plan).toEqual({ ok: true, allocations: [{ batchId: 2, quantity: 6 }, { batchId: 1, quantity: 2 }] });
  });
  it('never takes from expired or quarantined batches, and says how much is blocked', () => {
    const batches = [b(1, 10, '2026-11-01'), b(2, 5, null, { isQuarantined: true }), b(3, 3, '2027-01-01')];
    const plan = planTake(batches, 4, TODAY);
    expect(plan).toEqual({ ok: false, available: 3, expiredBlocked: 10 });
    if (!plan.ok) expect(shortageMessage('Paracetamol 500 mg tablet', 'tablet', plan, 4)).toBe('Only 3 tablet of Paracetamol 500 mg tablet can be dispensed (10 more are expired and blocked).');
  });
  it('refuses a zero or negative quantity', () => {
    expect(planTake([b(1, 5, null)], 0, TODAY).ok).toBe(false);
    expect(planTake([b(1, 5, null)], -1, TODAY).ok).toBe(false);
  });
  it('allows taking exactly what is there, and copes with decimals', () => {
    expect(planTake([b(1, 2.5, null), b(2, 0.1, null)], 2.6, TODAY)).toEqual({ ok: true, allocations: [{ batchId: 1, quantity: 2.5 }, { batchId: 2, quantity: 0.1 }] });
  });
});

describe('stock level and quantities', () => {
  it('classifies out, low and ok', () => {
    expect(stockLevel(0, 10)).toBe('out');
    expect(stockLevel(10, 10)).toBe('low');
    expect(stockLevel(11, 10)).toBe('ok');
    expect(stockLevel(1, 0)).toBe('ok');
  });
  it('formats quantities without trailing zeros', () => {
    expect(formatQty(12)).toBe('12');
    expect(formatQty(12.5)).toBe('12.5');
    expect(formatQty(0.1 + 0.2)).toBe('0.3');
  });
  it('signs adjustments', () => {
    expect(adjustDelta('damaged', 3, undefined)).toBe(-3);
    expect(adjustDelta('adjusted', 3, 'in')).toBe(3);
    expect(adjustDelta('adjusted', 3, 'out')).toBe(-3);
    expect(adjustDelta('returned', 3, 'in')).toBe(-3);
  });
});

describe('catalogue and supplier input', () => {
  const item = { type: 'drug', genericName: 'Paracetamol', unit: 'tablet', reorderLevel: '50', unitCost: '', trackExpiry: 'on' };
  it('reads an item, treating blanks as null and the checkboxes as booleans', () => {
    const r = itemInputSchema.parse({ ...item, strength: ' 500 mg ', strengthMg: '500', maxDailyMgPerKg: '', unitCost: '1,5' });
    expect(r).toMatchObject({ genericName: 'Paracetamol', strength: '500 mg', strengthMg: 500, maxDailyMgPerKg: null, reorderLevel: 50, unitCost: 1.5, trackExpiry: true, isActive: false, brandName: null });
  });
  it('refuses bad numbers and missing names', () => {
    expect(itemInputSchema.safeParse({ ...item, reorderLevel: '-1' }).success).toBe(false);
    expect(itemInputSchema.safeParse({ ...item, strengthMg: 'abc' }).success).toBe(false);
    expect(itemInputSchema.safeParse({ ...item, genericName: '' }).success).toBe(false);
    expect(itemInputSchema.safeParse({ ...item, type: 'toy' }).success).toBe(false);
  });
  it('reads a supplier and checks the email', () => {
    expect(supplierInputSchema.parse({ name: 'MedCo', email: '' }).email).toBeNull();
    expect(supplierInputSchema.safeParse({ name: 'MedCo', email: 'nope' }).success).toBe(false);
  });
  it('reads an adjustment', () => {
    expect(adjustInputSchema.parse({ type: 'damaged', quantity: '2,5', reason: 'Dropped' })).toMatchObject({ quantity: 2.5 });
    expect(adjustInputSchema.safeParse({ type: 'damaged', quantity: '0', reason: 'x1' }).success).toBe(false);
    expect(adjustInputSchema.safeParse({ type: 'stolen', quantity: '1', reason: 'because' }).success).toBe(false);
  });
});

describe('goods received form', () => {
  const items = new Map([[1, { name: 'Paracetamol', trackExpiry: true }], [2, { name: 'Gloves', trackExpiry: false }]]);
  const form = (rows: Record<string, string>[], header: Record<string, string> = { receivedOn: TODAY }) => {
    const f = new FormData();
    for (const [k, v] of Object.entries(header)) f.append(k, v);
    for (const r of rows) for (const k of ['lineItem', 'lineBatch', 'lineQty', 'lineCost', 'lineMfg', 'lineExp']) f.append(k, r[k] ?? '');
    return f;
  };
  const good = { lineItem: '1', lineBatch: 'B1', lineQty: '100', lineCost: '2', lineExp: '2027-06-01' };

  it('reads valid lines, skipping empty rows', () => {
    const r = parseReceiptForm(form([good, { lineItem: '' }, { lineItem: '2', lineBatch: 'G1', lineQty: '10' }], { receivedOn: TODAY, supplierId: '3', invoiceNo: 'INV-9' }), items, TODAY);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.lines).toHaveLength(2);
      expect(r.header).toMatchObject({ supplierId: 3, invoiceNo: 'INV-9' });
      expect(receiptTotal(r.lines)).toBe(200);
    }
  });
  it('needs at least one line', () => {
    const r = parseReceiptForm(form([{ lineItem: '' }]), items, TODAY);
    expect(r).toEqual({ ok: false, errors: { lines: 'Add at least one item.' } });
  });
  it('requires an expiry for stock that expires, and refuses a past one', () => {
    const a = parseReceiptForm(form([{ ...good, lineExp: '' }]), items, TODAY);
    expect(a.ok === false && a.errors['0:exp']).toMatch(/enter the expiry date/);
    const p = parseReceiptForm(form([{ ...good, lineExp: '2026-12-09' }]), items, TODAY);
    expect(p.ok === false && p.errors['0:exp']).toMatch(/already expired/);
  });
  it('checks batch, quantity, cost and dates', () => {
    const r = parseReceiptForm(form([{ ...good, lineBatch: '', lineQty: '0', lineCost: '-1', lineMfg: '2028-01-01' }]), items, TODAY);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(['0:batch', '0:cost', '0:mfg', '0:qty']);
  });
  it('refuses a future received date and an unknown item', () => {
    const f = parseReceiptForm(form([good], { receivedOn: '2027-01-01' }), items, TODAY);
    expect(f.ok === false && f.errors.receivedOn).toMatch(/future/);
    const u = parseReceiptForm(form([{ ...good, lineItem: '99' }]), items, TODAY);
    expect(u.ok === false && u.errors['0:item']).toBeTruthy();
  });
});
