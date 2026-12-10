import 'server-only';
import { and, eq, isNull } from 'drizzle-orm';
import { db } from '@/lib/db';
import { dispensings, prescriptionItems, prescriptions } from '@/lib/db/schema';
import { lineStatusAfter, prescriptionStatus, remaining, type RxInput, type SafetyWarning } from '@/lib/domain/pharmacy/prescribing';
import { formatQty } from '@/lib/domain/pharmacy/stock';
import { nextSequence } from '@/lib/patients/sequence';
import { StockError, takeStock } from './stock-service';

const num = (v: string | number | null | undefined) => Number(v ?? 0);

/** Saves a prescription and its lines under the next RX number. The safety warnings of each line are kept with it. */
export async function createRx(schoolId: number, userId: number, ctx: { visitId: number; patientId: number }, input: RxInput, weightKg: number | null, warnings: readonly (readonly SafetyWarning[])[], overridden: boolean): Promise<{ id: number; rxNo: string }> {
  const now = new Date().toISOString();
  return db.transaction(async (tx) => {
    const rxNo = await nextSequence(tx, schoolId, 'rx_no', `RX-${String(new Date().getFullYear()).slice(2)}`, 5);
    const [rx] = await tx
      .insert(prescriptions)
      .values({ schoolId, rxNo, visitId: ctx.visitId, patientId: ctx.patientId, prescribedBy: userId, status: 'pending', notes: input.notes, weightKg: weightKg === null ? null : String(weightKg), allergyOverrideReason: overridden ? input.overrideReason : null, createdAt: now, updatedAt: now })
      .returning({ id: prescriptions.id, rxNo: prescriptions.rxNo });
    await tx.insert(prescriptionItems).values(
      input.lines.map((l, i) => ({ prescriptionId: rx!.id, itemId: l.itemId, doseQty: String(l.doseQty), frequency: l.frequency, dosesPerDay: l.dosesPerDay, route: l.route, durationDays: l.durationDays, quantity: String(l.quantity), instructions: l.instructions, warnings: warnings[i] ?? [], status: 'pending', createdAt: now, updatedAt: now })),
    );
    return rx!;
  });
}

/**
 * Gives out the amounts for some lines of one prescription, oldest-expiry batches first. All or nothing: a StockError
 * (not enough usable stock, more than is left to give, cancelled or finished prescription) undoes everything.
 */
export async function dispenseLines(schoolId: number, userId: number, rxId: number, amounts: ReadonlyMap<number, number>, drugs: ReadonlyMap<number, { name: string; unit: string }>, today: string): Promise<{ given: string[]; status: string; rxNo: string; patientId: number }> {
  return db.transaction(async (tx) => {
    const [rx] = await tx.select().from(prescriptions).where(and(eq(prescriptions.id, rxId), eq(prescriptions.schoolId, schoolId), isNull(prescriptions.deletedAt))).for('update').limit(1);
    if (!rx) throw new StockError('That prescription no longer exists.');
    if (rx.status === 'cancelled') throw new StockError('This prescription was cancelled.');
    if (rx.status === 'dispensed') throw new StockError('This prescription has already been dispensed in full.');
    const lines = await tx.select().from(prescriptionItems).where(eq(prescriptionItems.prescriptionId, rxId)).for('update');

    const given: string[] = [];
    const now = new Date().toISOString();
    for (const [lineId, amount] of amounts) {
      const line = lines.find((l) => l.id === lineId);
      if (!line || line.status === 'cancelled') throw new StockError('One of the lines was cancelled. Reload the page and try again.');
      const left = remaining({ quantity: num(line.quantity), quantityDispensed: num(line.quantityDispensed) });
      const drug = drugs.get(line.itemId) ?? { name: 'This drug', unit: '' };
      if (amount > left + 0.0001) throw new StockError(`${drug.name}: only ${formatQty(left)} left to give on this prescription.`);
      const allocations = await takeStock(tx, schoolId, { id: line.itemId, ...drug }, amount, 'dispensed', `Dispensed on ${rx.rxNo}`, { type: 'prescription_item', id: line.id }, userId, today);
      await tx.insert(dispensings).values(allocations.map((a) => ({ schoolId, prescriptionItemId: line.id, patientId: rx.patientId, visitId: rx.visitId, itemId: line.itemId, batchId: a.batchId, quantity: String(a.quantity), dispensedBy: userId, dispensedAt: now, createdAt: now, updatedAt: now })));
      const total = num(line.quantityDispensed) + amount;
      const status = lineStatusAfter({ quantity: num(line.quantity) }, total);
      await tx.update(prescriptionItems).set({ quantityDispensed: String(total), status, updatedAt: now }).where(eq(prescriptionItems.id, line.id));
      line.quantityDispensed = String(total);
      line.status = status;
      given.push(`${formatQty(amount)} ${drug.unit} ${drug.name} (batch ${allocations.map((a) => a.batchNo).join(', ')})`.replace(/\s+/g, ' '));
    }
    const status = prescriptionStatus(lines.map((l) => ({ status: l.status, quantity: num(l.quantity), quantityDispensed: num(l.quantityDispensed) })));
    await tx.update(prescriptions).set({ status, updatedAt: now }).where(eq(prescriptions.id, rxId));
    return { given, status, rxNo: rx.rxNo, patientId: rx.patientId };
  });
}

/** Cancels a prescription nothing has been given from. Anything already dispensed cannot be undone. */
export async function cancelRx(schoolId: number, id: number): Promise<{ rxNo: string; patientId: number }> {
  return db.transaction(async (tx) => {
    const [rx] = await tx.select().from(prescriptions).where(and(eq(prescriptions.id, id), eq(prescriptions.schoolId, schoolId), isNull(prescriptions.deletedAt))).for('update').limit(1);
    if (!rx) throw new StockError('That prescription no longer exists.');
    if (rx.status === 'cancelled') throw new StockError('It is already cancelled.');
    const lines = await tx.select({ dispensed: prescriptionItems.quantityDispensed }).from(prescriptionItems).where(eq(prescriptionItems.prescriptionId, id));
    if (lines.some((l) => num(l.dispensed) > 0)) throw new StockError('Some of it has already been given to the patient, so it cannot be cancelled.');
    const now = new Date().toISOString();
    await tx.update(prescriptionItems).set({ status: 'cancelled', updatedAt: now }).where(eq(prescriptionItems.prescriptionId, id));
    await tx.update(prescriptions).set({ status: 'cancelled', updatedAt: now }).where(eq(prescriptions.id, id));
    return { rxNo: rx.rxNo, patientId: rx.patientId };
  });
}
