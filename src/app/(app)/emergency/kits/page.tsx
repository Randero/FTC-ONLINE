import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Icon } from '@/components/icon';
import { requirePermission } from '@/lib/auth/session';
import { checkIsOverdue } from '@/lib/domain/emergency/rules';
import { addKit } from '@/lib/emergency/actions';
import { listKits } from '@/lib/emergency/queries';
import { getTerms } from '@/lib/terminology';
import { formatDate, todayIso } from '@/lib/time';
import { KitAddForm } from '../_components/forms';

export const metadata: Metadata = { title: 'First-aid kits' };

export default async function KitsPage() {
  const session = await requirePermission('emergencies.manage');
  const terms = await getTerms(session.user.schoolId);
  if (!terms.features.emergency) notFound();
  const kits = await listKits(session.user.schoolId);
  const today = todayIso();
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">First-aid kits</h1>
        <p className="mt-1 text-sm text-muted">Boxes around the premises. Check contents and expiry dates, and record every restock.</p>
      </div>
      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {kits.map((k) => {
          const attention = k.short > 0 || k.expiring > 0;
          const stale = checkIsOverdue(k.lastCheckedOn, today);
          return (
            <li key={k.id}>
              <Link href={`/emergency/kits/${k.id}`} className="group block h-full rounded-card bg-surface p-5 shadow-card transition hover:-translate-y-0.5">
                <div className="flex items-start gap-3">
                  <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${attention ? 'bg-warning-soft text-warning' : 'bg-success-soft text-success'}`}><Icon name="briefcase-medical" className="h-5 w-5" /></span>
                  <div className="min-w-0 flex-1"><p className="font-semibold group-hover:text-brand-text">{k.name}</p><p className="truncate text-xs text-muted">{k.location}</p></div>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${attention ? 'bg-warning-soft text-warning' : 'bg-success-soft text-success'}`}>{attention ? 'Needs attention' : 'Complete'}</span>
                </div>
                <dl className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-xl bg-surface-2 py-2"><dt className="text-muted">Items</dt><dd className="text-base font-bold">{k.itemCount}</dd></div>
                  <div className={`rounded-xl py-2 ${k.short ? 'bg-warning-soft' : 'bg-surface-2'}`}><dt className="text-muted">Short</dt><dd className={`text-base font-bold ${k.short ? 'text-warning' : ''}`}>{k.short}</dd></div>
                  <div className={`rounded-xl py-2 ${k.expiring ? 'bg-danger-soft' : 'bg-surface-2'}`}><dt className="text-muted">Expiring</dt><dd className={`text-base font-bold ${k.expiring ? 'text-danger' : ''}`}>{k.expiring}</dd></div>
                </dl>
                <p className={`mt-3 text-xs ${stale ? 'font-semibold text-warning' : 'text-muted'}`}>{k.lastCheckedOn ? `Checked ${formatDate(k.lastCheckedOn)}` : 'Never checked'} · {k.custodian ?? 'No custodian'}</p>
              </Link>
            </li>
          );
        })}
      </ul>
      {kits.length === 0 ? <p className="rounded-card bg-surface px-5 py-10 text-center text-sm text-muted shadow-card">No first-aid kits yet.</p> : null}
      <details className="rounded-card bg-surface p-5 shadow-card">
        <summary className="cursor-pointer font-display text-base font-semibold">Add a first-aid kit</summary>
        <div className="mt-4 max-w-md"><KitAddForm action={addKit} /></div>
      </details>
    </div>
  );
}
