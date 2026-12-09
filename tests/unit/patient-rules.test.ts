import { describe, expect, it } from 'vitest';
import {
  ageInYears,
  ageLabel,
  archiveInputSchema,
  bmi,
  groupLabel,
  formatSequence,
  fullName,
  guardianInputSchema,
  initials,
  likePattern,
  patientInputSchema,
  registerName,
  searchWords,
} from '@/lib/domain/patients/rules';

const today = '2026-03-01';
const valid = { type: 'student', firstName: 'Tunde', lastName: 'Adeyemi', gender: 'male', residence: 'day' };

describe('names', () => {
  const p = { firstName: 'Tunde', otherNames: 'Ade', lastName: 'Adeyemi' };
  it('builds the full, register and initials forms', () => {
    expect(fullName(p)).toBe('Tunde Ade Adeyemi');
    expect(fullName({ firstName: 'Tunde', lastName: 'Adeyemi' })).toBe('Tunde Adeyemi');
    expect(registerName(p)).toBe('ADEYEMI, Tunde Ade');
    expect(initials(p)).toBe('TA');
  });
});

describe('age', () => {
  it('counts whole years and respects the birthday', () => {
    expect(ageInYears('2010-03-01', today)).toBe(16);
    expect(ageInYears('2010-03-02', today)).toBe(15);
    expect(ageInYears('2010-02-28', today)).toBe(16);
  });
  it('has no age without a date of birth, or for a future one', () => {
    expect(ageInYears(null, today)).toBeNull();
    expect(ageInYears('2030-01-01', today)).toBeNull();
    expect(ageLabel(null, today)).toBe('–');
    expect(ageLabel('2010-03-01', today)).toBe('16 yrs');
  });
});

describe('labels and numbers', () => {
  const all = { staffLabel: 'Staff', groups: true, subgroups: true };
  it('shows group and subgroup, the staff label for staff, a dash when empty', () => {
    expect(groupLabel({ type: 'student', className: 'JSS1', armName: 'A' }, all)).toBe('JSS1 A');
    expect(groupLabel({ type: 'student', className: 'SS2' }, all)).toBe('SS2');
    expect(groupLabel({ type: 'student' }, all)).toBe('–');
    expect(groupLabel({ type: 'staff', className: 'JSS1' }, all)).toBe('Staff');
  });
  it('leaves out the parts a place has switched off', () => {
    const p = { type: 'student', className: 'Cardiology', armName: 'Ward 2' };
    expect(groupLabel(p, { ...all, subgroups: false })).toBe('Cardiology');
    expect(groupLabel(p, { ...all, groups: false })).toBe('Ward 2');
    expect(groupLabel(p, { ...all, groups: false, subgroups: false })).toBe('–');
    expect(groupLabel({ type: 'staff' }, { staffLabel: 'Employee', groups: false, subgroups: false })).toBe('Employee');
  });
  it('computes BMI to one decimal and needs both measurements', () => {
    expect(bmi(170, 65)).toBe(22.5);
    expect(bmi(null, 65)).toBeNull();
    expect(bmi(170, 0)).toBeNull();
  });
  it('pads clinic numbers', () => {
    expect(formatSequence('CLN', 42)).toBe('CLN-00042');
    expect(formatSequence('VIS', 7, 4)).toBe('VIS-0007');
  });
});

describe('search', () => {
  it('splits into words and escapes LIKE wildcards', () => {
    expect(searchWords('  tunde   ade ')).toEqual(['tunde', 'ade']);
    expect(searchWords(null)).toEqual([]);
    expect(likePattern('50%_off')).toBe('%50\\%\\_off%');
  });
});

describe('patient form', () => {
  const schema = patientInputSchema(today);
  it('accepts the minimum and turns empty fields into undefined', () => {
    const r = schema.safeParse({ ...valid, otherNames: '', dateOfBirth: '', heightCm: '', armId: '' });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.otherNames).toBeUndefined();
      expect(r.data.dateOfBirth).toBeUndefined();
      expect(r.data.heightCm).toBeUndefined();
    }
  });
  it.each([
    [{ firstName: '' }, 'First name is required.'],
    [{ lastName: '  ' }, 'Last name is required.'],
    [{ gender: 'other' }, 'Choose male or female.'],
    [{ residence: 'visitor' }, 'Choose boarding or day.'],
    [{ dateOfBirth: '2026-03-01' }, 'Date of birth must be in the past.'],
    [{ dateOfBirth: '1899-12-31' }, 'Date of birth must be after 1900.'],
    [{ dateOfBirth: '2010-13-45' }, 'Enter a valid date of birth.'],
    [{ dateOfBirth: '2010-02-30' }, 'Enter a valid date of birth.'],
    [{ heightCm: '20' }, 'Height must be between 30 and 250.'],
    [{ weightKg: '400' }, 'Weight must be between 3 and 300.'],
  ])('rejects %j', (change, message) => {
    const r = schema.safeParse({ ...valid, ...change });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.map((i) => i.message)).toContain(message);
  });
  it('rejects an unknown blood group or genotype', () => {
    expect(schema.safeParse({ ...valid, bloodGroup: 'Z+' }).success).toBe(false);
    expect(schema.safeParse({ ...valid, genotype: 'XX' }).success).toBe(false);
    expect(schema.safeParse({ ...valid, bloodGroup: 'O+', genotype: 'AS' }).success).toBe(true);
  });
  it('coerces numeric text from the form', () => {
    const r = schema.parse({ ...valid, heightCm: '165.5', weightKg: '52', schoolClassId: '3' });
    expect(r.heightCm).toBe(165.5);
    expect(r.schoolClassId).toBe(3);
  });
});

describe('guardian and archive forms', () => {
  it('validates the guardian email only when given', () => {
    expect(guardianInputSchema.safeParse({ guardianName: 'Mrs Ade', guardianEmail: '' }).success).toBe(true);
    expect(guardianInputSchema.safeParse({ guardianName: 'Mrs Ade', guardianEmail: 'nope' }).success).toBe(false);
  });
  it('allows only the three archive reasons', () => {
    expect(archiveInputSchema.safeParse({ status: 'graduated' }).success).toBe(true);
    expect(archiveInputSchema.safeParse({ status: 'active' }).success).toBe(false);
  });
});
