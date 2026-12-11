import 'server-only';
import { and, asc, count, eq, inArray, isNull } from 'drizzle-orm';
import { db } from '@/lib/db';
import { patients, schoolClasses } from '@/lib/db/schema';
import { planPromotion, type PromotionClass } from '@/lib/domain/promotion/rules';

export interface ClassRow extends PromotionClass { active: number; nextName: string | null }

export async function classesForPromotion(schoolId: number): Promise<ClassRow[]> {
  const [classes, counts] = await Promise.all([
    db.select().from(schoolClasses).where(and(eq(schoolClasses.schoolId, schoolId), eq(schoolClasses.isActive, true))).orderBy(asc(schoolClasses.level), asc(schoolClasses.name)),
    db.select({ classId: patients.schoolClassId, n: count() }).from(patients).where(and(eq(patients.schoolId, schoolId), eq(patients.status, 'active'), eq(patients.type, 'student'), isNull(patients.deletedAt))).groupBy(patients.schoolClassId),
  ]);
  const byId = new Map(classes.map((c) => [c.id, c.name]));
  const active = new Map(counts.map((c) => [c.classId, c.n]));
  return classes.map((c) => ({ id: c.id, name: c.name, level: c.level, nextClassId: c.nextClassId, isFinal: c.isFinal, active: active.get(c.id) ?? 0, nextName: c.nextClassId ? (byId.get(c.nextClassId) ?? null) : null }));
}

/** Moves every active student of the chosen classes up (or into the archive for a final class), all or nothing. */
export async function runPromotion(schoolId: number, classIds: readonly number[], hold: readonly string[], now: string): Promise<{ promoted: number; graduated: number; held: number }> {
  return db.transaction(async (tx) => {
    const classes = await tx.select().from(schoolClasses).where(and(eq(schoolClasses.schoolId, schoolId), inArray(schoolClasses.id, [...classIds])));
    const students = await tx
      .select({ id: patients.id, classId: patients.schoolClassId, admissionNo: patients.admissionNo })
      .from(patients)
      .where(and(eq(patients.schoolId, schoolId), eq(patients.status, 'active'), eq(patients.type, 'student'), isNull(patients.deletedAt), inArray(patients.schoolClassId, classes.map((c) => c.id))))
      .for('update');
    const plan = planPromotion(classes, students.filter((s): s is typeof s & { classId: number } => s.classId !== null), hold);
    const target = new Map<number, number[]>();
    for (const m of plan.moves) target.set(m.toClassId, [...(target.get(m.toClassId) ?? []), m.patientId]);
    for (const [classId, ids] of target) await tx.update(patients).set({ schoolClassId: classId, updatedAt: now }).where(inArray(patients.id, ids));
    const reasons = new Map<string, number[]>();
    for (const g of plan.graduations) reasons.set(g.reason, [...(reasons.get(g.reason) ?? []), g.patientId]);
    for (const [reason, ids] of reasons) await tx.update(patients).set({ status: 'graduated', archivedAt: now, archiveReason: reason, updatedAt: now }).where(inArray(patients.id, ids));
    return { promoted: plan.moves.length, graduated: plan.graduations.length, held: plan.held };
  });
}
