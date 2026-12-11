import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requirePermission } from '@/lib/auth/session';
import { hoursAdmitted, isLongStay, lengthLabel } from '@/lib/domain/sickbay/rules';
import { noticeScope } from '@/lib/domain/notices/rules';
import { env } from '@/lib/env';
import { scopeName } from '@/lib/notices/queries';
import { sickBayStatus } from '@/lib/sickbay/queries';
import { getSettings } from '@/lib/settings';
import { getTerms } from '@/lib/terminology';
import { formatDateTime } from '@/lib/time';

export const metadata: Metadata = { title: 'Who is in the sick bay' };

/** The short list for teachers and house masters: who is in, where, and since when. Nothing clinical. */
export default async function StatusPage() {
  const session = await requirePermission('sickbay.status', 'sickbay.manage');
  const schoolId = session.user.schoolId;
  const [terms, settings] = await Promise.all([getTerms(schoolId), getSettings(schoolId)]);
  if (!terms.features.sickBay) notFound();
  const scope = noticeScope(session.user);
  const [rows, name] = await Promise.all([sickBayStatus(schoolId, scope, terms), scopeName(scope)]);
  const tz = env().CLINIC_TIMEZONE;
  const now = new Date();
  const alert = Number(settings.sickbay_alert_hours) || 24;
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Who is in the {terms.one('sickbay').toLowerCase()}</h1>
        <p className="mt-1 text-sm text-muted">{name ? `From ${name}. ` : ''}Only who is in and since when is shown, never why.</p>
      </div>
      <div className="rounded-card bg-surface shadow-card">
        {rows.length === 0 ? <p className="px-5 py-12 text-center text-sm text-muted">No one from your list is in the {terms.one('sickbay').toLowerCase()} now.</p> : (
          <ul className="divide-y divide-line">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-4">
                <div><p className="font-medium">{r.name}</p><p className="text-xs text-muted">{r.group}</p></div>
                <p className="text-sm text-muted">{r.bed ? `${r.ward} · ${r.bed} · ` : ''}since {formatDateTime(r.admittedAt, tz)} ({lengthLabel(hoursAdmitted(r.admittedAt, null, now))})</p>
                {isLongStay('admitted', r.admittedAt, alert, now) ? <span className="rounded-full bg-warning-soft px-2.5 py-0.5 text-xs font-semibold text-warning">Long stay</span> : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
