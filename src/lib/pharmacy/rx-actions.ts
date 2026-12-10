'use server';

import { and, eq, isNull } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { recordAudit } from '@/lib/audit';
import { db } from '@/lib/db';
import { patients, prescriptionItems, prescriptions, visits } from '@/lib/db/schema';
import { fullName } from '@/lib/domain/patients/rules';
import { checkSafety, hasDanger, parseDispenseForm, parseRxForm, type SafetyWarning } from '@/lib/domain/pharmacy/prescribing';
import { canViewRestricted } from '@/lib/domain/visits/rules';
import { todayIso } from '@/lib/time';
import { requirePharmacy } from './access';
import type { PharmacyFormState } from './actions';
import { alertPrescribed } from './rx-alerts';
import { prescribableDrugs, safetyProfile } from './rx-queries';
import { cancelRx, createRx, dispenseLines } from './rx-service';
import { StockError } from './stock-service';

// ------------------------------------------------------------------------------------------------- prescribing

/**
 * Writes a prescription for a visit. The browser shows the safety warnings as advice; they are worked out again here,
 * and an allergy conflict or a dose above the weight-based limit is refused unless a written reason is given.
 */
export async function createPrescription(visitId: number, _previous: PharmacyFormState, form: FormData): Promise<PharmacyFormState> {
  const session = await requirePharmacy('prescriptions.create');
  const schoolId = session.user.schoolId;

  const [found] = await db
    .select({ visit: visits, patient: patients })
    .from(visits)
    .innerJoin(patients, eq(patients.id, visits.patientId))
    .where(and(eq(visits.id, visitId), eq(visits.schoolId, schoolId), isNull(visits.deletedAt)))
    .limit(1);
  if (!found || !canViewRestricted(found.visit.restrictedCategory, session.restrictedAccess)) return { message: 'That visit could not be found.' };
  if (found.visit.status === 'cancelled') return { message: 'This visit was cancelled. Nothing can be prescribed on it.' };

  const today = todayIso();
  const drugs = await prescribableDrugs(schoolId, today);
  const byId = new Map(drugs.map((d) => [d.id, d]));
  const parsed = parseRxForm(form, new Map(drugs.map((d) => [d.id, d.name])));
  if (!parsed.ok) return { errors: parsed.errors, message: 'Some lines need correcting. Nothing was saved.' };
  const { input } = parsed;

  const profile = await safetyProfile(found.patient.id);
  const weight = input.weightKg ?? profile.weightKg;
  const perLine: SafetyWarning[][] = input.lines.map((line, i) =>
    checkSafety({
      allergies: profile.allergies,
      medications: profile.medications,
      item: byId.get(line.itemId)!,
      doseQty: line.doseQty,
      dosesPerDay: line.dosesPerDay,
      weightKg: weight,
      others: input.lines.filter((_, j) => j !== i).map((l) => byId.get(l.itemId)!),
    }),
  );
  const dangerous = perLine.some(hasDanger);
  if (dangerous && !input.overrideReason) {
    return { errors: { overrideReason: 'Give the reason for going ahead despite the safety warning.' }, message: 'There is a safety warning that needs a reason. Nothing was saved.' };
  }

  const created = await createRx(schoolId, session.user.id, { visitId, patientId: found.patient.id }, input, weight, perLine, dangerous);

  const name = fullName(found.patient);
  await recordAudit({
    event: 'create',
    schoolId,
    userId: session.user.id,
    userName: session.user.name,
    type: 'prescriptions',
    id: created.id,
    patientId: found.patient.id,
    description: `Prescribed ${input.lines.map((l) => byId.get(l.itemId)!.name).join(', ')} for ${name} (${created.rxNo})${dangerous ? `. Safety warning overridden: ${input.overrideReason}` : ''}`,
  });
  await alertPrescribed({ schoolId, prescriptionId: created.id, rxNo: created.rxNo, patientId: found.patient.id, patientName: name, senderId: session.user.id, lines: input.lines.length, overridden: dangerous });
  revalidatePath('/pharmacy/dispensing');
  redirect(`/clinic/visits/${visitId}?done=prescribed`);
}

// ------------------------------------------------------------------------------------------------- dispensing

/**
 * Gives out what the pharmacist typed, line by line, oldest-expiry batches first (FEFO). All or nothing: if one line
 * cannot be filled from usable stock, nothing is taken. A prescription for a drug the patient is now allergic to
 * needs the pharmacist's confirmation.
 */
export async function dispensePrescription(id: number, _previous: PharmacyFormState, form: FormData): Promise<PharmacyFormState> {
  const session = await requirePharmacy('pharmacy.dispense');
  const schoolId = session.user.schoolId;
  const today = todayIso();

  const [rx] = await db.select().from(prescriptions).where(and(eq(prescriptions.id, id), eq(prescriptions.schoolId, schoolId), isNull(prescriptions.deletedAt))).limit(1);
  if (!rx) return { message: 'That prescription no longer exists.' };
  const [patient] = await db.select().from(patients).where(eq(patients.id, rx.patientId)).limit(1);

  const [lines, drugs, profile] = await Promise.all([db.select().from(prescriptionItems).where(eq(prescriptionItems.prescriptionId, id)), prescribableDrugs(schoolId, today), safetyProfile(rx.patientId)]);
  const parsed = parseDispenseForm(form, lines.map((l) => l.id));
  if (Object.keys(parsed.errors).length > 0) return { errors: parsed.errors };
  if (parsed.amounts.size === 0) return { message: 'Enter how much to give for at least one drug.' };

  const byId = new Map(drugs.map((d) => [d.id, d]));
  const allergic = [...parsed.amounts.keys()].flatMap((lineId) => {
    const drug = byId.get(lines.find((l) => l.id === lineId)!.itemId);
    return drug ? checkSafety({ allergies: profile.allergies, medications: [], item: drug, doseQty: 0, dosesPerDay: 1, weightKg: null }).filter((w) => w.type === 'allergy') : [];
  });
  if (allergic.length > 0 && !parsed.override) {
    return { errors: { override: 'Tick the box to confirm you have checked the allergy.' }, message: 'This prescription has an allergy warning. Nothing was dispensed.' };
  }

  try {
    const summary = await dispenseLines(schoolId, session.user.id, id, parsed.amounts, new Map(drugs.map((d) => [d.id, { name: d.name, unit: d.unit }])), today);

    await recordAudit({
      event: 'update',
      schoolId,
      userId: session.user.id,
      userName: session.user.name,
      type: 'prescriptions',
      id,
      patientId: rx.patientId,
      description: `Dispensed ${summary.given.join('; ')} for ${patient ? fullName(patient) : 'a patient'} (${rx.rxNo})${allergic.length ? '. Allergy warning confirmed by the pharmacist' : ''}`,
    });
    revalidatePath('/pharmacy', 'layout');
    return { saved: summary.status === 'dispensed' ? 'Everything is dispensed. The prescription is complete.' : 'Dispensed. The rest is still waiting.' };
  } catch (error) {
    if (error instanceof StockError) return { message: error.message };
    throw error;
  }
}

/** Cancels a prescription that has not been dispensed at all (a partly dispensed one cannot be undone). */
export async function cancelPrescription(id: number, _previous: PharmacyFormState, form: FormData): Promise<PharmacyFormState> {
  const session = await requirePharmacy('prescriptions.create', 'pharmacy.dispense');
  const schoolId = session.user.schoolId;
  const reason = String(form.get('reason') ?? '').trim().slice(0, 255);
  if (!reason) return { errors: { reason: 'Say why it is being cancelled.' } };

  let cancelled: { rxNo: string; patientId: number };
  try {
    cancelled = await cancelRx(schoolId, id);
  } catch (error) {
    if (error instanceof StockError) return { message: error.message };
    throw error;
  }
  await recordAudit({ event: 'update', schoolId, userId: session.user.id, userName: session.user.name, type: 'prescriptions', id, patientId: cancelled.patientId, description: `Cancelled prescription ${cancelled.rxNo}: ${reason}` });
  revalidatePath('/pharmacy', 'layout');
  return { saved: 'The prescription was cancelled.' };
}
