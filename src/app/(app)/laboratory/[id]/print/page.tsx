import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PrintButton } from '@/components/print-button';
import { recordAudit } from '@/lib/audit';
import { requireLaboratory } from '@/lib/laboratory/access';
import { getBranding } from '@/lib/branding';
import { referenceLabel } from '@/lib/domain/laboratory/rules';
import { getLabRequest } from '@/lib/laboratory/queries';
import { formatDateTime } from '@/lib/time';

export const metadata: Metadata = { title: 'Laboratory report' };

export default async function LabPrintPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireLaboratory('lab.view');
  const brand = await getBranding();
  const lab = await getLabRequest(session.user.schoolId, Number((await params).id), brand.terms);
  if (!lab) notFound();
  const tz = process.env.CLINIC_TIMEZONE || 'Africa/Lagos';
  const done = lab.items.filter((i) => i.item.resultedAt);
  if (done.length === 0) notFound();
  await recordAudit({ event: 'print', schoolId: session.user.schoolId, userId: session.user.id, userName: session.user.name, type: 'lab_requests', id: lab.request.id, patientId: lab.patient.id, description: `Printed laboratory report ${lab.request.requestNo}` });

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-center justify-between gap-3 print:hidden">
        <Link href={`/laboratory/${lab.request.id}`} className="text-sm font-semibold text-brand-text hover:underline">Back to the request</Link>
        <PrintButton />
      </div>
      <article className="rounded-card bg-white p-8 text-slate-900 shadow-card print:rounded-none print:p-0 print:shadow-none">
        <header className="border-b-2 border-slate-800 pb-4 text-center">
          <p className="font-serif text-xl font-semibold">{brand.organisationName}</p>
          {brand.address ? <p className="text-xs text-slate-600">{brand.address}</p> : null}
          <h1 className="mt-3 text-lg font-bold uppercase tracking-widest">Laboratory Report</h1>
          <p className="text-xs text-slate-600">{lab.request.requestNo} · requested {formatDateTime(lab.request.requestedAt, tz)}</p>
        </header>

        <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
          <div><dt className="text-xs uppercase text-slate-500">{brand.terms.t('{Person}')}</dt><dd className="font-semibold">{lab.patientName}</dd></div>
          <div><dt className="text-xs uppercase text-slate-500">{brand.terms.t('{Group}')}</dt><dd>{lab.groupLabel}</dd></div>
          <div><dt className="text-xs uppercase text-slate-500">Clinic number</dt><dd className="font-mono">{lab.patient.clinicNo}</dd></div>
          <div><dt className="text-xs uppercase text-slate-500">Requested by</dt><dd>{lab.requester ?? '–'}</dd></div>
        </dl>

        <table className="mt-6 w-full border border-slate-300 text-sm">
          <thead className="bg-slate-100 text-left text-xs uppercase text-slate-600">
            <tr><th className="px-3 py-2">Test</th><th className="px-3 py-2">Result</th><th className="px-3 py-2">Normal</th><th className="px-3 py-2">Flag</th></tr>
          </thead>
          <tbody>
            {done.map(({ item, test }) => (
              <tr key={item.id} className="border-t border-slate-200 align-top">
                <td className="px-3 py-2 font-medium">{test.name}</td>
                <td className="px-3 py-2">{item.resultValue} {test.unit ?? ''}{item.comment ? <span className="block text-xs text-slate-500">{item.comment}</span> : null}</td>
                <td className="px-3 py-2 text-slate-600">{referenceLabel(test) || '–'}</td>
                <td className={`px-3 py-2 font-semibold capitalize ${item.flag && item.flag !== 'normal' ? 'text-red-700' : 'text-slate-600'}`}>{item.flag ?? ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {done.length < lab.items.length ? <p className="mt-3 text-xs italic text-slate-500">{lab.items.length - done.length} test(s) still waiting for a result.</p> : null}

        <div className="mt-12 grid grid-cols-2 gap-10 text-xs text-slate-600">
          <div className="border-t border-slate-400 pt-2">Reported by: {[...new Set(done.map((d) => d.resulter).filter(Boolean))].join(', ') || '–'}<br />Signature and stamp</div>
          <div className="border-t border-slate-400 pt-2">Reviewed by (clinician)<br />Name, signature, date</div>
        </div>
        <p className="mt-8 text-center text-[11px] italic text-slate-500">{brand.confidentialityNotice}</p>
      </article>
    </div>
  );
}
