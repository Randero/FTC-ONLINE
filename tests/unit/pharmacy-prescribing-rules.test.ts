import { describe, expect, it } from 'vitest';
import { checkSafety, hasDanger, lineStatusAfter, nameMatches, parseDispenseForm, parseRxFilter, parseRxForm, prescriptionStatus, remaining, suggestedQuantity, type SafetyItem } from '@/lib/domain/pharmacy/prescribing';

const item = (over: Partial<SafetyItem> = {}): SafetyItem => ({ id: 1, genericName: 'Amoxicillin', brandName: 'Amoxil', strength: '500 mg', form: 'capsule', drugClass: 'penicillin', strengthMg: 500, maxSingleMgPerKg: null, maxDailyMgPerKg: 90, ...over });
const base = { allergies: [], medications: [], doseQty: 1, dosesPerDay: 3, weightKg: 30 as number | null };

describe('allergy matching', () => {
  it('matches by name, brand, class, alias and stem', () => {
    const a = item();
    expect(nameMatches('Amoxicillin', a)).toBe(true);
    expect(nameMatches('Amoxil', a)).toBe(true);
    expect(nameMatches('Penicillin', a)).toBe(true);
    expect(nameMatches('penicillins', a)).toBe(true);
    expect(nameMatches('Sulfa drugs', item({ genericName: 'Co-trimoxazole', brandName: 'Septrin', drugClass: 'sulfonamide' }))).toBe(true);
    expect(nameMatches('Aspirin', item({ genericName: 'Ibuprofen', brandName: 'Brufen', drugClass: 'nsaid' }))).toBe(true);
    expect(nameMatches('Peanuts', a)).toBe(false);
    expect(nameMatches('', a)).toBe(false);
  });
});

describe('safety checks', () => {
  it('stops an allergy conflict with a danger warning', () => {
    const w = checkSafety({ ...base, item: item(), allergies: [{ type: 'drug', allergen: 'Penicillin', severity: 'severe', reaction: 'Rash' }] });
    expect(w).toHaveLength(1);
    expect(w[0]).toMatchObject({ level: 'danger', type: 'allergy' });
    expect(w[0]!.message).toBe('Severe allergy on record: Penicillin (Rash). Amoxicillin 500 mg capsule may be unsafe.');
    expect(hasDanger(w)).toBe(true);
  });
  it('flags the same drug or class prescribed twice, and long-term medicines', () => {
    const w = checkSafety({ ...base, item: item(), others: [item({ id: 1 }), item({ id: 2, genericName: 'Ampicillin', drugClass: 'Penicillin' })], medications: [{ drugName: 'Amoxicillin', isActive: true }, { drugName: 'Amoxicillin', isActive: false }] });
    expect(w.map((x) => x.message)).toEqual([
      'Amoxicillin 500 mg capsule is already prescribed or being taken.',
      'Same drug class (penicillin) as Ampicillin 500 mg capsule. Check for duplicate therapy.',
      'Already on long-term medication: Amoxicillin.',
    ]);
    expect(hasDanger(w)).toBe(false);
  });
  it('checks the daily dose by weight', () => {
    // 1 capsule of 500 mg three times a day for 30 kg = 50 mg/kg/day: fine
    expect(checkSafety({ ...base, item: item() })).toEqual([]);
    // 2 capsules three times a day = 100 mg/kg/day, over the 90 limit
    const w = checkSafety({ ...base, doseQty: 2, item: item() });
    expect(w).toHaveLength(1);
    expect(w[0]).toMatchObject({ level: 'danger', type: 'dose' });
    expect(w[0]!.message).toBe('Daily dose of 100.0 mg/kg is above the safe limit of 90.0 mg/kg/day for 30.0 kg body weight.');
  });
  it('checks a single dose against its limit', () => {
    const w = checkSafety({ ...base, dosesPerDay: 1, doseQty: 2, item: item({ maxSingleMgPerKg: 15, maxDailyMgPerKg: null }) });
    expect(w[0]!.message).toMatch(/Single dose of 33\.3 mg\/kg is above the safe limit of 15\.0 mg\/kg/);
  });
  it('says so when there is no weight to check against', () => {
    const w = checkSafety({ ...base, weightKg: null, item: item() });
    expect(w).toEqual([{ level: 'warning', type: 'dose', message: 'No weight recorded: the dose could not be checked against the weight-based limit.' }]);
    expect(checkSafety({ ...base, weightKg: null, item: item({ strengthMg: null }) })).toEqual([]);
  });
});

describe('quantities and status', () => {
  it('suggests dose x times x days', () => {
    expect(suggestedQuantity(1, 3, 5)).toBe(15);
    expect(suggestedQuantity(0.5, 2, 3)).toBe(3);
  });
  it('works out what is left and each line status', () => {
    expect(remaining({ quantity: 10, quantityDispensed: 4 })).toBe(6);
    expect(remaining({ quantity: 10, quantityDispensed: 12 })).toBe(0);
    expect(lineStatusAfter({ quantity: 10 }, 10)).toBe('dispensed');
    expect(lineStatusAfter({ quantity: 10 }, 9.5)).toBe('partial');
  });
  it('works out the status of a whole prescription', () => {
    const l = (status: string, quantity: number, quantityDispensed: number) => ({ status, quantity, quantityDispensed });
    expect(prescriptionStatus([])).toBe('cancelled');
    expect(prescriptionStatus([l('cancelled', 5, 0)])).toBe('cancelled');
    expect(prescriptionStatus([l('pending', 5, 0), l('pending', 5, 0)])).toBe('pending');
    expect(prescriptionStatus([l('dispensed', 5, 5), l('pending', 5, 0)])).toBe('partial');
    expect(prescriptionStatus([l('dispensed', 5, 5), l('cancelled', 5, 0)])).toBe('dispensed');
    expect(prescriptionStatus([l('partial', 5, 2)])).toBe('partial');
  });
  it('reads the filter, defaulting to waiting', () => {
    expect(parseRxFilter('dispensed')).toBe('dispensed');
    expect(parseRxFilter('nonsense')).toBe('open');
    expect(parseRxFilter(undefined)).toBe('open');
  });
});

describe('prescription form', () => {
  const known = new Map([[1, 'Amoxicillin 500 mg capsule'], [2, 'Paracetamol']]);
  const form = (rows: Record<string, string>[], head: Record<string, string> = {}) => {
    const f = new FormData();
    for (const [k, v] of Object.entries(head)) f.append(k, v);
    for (const r of rows) for (const k of ['rxItem', 'rxDose', 'rxFreq', 'rxRoute', 'rxDays', 'rxQty', 'rxInstr']) f.append(k, r[k] ?? '');
    return f;
  };
  const good = { rxItem: '1', rxDose: '1', rxFreq: 'TDS', rxRoute: 'oral', rxDays: '5', rxQty: '15', rxInstr: 'After food' };

  it('reads valid lines and gives doses per day from the frequency', () => {
    const r = parseRxForm(form([good, { rxItem: '' }], { weightKg: '32,5', notes: ' note ' }), known);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.input.weightKg).toBe(32.5);
      expect(r.input.notes).toBe('note');
      expect(r.input.lines).toEqual([{ itemId: 1, doseQty: 1, frequency: 'TDS', dosesPerDay: 3, route: 'oral', durationDays: 5, quantity: 15, instructions: 'After food' }]);
    }
  });
  it('needs a drug and checks each field', () => {
    expect(parseRxForm(form([{ rxItem: '' }]), known)).toEqual({ ok: false, errors: { lines: 'Add at least one drug.' } });
    const r = parseRxForm(form([{ rxItem: '1', rxDose: '0', rxFreq: 'XX', rxRoute: 'ear drops', rxDays: '91', rxQty: '-1' }], { weightKg: '2' }), known);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(['0:days', '0:dose', '0:freq', '0:qty', '0:route', 'weightKg']);
  });
  it('refuses a drug that is not in the catalogue', () => {
    const r = parseRxForm(form([{ ...good, rxItem: '99' }]), known);
    expect(r.ok === false && r.errors['0:item']).toBeTruthy();
  });
});

describe('dispense form', () => {
  it('reads amounts, skipping blanks and zeros, and the confirmation', () => {
    const f = new FormData();
    f.append('dispense-1', '4');
    f.append('dispense-2', '');
    f.append('dispense-3', '0');
    f.append('dispense-4', 'abc');
    f.append('override', 'on');
    const r = parseDispenseForm(f, [1, 2, 3, 4]);
    expect([...r.amounts]).toEqual([[1, 4]]);
    expect(r.override).toBe(true);
    expect(Object.keys(r.errors)).toEqual(['dispense-4']);
  });
});
