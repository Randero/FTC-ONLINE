import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PrintButton } from '@/components/print-button';
import { recordAudit } from '@/lib/audit';
import { getBranding } from '@/lib/branding';
import { FREQUENCIES, type FrequencyKey } from '@/lib/domain/pharmacy/prescribing';
import { formatQty } from '@/lib/domain/pharmacy/stock';
import { requirePharmacy } from '@/lib/pharmacy/access';
import { getPrescription } from '@/lib/pharmacy/rx-queries';
import { todayIso } from '@/lib/time';

export const metadata: Metadata = { title: 'Drug labels' };

/** One label per drug, to cut out and stick on the packet. Drugs that have not been given anything yet are left out. */
export default async function LabelsPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePharmacy('pharmacy.dispense', 'prescriptions.create');
  const { id: raw } = await params;
  const id = Number.parseInt(raw, 10);
  if (!Number.isInteger(id) || id < 1) notFound();
  const today = todayIso();
  const [rx, brand] = await Promise.all([getPrescription(session.user.schoolId, id, today), getBranding()]);
  if (!rx) notFound();
  await recordAudit({ event: 'print', schoolId: session.user.schoolId, userId: session.user.id, userName: session.user.name, type: 'prescriptions', id: rx.id, patientId: rx.patient.id, description: `Printed drug labels for ${rx.rxNo} (${rx.patient.name})` });

  const labels = rx.lines.filter((l) => l.dispensed > 0);
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex items-center justify-between gap-3 print:hidden">
        <Link href={`/pharmacy/prescriptions/${rx.id}`} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> {rx.rxNo}</Link>
        <PrintButton label="Print labels" />
      </div>
      {labels.length === 0 ? <p className="rounded-card bg-surface p-6 text-center text-sm text-muted shadow-card">Nothing has been dispensed yet, so there is nothing to label.</p> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        {labels.map((l) => (
          <article key={l.id} className="break-inside-avoid space-y-1.5 rounded-xl border-2 border-line bg-surface p-4 text-sm print:border-black print:bg-white print:text-black">
            <p className="text-xs uppercase tracking-wide text-muted print:text-black">{brand.organisationName}</p>
            <p className="font-display text-base font-semibold">{rx.patient.name} <span className="text-xs font-normal text-muted print:text-black">{rx.patient.clinicNo}</span></p>
            <p className="font-semibold">{l.name}</p>
            <p>Take {formatQty(l.doseQty)} {l.unit} {FREQUENCIES[l.frequency as FrequencyKey]?.label ?? l.frequency} by {l.route === 'oral' ? 'mouth' : l.route} for {l.durationDays} {l.durationDays === 1 ? 'day' : 'days'}.</p>
            {l.instructions ? <p className="font-medium">{l.instructions}</p> : null}
            <p className="text-xs text-muted print:text-black">Quantity given: {formatQty(l.dispensed)} {l.unit} · {rx.rxNo} · {today}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
