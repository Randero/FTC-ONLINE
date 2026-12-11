import { describe, expect, it } from 'vitest';
import { parseClassIds, parseHoldBack, planPromotion, promotionInputSchema } from '@/lib/domain/promotion/rules';

const classes = [
  { id: 1, name: 'JSS 1', level: 1, nextClassId: 2, isFinal: false },
  { id: 2, name: 'JSS 2', level: 2, nextClassId: 3, isFinal: false },
  { id: 3, name: 'JSS 3', level: 3, nextClassId: null, isFinal: true },
];
const students = [
  { id: 10, classId: 1, admissionNo: 'A1' },
  { id: 11, classId: 2, admissionNo: 'A2' },
  { id: 12, classId: 3, admissionNo: 'A3' },
  { id: 13, classId: 2, admissionNo: 'A4' },
  { id: 14, classId: 1, admissionNo: null },
];

describe('planPromotion', () => {
  it('moves each student up exactly once, even when neighbouring classes are both chosen', () => {
    const plan = planPromotion(classes, students, []);
    expect(plan.moves.map((m) => [m.patientId, m.toClassId]).sort()).toEqual([[10, 2], [11, 3], [13, 3], [14, 2]]);
    expect(plan.graduations).toEqual([{ patientId: 12, reason: 'Graduated from JSS 3' }]);
    expect(plan.held).toBe(0);
  });
  it('leaves held-back students where they are and counts them', () => {
    const plan = planPromotion(classes, students, ['A2', 'A3']);
    expect(plan.held).toBe(2);
    expect(plan.moves.map((m) => m.patientId).sort()).toEqual([10, 13, 14]);
    expect(plan.graduations).toEqual([]);
  });
  it('ignores classes that were not chosen and a class with no next class graduates', () => {
    const plan = planPromotion([{ id: 1, name: 'Odd', level: 1, nextClassId: null, isFinal: false }], students, []);
    expect(plan.graduations.map((g) => g.patientId).sort()).toEqual([10, 14]);
    expect(plan.moves).toEqual([]);
  });
});

describe('promotion input', () => {
  it('splits the hold-back list on spaces, commas and semicolons', () => {
    expect(parseHoldBack(' A1, A2;A3\nA1 ')).toEqual(['A1', 'A2', 'A3']);
    expect(parseHoldBack(undefined)).toEqual([]);
  });
  it('needs the confirmation box', () => {
    expect(promotionInputSchema.safeParse({ holdBack: '' }).success).toBe(false);
    expect(promotionInputSchema.parse({ holdBack: 'A1 A2', confirm: 'on' })).toEqual({ holdBack: ['A1', 'A2'], confirm: 'on' });
  });
  it('reads ticked classes as whole positive numbers once each', () => {
    expect(parseClassIds(['2', '2', 'x', '-1', '5'])).toEqual([2, 5]);
  });
});
