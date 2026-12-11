import 'server-only';
import { and, asc, count, desc, eq, gt, ilike, inArray, isNull, or, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { dispensings, dosingTemplates, items, patientAllergies, patientMedications, patients, prescriptionItems, prescriptions, stockBatches, users, visits } from '@/lib/db/schema';
import { fullName, likePattern } from '@/lib/domain/patients/rules';
import type { RxFilter, SafetyAllergy, SafetyItem, SafetyMedication } from '@/lib/domain/pharmacy/prescribing';
import { remaining } from '@/lib/domain/pharmacy/prescribing';
import { parseTimestamp } from '@/lib/time';

export const RX_PAGE_SIZE = 25;
const n = (v: string | number | null | undefined) => Number(v ?? 0);
const nOrNull = (v: string | null) => (v === null ? null : Number(v));

export interface DrugChoice extends SafetyItem {
  name: string;
  unit: string;
  /** usable stock (not expired, not quarantined) */
  onHand: number;
}

/** The drugs a clinician can prescribe: active catalogue entries of type "drug", with what is usable on the shelf. */
export async function prescribableDrugs(schoolId: number, today: string): Promise<DrugChoice[]> {
  const rows = await db
    .select({ item: items, onHand: sql<string>`coalesce(sum(${stockBatches.quantityRemaining}) filter (where ${stockBatches.isQuarantined} = false and (${stockBatches.expiresOn} is null or ${stockBatches.expiresOn} >= ${today}::date)), 0)` })
    .from(items)
    .leftJoin(stockBatches, and(eq(stockBatches.itemId, items.id), gt(stockBatches.quantityRemaining, '0')))
    .where(and(eq(items.schoolId, schoolId), eq(items.isActive, true), isNull(items.deletedAt), eq(items.type, 'drug')))
    .groupBy(items.id)
    .orderBy(asc(items.genericName), asc(items.strength));
  return rows.map(({ item: i, onHand }) => ({
    id: i.id,
    genericName: i.genericName,
    brandName: i.brandName,
    strength: i.strength,
    form: i.form,
    drugClass: i.drugClass,
    strengthMg: nOrNull(i.strengthMg),
    maxSingleMgPerKg: nOrNull(i.maxSingleMgPerKg),
    maxDailyMgPerKg: nOrNull(i.maxDailyMgPerKg),
    name: [i.genericName, i.strength, i.form].filter(Boolean).join(' '),
    unit: i.unit,
    onHand: n(onHand),
  }));
}

export interface TemplateChoice { id: number; name: string; condition: string | null; itemId: number; weightMin: number | null; weightMax: number | null; doseQty: number; frequency: string; route: string; durationDays: number; instructions: string | null }

export async function activeTemplates(schoolId: number): Promise<TemplateChoice[]> {
  const rows = await db.select().from(dosingTemplates).where(and(eq(dosingTemplates.schoolId, schoolId), eq(dosingTemplates.isActive, true))).orderBy(asc(dosingTemplates.conditionName), asc(dosingTemplates.weightMinKg));
  return rows.map((t) => ({ id: t.id, name: t.name, condition: t.conditionName, itemId: t.itemId, weightMin: nOrNull(t.weightMinKg), weightMax: nOrNull(t.weightMaxKg), doseQty: n(t.doseQty), frequency: t.frequency, route: t.route, durationDays: t.durationDays, instructions: t.instructions }));
}

/** What the safety check needs to know about one patient: allergies, long-term medicines and their last recorded weight. */
export async function safetyProfile(patientId: number): Promise<{ allergies: SafetyAllergy[]; medications: SafetyMedication[]; weightKg: number | null }> {
  const [allergies, medications, [patient]] = await Promise.all([
    db.select({ type: patientAllergies.type, allergen: patientAllergies.allergen, severity: patientAllergies.severity, reaction: patientAllergies.reaction }).from(patientAllergies).where(and(eq(patientAllergies.patientId, patientId), isNull(patientAllergies.deletedAt))),
    db.select({ drugName: patientMedications.drugName, isActive: patientMedications.isActive }).from(patientMedications).where(and(eq(patientMedications.patientId, patientId), isNull(patientMedications.deletedAt))),
    db.select({ weightKg: patients.weightKg }).from(patients).where(eq(patients.id, patientId)).limit(1),
  ]);
  return { allergies, medications, weightKg: nOrNull(patient?.weightKg ?? null) };
}

export interface RxRow {
  id: number;
  rxNo: string;
  status: string;
  createdAt: string;
  patientId: number;
  patientName: string;
  clinicNo: string;
  prescriber: string | null;
  lines: number;
  hasWarnings: boolean;
}

export async function listPrescriptions(schoolId: number, filter: RxFilter, search: string, page: number): Promise<{ rows: RxRow[]; total: number; pageCount: number; counts: Record<RxFilter, number> }> {
  const statuses: Record<RxFilter, string[]> = { open: ['pending', 'partial'], dispensed: ['dispensed'], cancelled: ['cancelled'] };
  const base = and(eq(prescriptions.schoolId, schoolId), isNull(prescriptions.deletedAt));
  const words = search.split(/\s+/).filter(Boolean).slice(0, 4);
  const match = words.map((w) => or(ilike(patients.firstName, likePattern(w)), ilike(patients.lastName, likePattern(w)), ilike(patients.clinicNo, likePattern(w)), ilike(prescriptions.rxNo, likePattern(w))));
  const where = and(base, inArray(prescriptions.status, statuses[filter]), ...match);

  const [totalRow, rows, grouped] = await Promise.all([
    db.select({ n: count() }).from(prescriptions).innerJoin(patients, eq(patients.id, prescriptions.patientId)).where(where),
    db
      .select({ p: prescriptions, patient: patients, prescriber: users.name, lines: sql<number>`(select count(*)::int from prescription_items pi where pi.prescription_id = ${prescriptions.id})`, warned: sql<number>`(select count(*)::int from prescription_items pi where pi.prescription_id = ${prescriptions.id} and pi.warnings is not null and pi.warnings::text <> '[]')` })
      .from(prescriptions)
      .innerJoin(patients, eq(patients.id, prescriptions.patientId))
      .leftJoin(users, eq(users.id, prescriptions.prescribedBy))
      .where(where)
      // oldest waiting first; finished ones newest first
      .orderBy(filter === 'open' ? asc(prescriptions.id) : desc(prescriptions.id))
      .limit(RX_PAGE_SIZE)
      .offset((page - 1) * RX_PAGE_SIZE),
    db.select({ status: prescriptions.status, n: count() }).from(prescriptions).where(base).groupBy(prescriptions.status),
  ]);
  const total = totalRow[0]?.n ?? 0;
  const sum = (...s: string[]) => grouped.filter((g) => s.includes(g.status)).reduce((a, g) => a + g.n, 0);
  return {
    rows: rows.map((r) => ({ id: r.p.id, rxNo: r.p.rxNo, status: r.p.status, createdAt: parseTimestamp(r.p.createdAt ?? new Date().toISOString()).toISOString(), patientId: r.patient.id, patientName: fullName(r.patient), clinicNo: r.patient.clinicNo, prescriber: r.prescriber, lines: r.lines, hasWarnings: r.warned > 0 })),
    total,
    pageCount: Math.max(1, Math.ceil(total / RX_PAGE_SIZE)),
    counts: { open: sum('pending', 'partial'), dispensed: sum('dispensed'), cancelled: sum('cancelled') },
  };
}

export interface RxLineView {
  id: number;
  itemId: number;
  name: string;
  unit: string;
  drugClass: string | null;
  doseQty: number;
  frequency: string;
  route: string;
  durationDays: number;
  quantity: number;
  dispensed: number;
  left: number;
  status: string;
  instructions: string | null;
  warnings: { level: string; type: string; message: string }[];
  /** usable stock on the shelf right now */
  onHand: number;
}

export interface RxView {
  id: number;
  rxNo: string;
  status: string;
  notes: string | null;
  weightKg: number | null;
  overrideReason: string | null;
  createdAt: string;
  visitId: number;
  visitNo: string | null;
  patient: { id: number; name: string; clinicNo: string; weightKg: number | null };
  prescriber: string | null;
  lines: RxLineView[];
  given: { at: string; item: string; batchNo: string; quantity: number; by: string | null }[];
}

export async function getPrescription(schoolId: number, id: number, today: string): Promise<RxView | null> {
  const [head] = await db
    .select({ p: prescriptions, patient: patients, prescriber: users.name, visitNo: visits.visitNo })
    .from(prescriptions)
    .innerJoin(patients, eq(patients.id, prescriptions.patientId))
    .leftJoin(users, eq(users.id, prescriptions.prescribedBy))
    .leftJoin(visits, eq(visits.id, prescriptions.visitId))
    .where(and(eq(prescriptions.id, id), eq(prescriptions.schoolId, schoolId), isNull(prescriptions.deletedAt)))
    .limit(1);
  if (!head) return null;

  const lines = await db
    .select({ line: prescriptionItems, item: items, onHand: sql<string>`coalesce((select sum(b.quantity_remaining) from stock_batches b where b.item_id = ${items.id} and b.school_id = ${schoolId} and b.is_quarantined = false and b.quantity_remaining > 0 and (b.expires_on is null or b.expires_on >= ${today}::date)), 0)` })
    .from(prescriptionItems)
    .innerJoin(items, eq(items.id, prescriptionItems.itemId))
    .where(eq(prescriptionItems.prescriptionId, id))
    .orderBy(asc(prescriptionItems.id));
  const given = lines.length
    ? await db
        .select({ at: dispensings.dispensedAt, item: items.genericName, strength: items.strength, batchNo: stockBatches.batchNo, quantity: dispensings.quantity, by: users.name })
        .from(dispensings)
        .innerJoin(items, eq(items.id, dispensings.itemId))
        .innerJoin(stockBatches, eq(stockBatches.id, dispensings.batchId))
        .leftJoin(users, eq(users.id, dispensings.dispensedBy))
        .where(inArray(dispensings.prescriptionItemId, lines.map((l) => l.line.id)))
        .orderBy(asc(dispensings.dispensedAt), asc(dispensings.id))
    : [];

  return {
    id: head.p.id,
    rxNo: head.p.rxNo,
    status: head.p.status,
    notes: head.p.notes,
    weightKg: nOrNull(head.p.weightKg),
    overrideReason: head.p.allergyOverrideReason,
    createdAt: parseTimestamp(head.p.createdAt ?? new Date().toISOString()).toISOString(),
    visitId: head.p.visitId,
    visitNo: head.visitNo,
    patient: { id: head.patient.id, name: fullName(head.patient), clinicNo: head.patient.clinicNo, weightKg: nOrNull(head.patient.weightKg) },
    prescriber: head.prescriber,
    lines: lines.map(({ line: l, item: i, onHand }) => ({
      id: l.id,
      itemId: i.id,
      name: [i.genericName, i.strength, i.form].filter(Boolean).join(' '),
      unit: i.unit,
      drugClass: i.drugClass,
      doseQty: n(l.doseQty),
      frequency: l.frequency,
      route: l.route,
      durationDays: l.durationDays,
      quantity: n(l.quantity),
      dispensed: n(l.quantityDispensed),
      left: l.status === 'cancelled' ? 0 : remaining({ quantity: n(l.quantity), quantityDispensed: n(l.quantityDispensed) }),
      status: l.status,
      instructions: l.instructions,
      warnings: Array.isArray(l.warnings) ? (l.warnings as RxLineView['warnings']) : [],
      onHand: n(onHand),
    })),
    given: given.map((g) => ({ at: parseTimestamp(g.at).toISOString(), item: [g.item, g.strength].filter(Boolean).join(' '), batchNo: g.batchNo, quantity: n(g.quantity), by: g.by })),
  };
}

/** The prescriptions written during one visit, for the visit page. */
export async function prescriptionsForVisit(schoolId: number, visitId: number): Promise<{ id: number; rxNo: string; status: string; lines: number }[]> {
  return db
    .select({ id: prescriptions.id, rxNo: prescriptions.rxNo, status: prescriptions.status, lines: sql<number>`(select count(*)::int from prescription_items pi where pi.prescription_id = ${prescriptions.id})` })
    .from(prescriptions)
    .where(and(eq(prescriptions.schoolId, schoolId), eq(prescriptions.visitId, visitId), isNull(prescriptions.deletedAt)))
    .orderBy(asc(prescriptions.id));
}

/** Waiting prescriptions, for the dashboard and the menu. */
export async function waitingPrescriptionCount(schoolId: number): Promise<number> {
  const [row] = await db.select({ n: count() }).from(prescriptions).where(and(eq(prescriptions.schoolId, schoolId), isNull(prescriptions.deletedAt), inArray(prescriptions.status, ['pending', 'partial'])));
  return row?.n ?? 0;
}

export interface TemplateRow extends TemplateChoice { isActive: boolean; itemName: string }

/** Every dosing template (also the ones switched off), for the template manager. */
export async function allTemplates(schoolId: number): Promise<TemplateRow[]> {
  const rows = await db
    .select({ t: dosingTemplates, name: items.genericName, strength: items.strength, form: items.form })
    .from(dosingTemplates)
    .innerJoin(items, eq(items.id, dosingTemplates.itemId))
    .where(eq(dosingTemplates.schoolId, schoolId))
    .orderBy(asc(dosingTemplates.conditionName), asc(dosingTemplates.weightMinKg), asc(dosingTemplates.id));
  return rows.map(({ t, name, strength, form }) => ({ id: t.id, name: t.name, condition: t.conditionName, itemId: t.itemId, weightMin: nOrNull(t.weightMinKg), weightMax: nOrNull(t.weightMaxKg), doseQty: n(t.doseQty), frequency: t.frequency, route: t.route, durationDays: t.durationDays, instructions: t.instructions, isActive: t.isActive, itemName: [name, strength, form].filter(Boolean).join(' ') }));
}
