import 'server-only';
import { and, asc, desc, eq, isNull } from 'drizzle-orm';
import { db } from '@/lib/db';
import { patientAllergies, patientConditions, patientMedications, patients } from '@/lib/db/schema';
import { alertFlag } from '@/lib/domain/patients/medical';

type Db = Pick<typeof db, 'select' | 'update'>;

export async function medicalRecord(patientId: number) {
  const [allergies, conditions, medications] = await Promise.all([
    db.select().from(patientAllergies).where(and(eq(patientAllergies.patientId, patientId), isNull(patientAllergies.deletedAt))).orderBy(desc(patientAllergies.severity), asc(patientAllergies.id)),
    db.select().from(patientConditions).where(and(eq(patientConditions.patientId, patientId), isNull(patientConditions.deletedAt))).orderBy(asc(patientConditions.id)),
    db.select().from(patientMedications).where(and(eq(patientMedications.patientId, patientId), isNull(patientMedications.deletedAt))).orderBy(asc(patientMedications.id)),
  ]);
  return { allergies, conditions, medications };
}

/** Keeps the patient's alert flag in step with their allergies and conditions. Call after any change to either. */
export async function refreshAlertFlag(patientId: number, conn: Db = db): Promise<boolean> {
  const [allergies, conditions] = await Promise.all([
    conn.select({ severity: patientAllergies.severity }).from(patientAllergies).where(and(eq(patientAllergies.patientId, patientId), isNull(patientAllergies.deletedAt))),
    conn.select({ isSerious: patientConditions.isSerious, isActive: patientConditions.isActive }).from(patientConditions).where(and(eq(patientConditions.patientId, patientId), isNull(patientConditions.deletedAt))),
  ]);
  const flag = alertFlag(allergies, conditions);
  await conn.update(patients).set({ hasAlert: flag, updatedAt: new Date().toISOString() }).where(eq(patients.id, patientId));
  return flag;
}
