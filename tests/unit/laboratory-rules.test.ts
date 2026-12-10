import { describe, expect, it } from 'vitest';
import { interpretResult, isAbnormalFlag, optionList, parseLabRequestForm, parseNumber, parseResultsForm, referenceLabel, resultProblem, statusAfterResults, type TestDef } from '@/lib/domain/laboratory/rules';

const base: TestDef = { name: 'T', resultType: 'text', unit: null, options: null, refLow: null, refHigh: null, refText: null };
const hb: TestDef = { ...base, name: 'Haemoglobin', resultType: 'numeric', unit: 'g/dL', refLow: '11.50', refHigh: '15.50' };
const malaria: TestDef = { ...base, name: 'Malaria RDT', resultType: 'choice', options: 'Positive,Negative', refText: 'Negative' };

describe('numbers', () => {
  it('accepts a decimal comma and rejects text', () => {
    expect(parseNumber('5,4')).toBe(5.4);
    expect(parseNumber(' 12 ')).toBe(12);
    expect(parseNumber('-3.5')).toBe(-3.5);
    expect(parseNumber('abc')).toBeNull();
    expect(parseNumber('1.2.3')).toBeNull();
    expect(parseNumber('')).toBeNull();
  });
});

describe('interpreting a result', () => {
  it('flags numbers against the normal range, with the ends counted as normal', () => {
    expect(interpretResult(hb, '9.0')).toEqual({ numeric: 9, flag: 'low' });
    expect(interpretResult(hb, '11.5').flag).toBe('normal');
    expect(interpretResult(hb, '15.5').flag).toBe('normal');
    expect(interpretResult(hb, '16').flag).toBe('high');
  });
  it('handles a range with only one end', () => {
    expect(interpretResult({ ...hb, refLow: null, refHigh: '100' }, '120').flag).toBe('high');
    expect(interpretResult({ ...hb, refLow: '10', refHigh: null }, '5').flag).toBe('low');
    expect(interpretResult({ ...hb, refLow: null, refHigh: null }, '5').flag).toBe('normal');
  });
  it('flags a choice by whether it is the normal answer, ignoring case', () => {
    expect(interpretResult(malaria, 'negative').flag).toBe('normal');
    expect(interpretResult(malaria, 'Positive').flag).toBe('abnormal');
    expect(interpretResult({ ...malaria, refText: null }, 'Positive').flag).toBeNull();
  });
  it('flags free text only when marked by hand', () => {
    expect(interpretResult(base, 'Ova seen').flag).toBeNull();
    expect(interpretResult(base, 'Ova seen', true).flag).toBe('abnormal');
  });
  it('gives nothing for an empty answer', () => {
    expect(interpretResult(hb, '  ')).toEqual({ numeric: null, flag: null });
  });
  it('recognises abnormal flags', () => {
    expect(['low', 'high', 'abnormal'].every(isAbnormalFlag)).toBe(true);
    expect(isAbnormalFlag('normal')).toBe(false);
    expect(isAbnormalFlag(null)).toBe(false);
  });
});

describe('checking a typed result', () => {
  it('rejects a non-number for a numeric test', () => expect(resultProblem(hb, 'high')).toBe('Haemoglobin: enter a number.'));
  it('rejects an answer that is not in the list', () => expect(resultProblem(malaria, 'Maybe')).toBe('Malaria RDT: choose one of the listed answers.'));
  it('accepts good answers and empty ones', () => {
    expect(resultProblem(hb, '12,5')).toBeNull();
    expect(resultProblem(malaria, 'Positive')).toBeNull();
    expect(resultProblem(base, 'anything')).toBeNull();
    expect(resultProblem(hb, '')).toBeNull();
  });
  it('rejects very long text', () => expect(resultProblem(base, 'x'.repeat(501))).toContain('500'));
});

describe('reference labels and options', () => {
  it('writes the range with its unit', () => {
    expect(referenceLabel(hb)).toBe('11.5 - 15.5 g/dL');
    expect(referenceLabel({ ...hb, refLow: '70', refHigh: '140', unit: 'mg/dL' })).toBe('70 - 140 mg/dL');
    expect(referenceLabel({ ...hb, refLow: '4.5', refHigh: null })).toBe('≥ 4.5 g/dL');
    expect(referenceLabel({ ...hb, refLow: null, refHigh: '20', unit: 'mm/hr' })).toBe('≤ 20 mm/hr');
  });
  it('shows the normal answer for a choice test', () => expect(referenceLabel(malaria)).toBe('Negative'));
  it('splits and trims options', () => expect(optionList(' A , B,,C ')).toEqual(['A', 'B', 'C']));
});

describe('request status', () => {
  it('completes when every test has a result', () => {
    expect(statusAfterResults('collected', 3, 3, true)).toBe('completed');
    expect(statusAfterResults('requested', 1, 3, false)).toBe('requested');
    expect(statusAfterResults('requested', 1, 3, true)).toBe('collected');
  });
  it('steps back when a result is lost, and never un-cancels', () => {
    expect(statusAfterResults('completed', 2, 3, true)).toBe('collected');
    expect(statusAfterResults('cancelled', 3, 3, true)).toBe('cancelled');
  });
  it('does not complete an empty request', () => expect(statusAfterResults('requested', 0, 0, false)).toBe('requested'));
});

describe('forms', () => {
  it('needs a test and a patient', () => {
    const f = new FormData();
    f.append('priority', 'routine');
    expect(parseLabRequestForm(f).success).toBe(false);
  });
  it('accepts a good request and drops duplicate tests', () => {
    const f = new FormData();
    f.append('patientId', '4');
    f.append('visitId', '9');
    f.append('tests', '1');
    f.append('tests', '1');
    f.append('tests', '2');
    f.append('priority', 'urgent');
    const r = parseLabRequestForm(f);
    expect(r.success && r.data).toMatchObject({ patientId: 4, visitId: 9, tests: [1, 2], priority: 'urgent' });
  });
  it('reads the results form', () => {
    const f = new FormData();
    f.append('value-5', ' 12 ');
    f.append('comment-5', 'ok');
    f.append('abnormal-6', 'on');
    expect(parseResultsForm(f, [5, 6])).toEqual([
      { itemId: 5, value: '12', comment: 'ok', abnormal: false },
      { itemId: 6, value: '', comment: '', abnormal: true },
    ]);
  });
});
