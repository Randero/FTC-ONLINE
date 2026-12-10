import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { AuditFilterBar, AuditTable, Pager } from '@/components/audit-table';
import { listAudit, staffName } from '@/lib/audit/queries';
import { requirePermission } from '@/lib/auth/session';
import { recordAudit } from '@/lib/audit';
import { auditQuery, parseAuditFilters } from '@/lib/domain/audit/rules';
import { env } from '@/lib/env';
import { formatDateTime } from '@/lib/time';

export const metadata: Metadata = { title: 'Staff activity' };

export default async function StaffActivityPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const session = await requirePermission('audit.view');
  const id = Number.parseInt((await params).id, 10);
  if (!Number.isInteger(id) || id < 1) notFound();
  const person = await staffName(session.user.schoolId, id);
  if (!person) notFound();
  const filters = { ...parseAuditFilters(await searchParams), userId: id };
  const tz = env().CLINIC_TIMEZONE;
  const { rows, total, pageCount } = await listAudit({ schoolId: session.user.schoolId, userId: id }, filters, tz);
  // looking at someone else's trail is itself recorded
  if (filters.page === 1 && id !== session.user.id) {
    await recordAudit({ event: 'view', schoolId: session.user.schoolId, userId: session.user.id, userName: session.user.name, type: 'audit_logs', description: `Reviewed the activity of ${person.name}` });
  }
  const base = `/admin/audit/user/${id}`;

  return (
    <div className="space-y-5">
      <Link href="/admin/audit" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to the audit log</Link>
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">{person.name}</h1>
        <p className="mt-1 text-sm text-muted">
          {person.role ?? 'No role'} · {person.lastLoginAt ? `last signed in ${formatDateTime(person.lastLoginAt, tz)}` : 'has not signed in yet'} · {total} {total === 1 ? 'entry' : 'entries'}
        </p>
      </div>
      <AuditFilterBar action={base} filters={filters} />
      <AuditTable rows={rows} timeZone={tz} showUser={false} detailHref={(entry) => `/admin/audit/${entry}`} />
      <Pager page={filters.page} pageCount={pageCount} href={(p) => `${base}${auditQuery(filters, { user: null, page: p > 1 ? p : null })}`} />
    </div>
  );
}
