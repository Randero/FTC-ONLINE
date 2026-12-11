import { describe, expect, it } from 'vitest';
import { buildImportRow, checkSheet, normaliseHeader, parseCsv, parseImportDate, templateCsv, type ImportLookups } from '@/lib/domain/patients/import';

const lookups: ImportLookups = {
  class: new Map([['jss1', 1]]),
  arm: new Map([['a', 2]]),
  house: new Map([['blue house', 3]]),
  hostel: new Map(),
  existing: new Map([['2026/0009', 99]]),
};
const TODAY = '2026-12-10';
const good = { admission_no: '2026/0001', first_name: 'Ada', last_name: 'Okafor', gender: 'Female', date_of_birth: '14/03/2012', class: 'JSS1', arm: 'A', house: 'Blue House', residence: 'Boarder', blood_group: 'o+', genotype: 'aa', guardian_name: 'Mrs Okafor', guardian_email: 'm@example.com' };

describe('parseCsv', () => {
  it('reads quoted cells, doubled quotes and newlines inside quotes', () => {
    expect(parseCsv('a,b\r\n"x, y","say ""hi"""\n"two\nlines",z\n')).toEqual([['a', 'b'], ['x, y', 'say "hi"'], ['two\nlines', 'z']]);
  });
  it('copes with a byte-order mark, semicolons and no final newline', () => {
    expect(parseCsv('\uFEFFa;b\n1;2')).toEqual([['a', 'b'], ['1', '2']]);
  });
});

describe('parseImportDate', () => {
  it('accepts the usual written forms and returns ISO', () => {
    expect([parseImportDate('2012-03-14', TODAY), parseImportDate('14/03/2012', TODAY), parseImportDate('14-3-2012', TODAY), parseImportDate('14.03.2012', TODAY), parseImportDate('03/14/2012', TODAY)]).toEqual(['2012-03-14', '2012-03-14', '2012-03-14', '2012-03-14', '2012-03-14']);
  });
  it('reads an ambiguous date day first', () => {
    expect(parseImportDate('04/05/2012', TODAY)).toBe('2012-05-04');
  });
  it('refuses impossible, ancient and future dates', () => {
    expect([parseImportDate('31/02/2012', TODAY), parseImportDate('1949-01-01', TODAY), parseImportDate('2027-01-01', TODAY), parseImportDate('soon', TODAY)]).toEqual([null, null, null, null]);
  });
});

describe('buildImportRow', () => {
  it('turns a good row into attributes and a guardian', () => {
    const r = buildImportRow(2, good, lookups, new Set(), TODAY);
    expect(r.errors).toEqual([]);
    expect(r.attrs).toMatchObject({ admissionNo: '2026/0001', gender: 'female', dateOfBirth: '2012-03-14', schoolClassId: 1, armId: 2, houseId: 3, residence: 'boarding', bloodGroup: 'O+', genotype: 'AA' });
    expect(r.guardian).toEqual({ name: 'Mrs Okafor', relationship: null, phone: null, email: 'm@example.com' });
  });
  it('lists every problem in a bad row', () => {
    const r = buildImportRow(3, { first_name: '', last_name: 'X', gender: 'q', date_of_birth: 'x', class: 'JSS9', blood_group: 'Z+', genotype: 'QQ', guardian_name: 'G', guardian_email: 'bad' }, lookups, new Set(), TODAY);
    expect(r.errors).toEqual(['first name missing', 'gender must be male or female', 'date of birth not understood', 'blood group "Z+" not recognised', 'genotype "QQ" not recognised', 'class "JSS9" does not exist', 'guardian email not valid']);
    expect(r.attrs).toBeNull();
  });
  it('flags an admission number already on the register or earlier in the file', () => {
    const seen = new Set<string>();
    expect(buildImportRow(2, { ...good, admission_no: '2026/0009' }, lookups, seen, TODAY).duplicate).toBe(true);
    expect(buildImportRow(3, good, lookups, seen, TODAY).duplicate).toBe(false);
    expect(buildImportRow(4, good, lookups, seen, TODAY).duplicate).toBe(true);
  });
  it('treats an unknown residence as day', () => {
    expect(buildImportRow(2, { ...good, residence: '' }, lookups, new Set(), TODAY).attrs?.residence).toBe('day');
  });
});

describe('checkSheet', () => {
  it('uses the sheet’s line numbers, skips blank lines and counts the results', () => {
    const sheet = [['Admission No', 'First Name', 'Last Name', 'Gender'], ['1', 'A', 'B', 'm'], ['', '', '', ''], ['2', '', 'D', 'f']];
    const r = checkSheet(sheet, lookups, TODAY);
    expect(r.rows.map((x) => x.line)).toEqual([2, 4]);
    expect([r.ok, r.bad, r.missingColumns]).toEqual([1, 1, []]);
  });
  it('reports required columns that are missing', () => {
    expect(checkSheet([['first_name']], lookups, TODAY).missingColumns).toEqual(['last_name', 'gender']);
  });
  it('turns headers into snake case and offers a template that reads back', () => {
    expect(normaliseHeader(' Date of Birth ')).toBe('date_of_birth');
    const back = checkSheet(parseCsv(templateCsv()), { ...lookups, existing: new Map() }, TODAY);
    expect(back.missingColumns).toEqual([]);
    expect(back.rows).toHaveLength(1);
    expect(back.rows[0]!.errors).toEqual(['hostel "Girls Hostel A" does not exist']);
  });
});
