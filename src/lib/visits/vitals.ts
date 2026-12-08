import 'server-only';
import { and, asc, desc, eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { normalRanges, users, vitals } from '@/lib/db/schema';
import type { NormalRange, VitalFlag } from '@/lib/domain/vitals/rules';
import { parseTimestamp } from '@/lib/time';

/** The school's normal ranges, in the order they were entered (the first matching range wins). */
export async function getNormalRanges(schoolId: number): Promise<NormalRange[]> {
  const rows = await db.select().from(normalRanges).where(eq(normalRanges.schoolId, schoolId)).orderBy(asc(normalRanges.id));
  return rows.map((r) => ({
    parameter: r.parameter,
    ageMin: Number(r.ageMin),
    ageMax: Number(r.ageMax),
    minValue: r.minValue === null ? null : Number(r.minValue),
    maxValue: r.maxValue === null ? null : Number(r.maxValue),
  }));
}

export interface VitalRecord {
  id: number;
  recordedAt: string;
  temperatureC: number | null;
  systolic: number | null;
  diastolic: number | null;
  pulse: number | null;
  respRate: number | null;
  spo2: number | null;
  weightKg: number | null;
  heightCm: number | null;
  glucoseMgdl: number | null;
  painScore: number | null;
  flags: Record<string, VitalFlag>;
  notes: string | null;
  recordedBy: string | null;
}

const n = (v: string | number | null) => (v === null ? null : Number(v));

/** Readings taken during one visit, oldest first. */
export async function listVisitVitals(schoolId: number, visitId: number): Promise<VitalRecord[]> {
  const rows = await db
    .select({ v: vitals, recorder: users.name })
    .from(vitals)
    .leftJoin(users, eq(users.id, vitals.recordedBy))
    .where(and(eq(vitals.schoolId, schoolId), eq(vitals.visitId, visitId)))
    .orderBy(asc(vitals.recordedAt), asc(vitals.id));
  return rows.map(({ v, recorder }) => ({
    id: v.id,
    recordedAt: parseTimestamp(v.recordedAt).toISOString(),
    temperatureC: n(v.temperatureC),
    systolic: v.systolic,
    diastolic: v.diastolic,
    pulse: v.pulse,
    respRate: v.respRate,
    spo2: v.spo2,
    weightKg: n(v.weightKg),
    heightCm: n(v.heightCm),
    glucoseMgdl: n(v.glucoseMgdl),
    painScore: v.painScore,
    flags: (v.flags ?? {}) as Record<string, VitalFlag>,
    notes: v.notes,
    recordedBy: recorder,
  }));
}

/** The patient's last readings across all visits, newest first (used for the trend later). */
export async function latestPatientVitals(schoolId: number, patientId: number, limit = 12) {
  return db
    .select()
    .from(vitals)
    .where(and(eq(vitals.schoolId, schoolId), eq(vitals.patientId, patientId)))
    .orderBy(desc(vitals.recordedAt), desc(vitals.id))
    .limit(limit);
}
