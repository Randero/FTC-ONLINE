import { z } from 'zod';

/** Annual promotion: each chosen class moves up to its next class; a final class graduates into the archive. */

export interface PromotionClass { id: number; name: string; level: number; nextClassId: number | null; isFinal: boolean }
export interface PromotionStudent { id: number; classId: number; admissionNo: string | null }
export interface PromotionPlan {
  moves: { patientId: number; toClassId: number }[];
  graduations: { patientId: number; reason: string }[];
  held: number;
}

/** Admission numbers to leave where they are: split on spaces, commas and semicolons. */
export function parseHoldBack(text: string | null | undefined): string[] {
  return [...new Set((text ?? '').split(/[\s,;]+/).map((s) => s.trim()).filter(Boolean))];
}

export const promotionInputSchema = z.object({
  holdBack: z
    .string()
    .max(2000, 'The hold-back list is too long.')
    .optional()
    .transform((v) => parseHoldBack(v)),
  confirm: z.literal('on', { error: 'Tick the box to confirm you have backed up and want to run the promotion.' }),
});

/** Which classes are ticked on the form: repeated `classes` values, whole numbers only. */
export function parseClassIds(values: FormDataEntryValue[]): number[] {
  return [...new Set(values.map((v) => Number.parseInt(String(v), 10)).filter((n) => Number.isSafeInteger(n) && n > 0))];
}

/**
 * Works out who moves where. Everyone is planned from where they stand now (never from a class they were just moved to),
 * so no student is moved twice even when two neighbouring classes are both ticked.
 */
export function planPromotion(classes: readonly PromotionClass[], students: readonly PromotionStudent[], hold: readonly string[]): PromotionPlan {
  const heldNos = new Set(hold);
  const chosen = new Map(classes.map((c) => [c.id, c]));
  const plan: PromotionPlan = { moves: [], graduations: [], held: 0 };
  for (const s of students) {
    const cls = chosen.get(s.classId);
    if (!cls) continue;
    if (s.admissionNo && heldNos.has(s.admissionNo)) {
      plan.held += 1;
      continue;
    }
    if (cls.isFinal || !cls.nextClassId) plan.graduations.push({ patientId: s.id, reason: `Graduated from ${cls.name}` });
    else plan.moves.push({ patientId: s.id, toClassId: cls.nextClassId });
  }
  return plan;
}
