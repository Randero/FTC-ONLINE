import { describe, expect, it } from 'vitest';
import { parseCounts, stocktakeInputSchema, summariseCount, templateInputSchema } from '@/lib/domain/pharmacy/stocktake';

describe('summariseCount', () => {
  it('values what is missing and what is extra, and ignores lines not counted', () => {
    const s = summariseCount([
      { systemQty: 10, countedQty: 8, unitCost: 5 },
      { systemQty: 4, countedQty: 6, unitCost: 2.5 },
      { systemQty: 7, countedQty: 7, unitCost: 100 },
      { systemQty: 9, countedQty: null, unitCost: 100 },
    ]);
    expect(s).toEqual({ counted: 3, total: 4, variances: 2, shortage: 10, surplus: 5 });
  });
});

describe('parseCounts', () => {
  const form = (o: Record<string, string>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries(o)) f.set(k, v);
    return f;
  };
  it('reads numbers, blanks and notes by line', () => {
    const { counts, errors } = parseCounts(form({ 'count-1': '12,5', 'count-2': '', 'note-2': ' shelf B ' }), [1, 2, 3]);
    expect(errors).toEqual({});
    expect(counts.get(1)).toEqual({ counted: 12.5, note: null });
    expect(counts.get(2)).toEqual({ counted: null, note: 'shelf B' });
    expect(counts.get(3)).toEqual({ counted: null, note: null });
  });
  it('rejects negatives and words', () => {
    const { errors } = parseCounts(form({ 'count-1': '-1', 'count-2': 'many' }), [1, 2]);
    expect(Object.keys(errors).sort()).toEqual(['count-1', 'count-2']);
  });
});

describe('stock-take and template input', () => {
  it('needs a title and a date', () => {
    expect(stocktakeInputSchema.safeParse({ title: ' ', countedOn: '2026-12-10' }).success).toBe(false);
    expect(stocktakeInputSchema.safeParse({ title: 'Count', countedOn: '10/12/2026' }).success).toBe(false);
    expect(stocktakeInputSchema.parse({ title: 'Count', countedOn: '2026-12-10' }).notes).toBeNull();
  });
  const good = { name: 'ACT', itemId: '3', doseQty: '1', frequency: 'BD', route: 'oral', durationDays: '3' };
  it('reads a template, with optional weight band', () => {
    expect(templateInputSchema.parse({ ...good, weightMinKg: '5', weightMaxKg: '14', isActive: 'on' })).toMatchObject({ itemId: 3, doseQty: 1, weightMinKg: 5, weightMaxKg: 14, isActive: true });
    expect(templateInputSchema.parse(good)).toMatchObject({ weightMinKg: null, weightMaxKg: null, isActive: false });
  });
  it('refuses a band the wrong way round, a bad frequency and silly durations', () => {
    expect(templateInputSchema.safeParse({ ...good, weightMinKg: '14', weightMaxKg: '5' }).success).toBe(false);
    expect(templateInputSchema.safeParse({ ...good, frequency: 'HOURLY' }).success).toBe(false);
    expect(templateInputSchema.safeParse({ ...good, durationDays: '90' }).success).toBe(false);
    expect(templateInputSchema.safeParse({ ...good, doseQty: '0' }).success).toBe(false);
    const missing = templateInputSchema.safeParse({ ...good, itemId: '' });
    expect(missing.success ? '' : missing.error.issues[0]!.message).toBe('Choose the drug.');
  });
});
