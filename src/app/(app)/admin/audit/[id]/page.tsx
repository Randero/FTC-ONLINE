import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getAuditEntry } from '@/lib/audit/queries';
import { requirePermission } from '@/lib/auth/session';
import { auditEventLabel, auditSubject, describeChanges } from '@/lib/domain/audit/rules';
import { env } from '@/lib/env';
import { formatDateTime } from '@/lib/time';

export const metadata: Metadata = { title: 'Audit entry' };

export default async function AuditEntryPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePermission('audit.view');
  const id = Number.parseInt((await params).id, 10);
  if (!Number.isInteger(id) || id < 1) notFound();
  const e = await getAuditEntry({ schoolId: session.user.schoolId }, id);
  if (!e) notFound();
  const tz = env().CLINIC_TIMEZONE;
  const changes = describeChanges(e.oldValues, e.newValues);
  const rows: [string, React.ReactNode][] = [
    ['When', formatDateTime(e.at, tz)],
    ['Who', e.userId ? <Link href={`/admin/audit/user/${e.userId}`} className="text-brand-text hover:underline">{e.userName ?? `User ${e.userId}`}</Link> : (e.userName ?? 'Not signed in')],
    ['Action', auditEventLabel(e.event)],
    ['Record', e.type ? `${auditSubject(e.type)}${e.recordId ? ` #${e.recordId}` : ''}` : '–'],
    ['Patient', e.patientId ? <Link href={`/patients/${e.patientId}`} className="text-brand-text hover:underline">Open the patient record</Link> : '–'],
    ['Computer', e.computer ?? '–'],
    ['Network address', e.ip ?? '–'],
    ['Page', e.url ?? '–'],
  ];

  return (
    <div className="max-w-3xl space-y-5">
      <Link href="/admin/audit" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to the audit log</Link>
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">{e.description ?? auditEventLabel(e.event)}</h1>
        <p className="mt-1 text-sm text-muted">Entry {e.id}. Audit entries cannot be changed.</p>
      </div>
      <dl className="divide-y divide-line rounded-card bg-surface shadow-card">
        {rows.map(([label, value]) => (
          <div key={label} className="grid gap-1 px-5 py-3 text-sm sm:grid-cols-[10rem_1fr]">
            <dt className="text-muted">{label}</dt>
            <dd className="break-words">{value}</dd>
          </div>
        ))}
      </dl>
      {changes.length > 0 ? (
        <section aria-labelledby="changes-title" className="space-y-2">
          <h2 id="changes-title" className="font-display text-lg font-semibold">What changed</h2>
          <div className="overflow-x-auto rounded-card bg-surface shadow-card">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Field</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Before</th>
                  <th scope="col" className="px-4 py-3 font-semibold">After</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {changes.map((c) => (
                  <tr key={c.field}>
                    <td className="px-4 py-2.5 font-medium">{c.field}</td>
                    <td className="break-words px-4 py-2.5 text-muted">{c.before}</td>
                    <td className="break-words px-4 py-2.5">{c.after}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
