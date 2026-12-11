import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { recordAudit } from '@/lib/audit';
import { requirePermission } from '@/lib/auth/session';
import { isExpired, isExpiringSoon, isShort } from '@/lib/domain/emergency/rules';
import { checkKit, updateKit } from '@/lib/emergency/actions';
import { getKit } from '@/lib/emergency/queries';
import { getTerms } from '@/lib/terminology';
import { formatDate, todayIso } from '@/lib/time';
import { KitCheckForm, KitDetailsForm } from '../../_components/forms';

export const metadata: Metadata = { title: 'First-aid kit' };

export default async function KitPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ done?: string }> }) {
  const session = await requirePermission('emergencies.manage');
  const schoolId = session.user.schoolId;
  const [{ id: raw }, { done }, terms] = await Promise.all([params, searchParams, getTerms(schoolId)]);
  if (!terms.features.emergency) notFound();
  const id = Number.parseInt(raw, 10);
  if (!Number.isInteger(id) || id < 1) notFound();
  const kit = await getKit(schoolId, id);
  if (!kit) notFound();
  await recordAudit({ event: 'view', schoolId, userId: session.user.id, userName: session.user.name, type: 'first_aid_kits', id: kit.id, description: `Opened first-aid kit ${kit.name}` });
  const today = todayIso();
  const rows = kit.items.map((i) => ({ id: i.id, name: i.name, expected: i.expectedQty, current: i.currentQty, expiresOn: i.expiresOn ?? '', short: isShort(i), flag: isExpired(i, today) ? ('expired' as const) : isExpiringSoon(i, today) ? ('soon' as const) : null }));
  return (
    <div className="space-y-5">
      <Link href="/emergency/kits" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> All kits</Link>
      {done === 'added' ? <p role="status" className="rounded-xl bg-success-soft px-4 py-3 text-sm text-success">Kit added with a standard list of contents. Edit the list to match the box.</p> : null}
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">{kit.name}</h1>
        <p className="mt-1 text-sm text-muted">{kit.location}{kit.custodian ? ` · ${kit.custodian}` : ''}</p>
      </div>
      <div className="grid gap-5 xl:grid-cols-[1.7fr_1fr]">
        <section aria-labelledby="check" className="rounded-card bg-surface shadow-card">
          <div className="border-b border-line px-5 py-4">
            <h2 id="check" className="font-display text-lg font-semibold">Check and restock</h2>
            <p className="text-sm text-muted">Enter what is in the box now and the earliest expiry date. Saving records a check.</p>
          </div>
          <KitCheckForm action={checkKit.bind(null, kit.id)} rows={rows} />
        </section>
        <div className="space-y-5">
          <section aria-labelledby="details" className="rounded-card bg-surface p-5 shadow-card">
            <h2 id="details" className="mb-3 font-display text-lg font-semibold">Details</h2>
            <KitDetailsForm action={updateKit.bind(null, kit.id)} initial={{ name: kit.name, location: kit.location, custodian: kit.custodian ?? '' }} />
          </section>
          <section aria-labelledby="history" className="rounded-card bg-surface p-5 shadow-card">
            <h2 id="history" className="mb-3 font-display text-lg font-semibold">Check history</h2>
            {kit.restocks.length === 0 ? <p className="text-sm text-muted">Never checked.</p> : null}
            {kit.restocks.map((r) => (
              <div key={r.id} className="mb-2 border-b border-line pb-2 text-sm last:border-0">
                <p className="font-medium">{formatDate(r.restockedOn)} <span className="font-normal text-muted">· {r.by ?? 'unknown'}</span></p>
                {r.notes ? <p className="whitespace-pre-line text-xs text-muted">{r.notes}</p> : null}
              </div>
            ))}
          </section>
        </div>
      </div>
    </div>
  );
}
