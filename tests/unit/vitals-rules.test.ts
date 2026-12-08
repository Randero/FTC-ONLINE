import { describe, expect, it } from 'vitest';
import { ageDecimal, bloodPressure, evaluateVitals, formatRange, isCritical, measurementsForCheck, rangeFor, vitalInputSchema, type NormalRange } from '@/lib/domain/vitals/rules';

const r = (parameter: string, ageMin: number, ageMax: number, minValue: number | null, maxValue: number | null): NormalRange => ({ parameter, ageMin, ageMax, minValue, maxValue });
const ranges = [r('temperature_c', 0, 120, 36, 37.5), r('pulse', 0, 12, 70, 110), r('pulse', 12, 18, 60, 100), r('spo2', 0, 120, 95, null), r('pain_score', 0, 120, null, 3)];

describe('age', () => {
  it('is days over 365.25 to one decimal', () => {
    expect(ageDecimal('2012-03-01', '2026-03-01')).toBe(14);
    expect(ageDecimal('2012-09-01', '2026-03-01')).toBe(13.5);
    expect(ageDecimal(null, '2026-03-01')).toBeNull();
    expect(ageDecimal('2030-01-01', '2026-03-01')).toBeNull();
  });
});

describe('ranges', () => {
  it('picks the first range containing the age, boundary ages included', () => {
    expect(rangeFor(ranges, 'pulse', 12)?.maxValue).toBe(110);
    expect(rangeFor(ranges, 'pulse', 12.1)?.maxValue).toBe(100);
    expect(rangeFor(ranges, 'pulse', 150)).toBeUndefined();
    expect(rangeFor(ranges, 'weight', 10)).toBeUndefined();
  });
  it('formats both-sided, minimum-only and maximum-only ranges', () => {
    expect(formatRange({ minValue: 36, maxValue: 37.5 })).toBe('36–37.5');
    expect(formatRange({ minValue: 95, maxValue: null })).toBe('≥ 95');
    expect(formatRange({ minValue: null, maxValue: 3 })).toBe('≤ 3');
  });
});

describe('evaluateVitals', () => {
  it('flags only what is outside the range for the age', () => {
    const flags = evaluateVitals(14, { temperature_c: 38.2, pulse: 80, spo2: 90 }, ranges);
    expect(Object.keys(flags).sort()).toEqual(['spo2', 'temperature_c']);
    expect(flags.temperature_c).toMatchObject({ status: 'high' });
    expect(flags.temperature_c!.message).toBe('Temperature 38.2 °C is above the normal range (36–37.5)');
    expect(flags.spo2).toMatchObject({ status: 'low' });
  });
  it('uses the age of the child, and 14 when the age is unknown', () => {
    expect(evaluateVitals(8, { pulse: 105 }, ranges)).toEqual({});
    expect(Object.keys(evaluateVitals(15, { pulse: 105 }, ranges))).toEqual(['pulse']);
    expect(Object.keys(evaluateVitals(null, { pulse: 105 }, ranges))).toEqual(['pulse']);
  });
  it('skips readings that were not taken or have no range', () => {
    expect(evaluateVitals(14, { temperature_c: undefined, pulse: null, glucose_mgdl: 500 }, ranges)).toEqual({});
  });
  it('treats a reading exactly at the limit as normal', () => {
    expect(evaluateVitals(14, { temperature_c: 37.5, spo2: 95, pain_score: 3 }, ranges)).toEqual({});
  });
});

describe('isCritical', () => {
  it.each([
    [{ spo2: 91 }, true],
    [{ spo2: 92 }, false],
    [{ temperature_c: 39.5 }, true],
    [{ temperature_c: 39.4 }, false],
    [{ glucose_mgdl: 53 }, true],
    [{ glucose_mgdl: 301 }, true],
    [{ glucose_mgdl: 120 }, false],
    [{ pain_score: 8 }, true],
    [{ pain_score: 7 }, false],
    [{}, false],
  ])('%j -> %s', (values, expected) => {
    expect(isCritical(values)).toBe(expected);
  });
});

describe('triage form', () => {
  it('needs at least one measurement', () => {
    const res = vitalInputSchema.safeParse({ notes: 'looked unwell' });
    expect(res.success).toBe(false);
    if (!res.success) expect(res.error.issues[0]!.message).toBe('Enter at least one measurement.');
  });
  it('turns empty boxes into nothing and text into numbers', () => {
    const v = vitalInputSchema.parse({ temperatureC: '38.1', pulse: '88', spo2: '', systolic: '', notes: '' });
    expect(v).toMatchObject({ temperatureC: 38.1, pulse: 88 });
    expect(v.spo2).toBeUndefined();
    expect(measurementsForCheck(v).temperature_c).toBe(38.1);
  });
  it('asks for the diastolic when a systolic is given', () => {
    const res = vitalInputSchema.safeParse({ systolic: '120' });
    expect(res.success).toBe(false);
    if (!res.success) expect(res.error.issues.map((i) => i.message)).toContain('Enter the diastolic pressure too.');
    expect(vitalInputSchema.safeParse({ systolic: '120', diastolic: '80' }).success).toBe(true);
  });
  it.each([
    [{ temperatureC: '50' }, 'Temperature must be between 30 and 45.'],
    [{ pulse: '10' }, 'Pulse must be between 20 and 260.'],
    [{ spo2: '101' }, 'SpO₂ must be between 50 and 100.'],
    [{ painScore: '11' }, 'Pain score must be between 0 and 10.'],
    [{ pulse: '80.5' }, 'Pulse must be a whole number.'],
    [{ glucoseMgdl: 'high' }, 'Blood glucose must be a number.'],
  ])('rejects %j', (input, message) => {
    const res = vitalInputSchema.safeParse(input);
    expect(res.success).toBe(false);
    if (!res.success) expect(res.error.issues.map((i) => i.message)).toContain(message);
  });
  it('accepts zero as a pain score (a real answer)', () => {
    expect(vitalInputSchema.parse({ painScore: '0' }).painScore).toBe(0);
  });
});

describe('bloodPressure', () => {
  it('needs both numbers', () => {
    expect(bloodPressure(120, 80)).toBe('120/80');
    expect(bloodPressure(120, null)).toBeNull();
  });
});
