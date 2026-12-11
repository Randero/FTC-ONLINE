import { describe, expect, it } from 'vitest';
import { alertFlag, allergyInputSchema, conditionInputSchema, guardianAddSchema, medicationInputSchema } from '@/lib/domain/patients/medical';

describe('allergy, condition and medicine input', () => {
  it('accepts an allergy and turns blanks into null', () => {
    const r = allergyInputSchema.parse({ type: 'drug', allergen: ' Penicillin ', severity: 'severe', reaction: '', notes: '' });
    expect(r).toEqual({ type: 'drug', allergen: 'Penicillin', severity: 'severe', reaction: null, notes: null });
  });
  it('refuses a missing allergen or an unknown severity', () => {
    const r = allergyInputSchema.safeParse({ type: 'drug', allergen: '', severity: 'huge' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.map((i) => i.path[0]).sort()).toEqual(['allergen', 'severity']);
  });
  it('reads a condition: serious tick, year and limits', () => {
    expect(conditionInputSchema.parse({ category: 'asthma', name: 'Asthma', isSerious: 'on', sinceYear: '2015' })).toMatchObject({ isSerious: true, sinceYear: 2015, notes: null });
    expect(conditionInputSchema.parse({ category: 'other', name: 'X', sinceYear: '' })).toMatchObject({ isSerious: false, sinceYear: null });
    expect(conditionInputSchema.safeParse({ category: 'other', name: 'X', sinceYear: '3000' }).success).toBe(false);
    expect(conditionInputSchema.safeParse({ category: 'other', name: 'X', sinceYear: '1850' }).success).toBe(false);
  });
  it('reads a long-term medicine with an optional start date', () => {
    expect(medicationInputSchema.parse({ drugName: 'Salbutamol', dose: '2 puffs', startedOn: '' })).toMatchObject({ drugName: 'Salbutamol', dose: '2 puffs', startedOn: null, frequency: null });
    expect(medicationInputSchema.safeParse({ drugName: 'Salbutamol', startedOn: '12/05/2020' }).success).toBe(false);
  });
  it('reads a guardian: email checked, ticks become booleans', () => {
    expect(guardianAddSchema.parse({ name: 'Mrs Obi', email: '', isPreferred: 'on' })).toMatchObject({ email: null, isPreferred: true, isEmergencyContact: false });
    expect(guardianAddSchema.safeParse({ name: 'Mrs Obi', email: 'nope' }).success).toBe(false);
    expect(guardianAddSchema.safeParse({ name: '' }).success).toBe(false);
  });
});

describe('alert banner', () => {
  it('shows for a severe allergy or an active serious condition only', () => {
    expect(alertFlag([], [])).toBe(false);
    expect(alertFlag([{ severity: 'mild' }, { severity: 'moderate' }], [])).toBe(false);
    expect(alertFlag([{ severity: 'severe' }], [])).toBe(true);
    expect(alertFlag([], [{ isSerious: true, isActive: true }])).toBe(true);
    expect(alertFlag([], [{ isSerious: true, isActive: false }, { isSerious: false, isActive: true }])).toBe(false);
  });
});
