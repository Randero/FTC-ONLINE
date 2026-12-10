import { ArrowLeft, TriangleAlert } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PrintButton } from '@/components/print-button';
import { recordAudit } from '@/lib/audit';
import { can } from '@/lib/auth/session';
import { checkSafety, FREQUENCIES, PRESCRIPTION_STATUSES, type FrequencyKey } from '@/lib/domain/pharmacy/prescribing';
import { formatQty } from '@/lib/domain/pharmacy/stock';
import { env } from '@/lib/env';
import { requirePharmacy } from '@/lib/pharmacy/access';
import { cancelPrescription, dispensePrescription } from '@/lib/pharmacy/rx-actions';
import { getPrescription, prescribableDrugs, safetyProfile } from '@/lib/pharmacy/rx-queries';
import { formatDateTime, todayIso } from '@/lib/time';
import { CancelForm, DispenseForm } from '../../_components/rx-forms';

export const metadata: Metadata = { title: 'Prescription' };

export default async function PrescriptionPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePharmacy('pharmacy.dispense', 'prescriptions.create');
  const { id: raw } = await params;
  const id = Number.parseInt(raw, 10);
  if (!Number.isInteger(id) || id < 1) notFound();
  const today = todayIso();
  const rx = await getPrescription(session.user.schoolId, id, today);
  if (!rx) notFound();

  await recordAudit({ event: 'view', schoolId: session.user.schoolId, userId: session.user.id, userName: session.user.name, type: 'prescriptions', id: rx.id, patientId: rx.patient.id, description: `Opened prescription ${rx.rxNo} of ${rx.patient.name}` });

  const tz = env().CLINIC_TIMEZONE;
  const open = rx.status === 'pending' || rx.status === 'partial';
  const canDispense = open && can(session, 'pharmacy.dispense');
  const canCancel = open && can(session, 'prescriptions.create', 'pharmacy.dispense') && rx.given.length === 0;

  // allergies are checked again now: one added after the prescription was written still counts
  const [profile, drugs] = open ? await Promise.all([safetyProfile(rx.patient.id), prescribableDrugs(session.user.schoolId, today)]) : [null, []];
  const allergyWarnings = profile
    ? rx.lines.filter((l) => l.left > 0).flatMap((l) => {
        const drug = drugs.find((d) => d.id === l.itemId);
        return drug ? checkSafety({ allergies: profile.allergies, medications: [], item: drug, doseQty: 0, dosesPerDay: 1, weightKg: null }).filter((w) => w.type === 'allergy') : [];
      })
    : [];
  const toGive = rx.lines.filter((l) => l.left > 0);

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <Link href="/pharmacy/dispensing" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink print:hidden"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Dispensing queue</Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">{rx.rxNo}</h1>
          <p className="mt-1 text-sm text-muted">
            <Link href={`/patients/${rx.patient.id}`} className="font-medium text-ink hover:text-brand-text">{rx.patient.name}</Link> ({rx.patient.clinicNo}) · {formatDateTime(rx.createdAt, tz)} · prescribed by {rx.prescriber ?? 'unknown'}
            {rx.visitNo ? <> · <Link href={`/clinic/visits/${rx.visitId}`} className="hover:text-brand-text">visit {rx.visitNo}</Link></> : null}
            {rx.weightKg ? ` · ${rx.weightKg} kg` : ''}
          </p>
          <p className="mt-1 text-sm font-semibold">{PRESCRIPTION_STATUSES[rx.status as keyof typeof PRESCRIPTION_STATUSES] ?? rx.status}</p>
        </div>
        <div className="flex gap-2 print:hidden">
          <Link href={`/pharmacy/prescriptions/${rx.id}/labels`} className="inline-flex h-11 items-center rounded-xl bg-surface px-4 text-sm font-semibold shadow-card hover:text-brand-text">Drug labels</Link>
          <PrintButton />
        </div>
      </div>

      {rx.overrideReason ? (
        <p className="flex items-start gap-2 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span><span className="font-semibold">The prescriber went ahead despite a safety warning.</span> Reason given: {rx.overrideReason}</span>
        </p>
      ) : null}
      {rx.notes ? <p className="rounded-card bg-surface p-4 text-sm shadow-card"><span className="font-medium">Note from the prescriber: </span>{rx.notes}</p> : null}

      <div className="overflow-x-auto rounded-card bg-surface shadow-card">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <caption className="sr-only">Drugs prescribed</caption>
          <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Drug</th>
              <th scope="col" className="px-4 py-3 font-semibold">Directions</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Ordered</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Given</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rx.lines.map((l) => (
              <tr key={l.id} className="align-top">
                <td className="px-4 py-3">
                  <span className="font-medium">{l.name}</span>
                  {l.status === 'cancelled' ? <span className="ml-2 text-xs text-muted">Cancelled</span> : null}
                  {l.warnings.map((w, i) => <span key={i} className={`mt-1 block text-xs ${w.level === 'danger' ? 'text-danger' : 'text-warning'}`}>{w.message}</span>)}
                </td>
                <td className="px-4 py-3 text-muted">{formatQty(l.doseQty)} {l.unit} {FREQUENCIES[l.frequency as FrequencyKey]?.label ?? l.frequency}, {l.route}, {l.durationDays} {l.durationDays === 1 ? 'day' : 'days'}{l.instructions ? <span className="block text-xs">{l.instructions}</span> : null}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatQty(l.quantity)} {l.unit}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatQty(l.dispensed)} {l.unit}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {allergyWarnings.length > 0 ? (
        <div role="alert" className="space-y-1 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger print:hidden">
          <p className="flex items-center gap-2 font-semibold"><TriangleAlert className="h-4 w-4" aria-hidden="true" /> Allergy warning</p>
          {allergyWarnings.map((w, i) => <p key={i}>{w.message}</p>)}
        </div>
      ) : null}

      {canDispense && toGive.length > 0 ? (
        <section aria-labelledby="dispense-title" className="space-y-3 print:hidden">
          <h2 id="dispense-title" className="font-display text-lg font-semibold">Dispense</h2>
          <p className="text-sm text-muted">Stock is taken from the batch that expires first. Expired and quarantined batches are never used. Leave a box blank to give nothing for that drug yet.</p>
          <DispenseForm action={dispensePrescription.bind(null, rx.id)} allergyConfirm={allergyWarnings.length > 0} lines={toGive.map((l) => ({ id: l.id, name: l.name, unit: l.unit, left: l.left, onHand: l.onHand }))} />
        </section>
      ) : null}

      {rx.given.length > 0 ? (
        <section aria-labelledby="given-title" className="space-y-2">
          <h2 id="given-title" className="font-display text-lg font-semibold">What was given</h2>
          <ul className="divide-y divide-line rounded-card bg-surface text-sm shadow-card">
            {rx.given.map((g, i) => (
              <li key={i} className="flex flex-wrap justify-between gap-2 px-4 py-2.5">
                <span>{formatQty(g.quantity)} × {g.item} <span className="text-muted">from batch {g.batchNo}</span></span>
                <span className="text-muted">{formatDateTime(g.at, tz)} · {g.by ?? 'unknown'}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {canCancel ? (
        <section aria-label="Cancel" className="rounded-card border border-line p-4 print:hidden">
          <CancelForm action={cancelPrescription.bind(null, rx.id)} />
        </section>
      ) : null}
    </div>
  );
}
