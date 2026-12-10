import { Printer, TestTubeDiagonal, Zap } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Button, buttonClass } from '@/components/ui/button';
import { recordAudit } from '@/lib/audit';
import { can } from '@/lib/auth/session';
import { requireLaboratory } from '@/lib/laboratory/access';
import { getBranding } from '@/lib/branding';
import { LAB_STATUSES } from '@/lib/domain/laboratory/rules';
import { cancelLabRequest, collectSample, saveResults } from '@/lib/laboratory/actions';
import { getLabRequest } from '@/lib/laboratory/queries';
import { formatDateTime } from '@/lib/time';
import { CancelForm, ResultsForm } from './result-forms';

export const metadata: Metadata = { title: 'Laboratory request' };

const STATUS_STYLE: Record<string, string> = { requested: 'bg-warning-soft text-warning', collected: 'bg-info-soft text-info', completed: 'bg-success-soft text-success', cancelled: 'bg-surface-2 text-muted' };
const DONE: Record<string, string> = { created: 'Request sent to the laboratory.', collected: 'Sample marked as collected.' };

export default async function LabRequestPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ done?: string }> }) {
  const session = await requireLaboratory('lab.view');
  const brand = await getBranding();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const lab = await getLabRequest(session.user.schoolId, Number(id), brand.terms);
  if (!lab) notFound();
  const timeZone = process.env.CLINIC_TIMEZONE || 'Africa/Lagos';
  const { request, patient } = lab;
  const canResult = can(session, 'lab.result') && request.status !== 'cancelled';
  const hasResults = lab.items.some((i) => i.item.resultedAt);

  await recordAudit({ event: 'view', schoolId: session.user.schoolId, userId: session.user.id, userName: session.user.name, type: 'lab_requests', id: request.id, patientId: patient.id, description: `Opened laboratory request ${request.requestNo}` });

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <Link href="/laboratory" className="text-sm font-semibold text-brand-text hover:underline">Back to laboratory</Link>
      {sp.done && DONE[sp.done] ? <p role="status" className="rounded-xl bg-success-soft px-4 py-3 text-sm text-success">{DONE[sp.done]}</p> : null}

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm text-muted">{request.requestNo}</span>
            <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[request.status] ?? ''}`}>{LAB_STATUSES[request.status as keyof typeof LAB_STATUSES] ?? request.status}</span>
            {request.priority === 'urgent' ? <span className="inline-flex items-center gap-1 rounded-full bg-danger-soft px-2.5 py-0.5 text-xs font-bold uppercase text-danger"><Zap className="h-3 w-3" aria-hidden="true" /> Urgent</span> : null}
          </p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight">{lab.patientName}</h1>
          <p className="mt-1 text-sm text-muted">{lab.groupLabel} · <span className="font-mono text-xs">{patient.clinicNo}</span> · requested by {lab.requester ?? 'unknown'} · {formatDateTime(request.requestedAt, timeZone)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {hasResults ? <Link href={`/laboratory/${request.id}/print`} className={buttonClass('secondary')}><Printer className="h-4 w-4" aria-hidden="true" /> Print result slip</Link> : null}
          {request.status === 'requested' && canResult ? (
            <form action={collectSample.bind(null, request.id)}>
              <Button type="submit" variant="secondary"><TestTubeDiagonal className="h-4 w-4" aria-hidden="true" /> Sample collected</Button>
            </form>
          ) : null}
        </div>
      </header>

      {request.status === 'cancelled' ? <p role="status" className="rounded-xl bg-warning-soft px-4 py-3 text-sm text-warning">Cancelled: {request.cancelledReason}</p> : null}

      <div className="grid gap-6 xl:grid-cols-[1fr_20rem]">
        <ResultsForm
          action={saveResults.bind(null, request.id)}
          canResult={canResult}
          items={lab.items.map(({ item, test, resulter }) => ({
            id: item.id,
            name: test.name,
            category: test.category,
            specimen: test.specimen,
            resultType: test.resultType,
            unit: test.unit,
            options: test.options,
            refLow: test.refLow,
            refHigh: test.refHigh,
            refText: test.refText,
            value: item.resultValue,
            comment: item.comment,
            flag: item.flag,
            resultedAt: item.resultedAt ? formatDateTime(item.resultedAt, timeZone) : null,
            resulter,
          }))}
        />

        <aside className="space-y-5">
          <section className="space-y-3 rounded-card bg-surface p-5 shadow-card">
            <h2 className="font-display text-base font-semibold">Request</h2>
            <dl className="space-y-3 text-sm">
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-muted">Clinical notes</dt><dd className="mt-0.5 whitespace-pre-line">{request.clinicalNotes || 'None given'}</dd></div>
              {request.visitId ? <div><dt className="text-xs font-semibold uppercase tracking-wide text-muted">Visit</dt><dd className="mt-0.5"><Link href={`/clinic/visits/${request.visitId}`} className="font-medium text-brand-text hover:underline">{lab.visitNo}</Link></dd></div> : null}
              {request.collectedAt ? <div><dt className="text-xs font-semibold uppercase tracking-wide text-muted">Sample collected</dt><dd className="mt-0.5">{formatDateTime(request.collectedAt, timeZone)} · {lab.collector}</dd></div> : null}
              {request.completedAt ? <div><dt className="text-xs font-semibold uppercase tracking-wide text-muted">Completed</dt><dd className="mt-0.5">{formatDateTime(request.completedAt, timeZone)}</dd></div> : null}
            </dl>
          </section>
          {request.status !== 'completed' && request.status !== 'cancelled' && (can(session, 'lab.request') || canResult) ? <CancelForm action={cancelLabRequest.bind(null, request.id)} /> : null}
        </aside>
      </div>
    </div>
  );
}
