import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PrintButton } from '@/components/print-button';
import { recordAudit } from '@/lib/audit';
import { requirePermission } from '@/lib/auth/session';
import { getBranding } from '@/lib/branding';
import { describePeriod, EXCUSE_TYPES } from '@/lib/domain/excuse-slips/rules';
import { getExcuseSlip } from '@/lib/excuse-slips/queries';
import { formatDateTime } from '@/lib/time';

export const metadata: Metadata = { title: 'Excuse slip' };

export default async function ExcuseSlipPrintPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePermission('visits.outcome');
  const brand = await getBranding();
  if (!brand.terms.features.excuseSlips) notFound();
  const slip = await getExcuseSlip(session.user.schoolId, Number((await params).id), brand.terms);
  if (!slip) notFound();
  await recordAudit({ event: 'print', schoolId: session.user.schoolId, userId: session.user.id, userName: session.user.name, type: 'excuse_slips', id: slip.id, patientId: slip.patientId, description: `Printed excuse slip ${slip.slipNo}` });

  const rows: [string, string][] = [
    [brand.terms.t('{Person}'), slip.patientName],
    [brand.terms.t('{Group}'), slip.groupLabel],
    [brand.terms.t('{IdNumber}'), slip.admissionNo ?? '–'],
    [brand.terms.t('{House}'), slip.houseName ?? '–'],
    ['Excused from', EXCUSE_TYPES[slip.type as keyof typeof EXCUSE_TYPES] ?? slip.type],
    ['Period', describePeriod(slip.fromDate, slip.toDate)],
    ['Reason', slip.reason ?? '–'],
  ];

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center justify-between gap-3 print:hidden">
        <Link href="/clinic/excuse-slips" className="text-sm font-semibold text-brand-text hover:underline">Back to excuse slips</Link>
        <PrintButton />
      </div>

      <article className="rounded-card bg-white p-8 text-slate-900 shadow-card print:rounded-none print:p-0 print:shadow-none">
        <header className="border-b-2 border-slate-800 pb-4 text-center">
          <p className="font-serif text-xl font-semibold">{brand.organisationName}</p>
          {brand.address ? <p className="text-xs text-slate-600">{brand.address}</p> : null}
          <h1 className="mt-3 text-lg font-bold uppercase tracking-widest">Excuse Slip</h1>
          <p className="text-xs text-slate-600">Medical excuse issued by the clinic · {slip.slipNo} · {slip.createdAt ? formatDateTime(slip.createdAt, process.env.CLINIC_TIMEZONE || 'Africa/Lagos') : ''}</p>
        </header>

        <p className="mt-6 text-sm">To: <b>The class teacher, house master or games master</b></p>
        <p className="mb-5 mt-2 text-sm leading-relaxed">Please excuse the {brand.terms.t('{person}')} named below from the activity stated, for the period given. They were seen at the clinic.</p>

        <table className="mb-8 w-full border border-slate-300 text-sm">
          <tbody>
            {rows.map(([k, v]) => (
              <tr key={k} className="border-b border-slate-200">
                <th scope="row" className="w-40 bg-slate-50 px-3 py-2 text-left font-semibold text-slate-600">{k}</th>
                <td className="px-3 py-2 font-medium">{v}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-12 grid grid-cols-2 gap-10 text-xs text-slate-600">
          <div className="border-t border-slate-400 pt-2"><b className="text-slate-900">{slip.issuer ?? ''}</b><br />{slip.issuerRole ?? ''}, {brand.organisationName}<br />Signature and stamp</div>
          <div className="border-t border-slate-400 pt-2">Received by (teacher): name, signature, date</div>
        </div>
        <p className="mt-10 text-center text-[11px] italic text-slate-500">Valid only for the dates shown. For medical advice please contact the clinic.</p>
      </article>
    </div>
  );
}
