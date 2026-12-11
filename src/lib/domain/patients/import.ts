import { BLOOD_GROUPS, GENOTYPES } from './rules';

/** Bulk import of students from a spreadsheet: reading rows, checking each one, and describing what would happen. */

export const IMPORT_COLUMNS = [
  'admission_no', 'first_name', 'last_name', 'other_names', 'gender', 'date_of_birth', 'class', 'arm', 'house', 'hostel',
  'residence', 'blood_group', 'genotype', 'guardian_name', 'guardian_relationship', 'guardian_phone', 'guardian_email',
] as const;

export const IMPORT_EXAMPLE = ['2026/0001', 'Ada', 'Okafor', '', 'female', '2012-03-14', 'JSS1', 'A', 'Blue House', 'Girls Hostel A', 'boarding', 'O+', 'AA', 'Mrs Okafor', 'Mother', '08031234567', 'mother@example.com'];

export const MAX_IMPORT_ROWS = 3000;
export const MAX_IMPORT_BYTES = 3 * 1024 * 1024;

/** A small RFC 4180 reader: quoted cells, doubled quotes, commas or semicolons, and a leading byte-order mark. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, '');
  const firstLine = src.split(/\r?\n/, 1)[0] ?? '';
  const delimiter = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i]!;
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === delimiter) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

/** "Date of Birth " -> "date_of_birth" */
export const normaliseHeader = (h: string): string => h.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');

const isRealDate = (y: number, m: number, d: number): boolean => {
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
};

/** Accepts 2012-03-14, 14/03/2012, 14-03-2012, 14.03.2012 and 03/14/2012 (when the day cannot be a month); must be after 1950 and in the past. */
export function parseImportDate(value: string, today: string): string | null {
  const v = value.trim();
  let y: number, m: number, d: number;
  let match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(v);
  if (match) [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  else if ((match = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(v))) {
    const a = Number(match[1]);
    const b = Number(match[2]);
    y = Number(match[3]);
    // day first is the rule here; month first is accepted only when the first number cannot be a month
    if (b > 12 && a <= 12) [m, d] = [a, b];
    else [d, m] = [a, b];
  } else return null;
  if (!isRealDate(y, m, d) || y <= 1950) return null;
  const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return iso < today ? iso : null;
}

export interface ImportLookups {
  class: ReadonlyMap<string, number>;
  arm: ReadonlyMap<string, number>;
  house: ReadonlyMap<string, number>;
  hostel: ReadonlyMap<string, number>;
  /** admission numbers already on the register, with the patient they belong to */
  existing: ReadonlyMap<string, number>;
}

export interface ImportRow {
  line: number;
  name: string;
  className: string | null;
  errors: string[];
  duplicate: boolean;
  attrs: {
    admissionNo: string | null;
    firstName: string;
    lastName: string;
    otherNames: string | null;
    gender: 'male' | 'female';
    dateOfBirth: string | null;
    schoolClassId: number | null;
    armId: number | null;
    houseId: number | null;
    hostelId: number | null;
    residence: 'boarding' | 'day';
    bloodGroup: string | null;
    genotype: string | null;
  } | null;
  guardian: { name: string; relationship: string | null; phone: string | null; email: string | null } | null;
}

/** Checks one spreadsheet row. A row with any error is never written. `seen` carries the admission numbers met so far in the file. */
export function buildImportRow(line: number, v: Record<string, string>, lookups: ImportLookups, seen: Set<string>, today: string): ImportRow {
  const errors: string[] = [];
  const get = (k: string): string | null => {
    const x = (v[k] ?? '').trim();
    return x === '' ? null : x;
  };
  const first = get('first_name');
  const last = get('last_name');
  if (!first) errors.push('first name missing');
  if (!last) errors.push('last name missing');
  const g = get('gender')?.charAt(0).toLowerCase();
  const gender = g === 'm' ? 'male' : g === 'f' ? 'female' : null;
  if (!gender) errors.push('gender must be male or female');
  let dateOfBirth: string | null = null;
  if (get('date_of_birth')) {
    dateOfBirth = parseImportDate(get('date_of_birth')!, today);
    if (!dateOfBirth) errors.push('date of birth not understood');
  }
  const lookup = (key: 'class' | 'arm' | 'house' | 'hostel'): number | null => {
    const value = get(key);
    if (!value) return null;
    const id = lookups[key].get(value.toLowerCase());
    if (!id) errors.push(`${key} "${value}" does not exist`);
    return id ?? null;
  };
  const adm = get('admission_no');
  const duplicate = !!adm && (lookups.existing.has(adm) || seen.has(adm));
  if (adm) seen.add(adm);
  const res = (get('residence') ?? '').toLowerCase();
  const residence = ['boarding', 'boarder', 'b'].includes(res) ? 'boarding' : 'day';
  let bloodGroup = get('blood_group')?.toUpperCase() ?? null;
  if (bloodGroup && !(BLOOD_GROUPS as readonly string[]).includes(bloodGroup)) {
    errors.push(`blood group "${bloodGroup}" not recognised`);
    bloodGroup = null;
  }
  let genotype = get('genotype')?.toUpperCase() ?? null;
  if (genotype && !(GENOTYPES as readonly string[]).includes(genotype)) {
    errors.push(`genotype "${genotype}" not recognised`);
    genotype = null;
  }
  const schoolClassId = lookup('class');
  const armId = lookup('arm');
  const houseId = lookup('house');
  const hostelId = lookup('hostel');
  const email = get('guardian_email');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push('guardian email not valid');
  return {
    line,
    name: `${first ?? ''} ${last ?? ''}`.trim(),
    className: get('class'),
    errors,
    duplicate,
    attrs: first && last && gender ? { admissionNo: adm, firstName: first, lastName: last, otherNames: get('other_names'), gender, dateOfBirth, schoolClassId, armId, houseId, hostelId, residence, bloodGroup, genotype } : null,
    guardian: get('guardian_name') ? { name: get('guardian_name')!, relationship: get('guardian_relationship'), phone: get('guardian_phone'), email } : null,
  };
}

/** Turns a sheet (header row first) into checked rows. Blank lines are skipped; line numbers are the sheet's own. */
export function checkSheet(sheet: readonly (readonly string[])[], lookups: ImportLookups, today: string): { headers: string[]; rows: ImportRow[]; ok: number; bad: number; duplicates: number; missingColumns: string[] } {
  const headers = (sheet[0] ?? []).map(normaliseHeader);
  const missingColumns = ['first_name', 'last_name', 'gender'].filter((c) => !headers.includes(c));
  const seen = new Set<string>();
  const rows: ImportRow[] = [];
  for (let i = 1; i < sheet.length; i += 1) {
    const cells = sheet[i]!.map((c) => c.trim());
    if (cells.every((c) => c === '')) continue;
    const values: Record<string, string> = {};
    headers.forEach((h, idx) => {
      if (h) values[h] = cells[idx] ?? '';
    });
    rows.push(buildImportRow(i + 1, values, lookups, seen, today));
  }
  return { headers, rows, ok: rows.filter((r) => r.errors.length === 0).length, bad: rows.filter((r) => r.errors.length > 0).length, duplicates: rows.filter((r) => r.duplicate).length, missingColumns };
}

const csvCell = (s: string) => (/[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
export const templateCsv = (): string => `${[IMPORT_COLUMNS as readonly string[], IMPORT_EXAMPLE].map((r) => r.map(csvCell).join(',')).join('\r\n')}\r\n`;
