import { describe, expect, it } from 'vitest';
import { addDays, checkIsOverdue, dialNumber, emergencyInputSchema, expiring, isExpired, isExpiringSoon, kitInputSchema, kitStatusFor, parseEmergencyFilters, parseKitCheck, parseType, shortages, stringList, typeForProtocol } from '@/lib/domain/emergency/rules';

const good = { occurredAt: '2026-12-01T09:30', eventType: 'seizure', event: ' Seizure in class ' };

describe('emergency input', () => {
  it('needs a time, a type and a short description, and the person is optional', () => {
    expect(emergencyInputSchema.parse(good)).toMatchObject({ patientId: null, visitId: null, eventType: 'seizure', event: 'Seizure in class', location: null, outcome: null });
    expect(emergencyInputSchema.safeParse({ ...good, event: ' ' }).success).toBe(false);
    expect(emergencyInputSchema.safeParse({ ...good, eventType: 'earthquake' }).success).toBe(false);
    expect(emergencyInputSchema.safeParse({ ...good, occurredAt: 'yesterday' }).success).toBe(false);
    expect(emergencyInputSchema.parse({ ...good, patientId: '7', visitId: '' })).toMatchObject({ patientId: 7, visitId: null });
  });
  it('keeps long texts within their limits', () => {
    expect(emergencyInputSchema.safeParse({ ...good, actionsTaken: 'x'.repeat(3001) }).success).toBe(false);
    expect(emergencyInputSchema.safeParse({ ...good, staffPresent: 'x'.repeat(1001) }).success).toBe(false);
  });
  it('picks the type a protocol page offers, falling back to other', () => {
    expect([typeForProtocol('asthma'), typeForProtocol('burns'), typeForProtocol('sickle-cell-crisis'), typeForProtocol('seizure'), typeForProtocol('drowning')]).toEqual(['asthma_attack', 'burn', 'sickle_cell_crisis', 'seizure', 'other']);
    expect([parseType('fracture'), parseType('x'), parseType(undefined)]).toEqual(['fracture', 'other', 'other']);
  });
  it('reads list filters', () => {
    expect(parseEmergencyFilters({ type: 'burn', page: '3' })).toEqual({ type: 'burn', page: 3 });
    expect(parseEmergencyFilters({ type: 'x', page: '-1' })).toEqual({ type: '', page: 1 });
  });
});

describe('first-aid kits', () => {
  const today = '2026-12-10';
  const items = [
    { expectedQty: 6, currentQty: 6, expiresOn: null },
    { expectedQty: 3, currentQty: 1, expiresOn: '2027-06-01' },
    { expectedQty: 1, currentQty: 1, expiresOn: '2027-02-01' },
    { expectedQty: 1, currentQty: 1, expiresOn: '2026-11-30' },
  ];
  it('adds days to a date across month and year ends', () => {
    expect(addDays('2026-12-10', 60)).toBe('2027-02-08');
    expect(addDays('2026-03-01', -30)).toBe('2026-01-30');
  });
  it('counts short items and items expiring within 60 days', () => {
    expect(shortages(items)).toBe(1);
    expect(expiring(items, today)).toBe(2);
    expect([isExpiringSoon(items[2]!, today), isExpiringSoon(items[1]!, today), isExpired(items[3]!, today), isExpired(items[2]!, today)]).toEqual([true, false, true, false]);
  });
  it('is complete only when nothing is short and nothing expires soon', () => {
    expect(kitStatusFor(items, today)).toBe('needs_restock');
    expect(kitStatusFor([{ expectedQty: 2, currentQty: 5, expiresOn: '2028-01-01' }], today)).toBe('ok');
    expect(kitStatusFor([], today)).toBe('ok');
  });
  it('wants a check at least every 30 days', () => {
    expect([checkIsOverdue(null, today), checkIsOverdue('2026-11-01', today), checkIsOverdue('2026-11-20', today)]).toEqual([true, true, false]);
  });
  it('needs a name and a place, and an optional new item with a sensible count', () => {
    expect(kitInputSchema.parse({ name: ' Lab kit ', location: 'Lab 2' })).toMatchObject({ name: 'Lab kit', custodian: null, newItem: null });
    expect(kitInputSchema.safeParse({ name: '', location: 'x' }).success).toBe(false);
    expect(kitInputSchema.safeParse({ name: 'x', location: '' }).success).toBe(false);
    expect(kitInputSchema.parse({ name: 'x', location: 'y', newItem: 'Burn gel', newExpected: '2' })).toMatchObject({ newItem: 'Burn gel', newExpected: 2 });
    expect(kitInputSchema.safeParse({ name: 'x', location: 'y', newItem: 'Gel', newExpected: '501' }).success).toBe(false);
  });
  it('reads a check, treating a blank quantity as unchanged and checking each entry', () => {
    const ok = parseKitCheck({ qty_1: '4', qty_2: '', expires_1: '2027-01-05', expires_2: '', notes: ' Refilled ' }, [1, 2]);
    expect(ok.errors).toEqual({});
    expect(ok.rows).toEqual([{ id: 1, qty: 4, expiresOn: '2027-01-05' }, { id: 2, qty: null, expiresOn: null }]);
    expect(ok.notes).toBe('Refilled');
    const bad = parseKitCheck({ qty_1: '-2', expires_2: '05/01/2027', qty_2: '1.5' }, [1, 2]);
    expect(Object.keys(bad.errors).sort()).toEqual(['expires_2', 'qty_1', 'qty_2']);
    expect(parseKitCheck({ qty_1: '5000' }, [1]).errors.qty_1).toBeTruthy();
  });
});

describe('small helpers', () => {
  it('dials Nigerian numbers with the country code', () => {
    expect([dialNumber('0803 123 4567'), dialNumber('+44 20 7946 0000'), dialNumber(''), dialNumber(null)]).toEqual(['+2348031234567', '+442079460000', null, null]);
  });
  it('tolerates a bad stored list', () => {
    expect(stringList(['a', 2, 'b'])).toEqual(['a', 'b']);
    expect([stringList(null), stringList('x'), stringList({})]).toEqual([[], [], []]);
  });
});
