import type { Metadata } from 'next';
import { AuditFilterBar, AuditTable, Pager } from '@/components/audit-table';
import { listAudit } from '@/lib/audit/queries';
import { requireSession } from '@/lib/auth/session';
import { auditQuery, parseAuditFilters } from '@/lib/domain/audit/rules';
import { env } from '@/lib/env';

export const metadata: Metadata = { title: 'My activity' };

/** Each person's own trail. The scope is the signed-in user, never taken from the address. */
export default async function MyActivityPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const session = await requireSession();
  const filters = { ...parseAuditFilters(await searchParams), userId: null };
  const tz = env().CLINIC_TIMEZONE;
  const { rows, total, pageCount } = await listAudit({ schoolId: session.user.schoolId, userId: session.user.id }, filters, tz);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">My activity</h1>
        <p className="mt-1 text-sm text-muted">What you have done in the system: sign-ins, records you opened, added or changed. Only you and the administrator can see this. {total} {total === 1 ? 'entry' : 'entries'}.</p>
      </div>
      <AuditFilterBar action="/account/activity" filters={filters} />
      <AuditTable rows={rows} timeZone={tz} showUser={false} />
      <Pager page={filters.page} pageCount={pageCount} href={(p) => `/account/activity${auditQuery(filters, { page: p > 1 ? p : null })}`} />
    </div>
  );
}
