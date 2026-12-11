import { Check, Hospital, Plus, X } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { buttonClass } from '@/components/ui/button';
import { inputClass } from '@/components/ui/field';
import { can, requirePermission } from '@/lib/auth/session';
import { parseReferralFilters, REFERRAL_STATUSES, statusTone, URGENCIES, urgencyTone } from '@/lib/domain/referrals/rules';
import { env } from '@/lib/env';
import { listReferrals } from '@/lib/referrals/queries';
import { getTerms } from '@/lib/terminology';
import { formatDateTime } from '@/lib/time';

export const metadata: Metadata = { title: 'Hospital referrals' };

const TONES = { success: 'bg-success-soft text-success', info: 'bg-info-soft text-info', warning: 'bg-warning-soft text-warning', danger: 'bg-danger-soft text-danger', muted: 'bg-surface-2 text-muted' } as const;

export default async function ReferralsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const session = await requirePermission('referrals.view');
  const terms = await getTerms(session.user.schoolId);
  if (!terms.features.referrals) notFound();
  const f = parseReferralFilters(await searchParams);
  const { rows, total, open, hospitalOptions, pageCount } = await listReferrals(session.user.schoolId, f, terms);
  const tz = env().CLINIC_TIMEZONE;
  const link = (page: number) => {
    const p = new URLSearchParams({ ...(f.status ? { status: f.status } : {}), ...(f.urgency ? { urgency: f.urgency } : {}), ...(f.hospital ? { hospital: String(f.hospital) } : {}), ...(f.q ? { q: f.q } : {}), ...(page > 1 ? { page: String(page) } : {}) });
    return `/referrals${p.size ? `?${p}` : ''}`;
  };
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Hospital referrals</h1>
          <p className="mt-1 text-sm text-muted">{terms.t('{Persons}')} referred, where they went and what happened. {open} still awaiting a hospital result.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/referrals/hospitals" className={buttonClass('secondary')}><Hospital className="h-4 w-4" aria-hidden="true" /> Hospital directory</Link>
          {can(session, 'referrals.manage') ? <Link href="/referrals/new" className={buttonClass('primary')}><Plus className="h-4 w-4" aria-hidden="true" /> New referral</Link> : null}
        </div>
      </div>
      <form method="get" className="grid gap-3 rounded-card bg-surface p-4 shadow-card sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr_auto]">
        <div><label htmlFor="q" className="mb-1 block text-xs font-medium text-muted">{terms.t('{Person}')} or number</label><input id="q" name="q" defaultValue={f.q} maxLength={80} className={inputClass} /></div>
        <div><label htmlFor="hospital" className="mb-1 block text-xs font-medium text-muted">Hospital</label><select id="hospital" name="hospital" defaultValue={f.hospital ?? ''} className={inputClass}><option value="">All</option>{hospitalOptions.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</select></div>
        <div><label htmlFor="status" className="mb-1 block text-xs font-medium text-muted">Status</label><select id="status" name="status" defaultValue={f.status} className={inputClass}><option value="">Any</option>{Object.entries(REFERRAL_STATUSES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
        <div><label htmlFor="urgency" className="mb-1 block text-xs font-medium text-muted">Urgency</label><select id="urgency" name="urgency" defaultValue={f.urgency} className={inputClass}><option value="">Any</option>{Object.entries(URGENCIES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
        <div className="flex items-end gap-2"><button type="submit" className={buttonClass('primary', 'h-11')}>Filter</button><Link href="/referrals" className={buttonClass('secondary', 'h-11')}>Clear</Link></div>
      </form>
      <div className="overflow-x-auto rounded-card bg-surface shadow-card">
        <table className="w-full min-w-[56rem] text-left text-sm">
          <caption className="sr-only">Hospital referrals, newest first. {total} in all.</caption>
          <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
            <tr>{['Referral', terms.t('{Person}'), 'Hospital', 'Reason', 'Urgency', 'Status', 'Parent told'].map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.id} className="transition hover:bg-surface-2">
                <td className="px-4 py-3"><Link href={`/referrals/${r.id}`} className="font-medium hover:text-brand-text">{r.referralNo}</Link><span className="block text-xs text-muted">{formatDateTime(r.referredAt, tz)}</span></td>
                <td className="px-4 py-3">{r.name}<span className="block text-xs text-muted">{r.group}</span></td>
                <td className="px-4 py-3">{r.hospital}</td>
                <td className="max-w-[16rem] truncate px-4 py-3 text-muted" title={r.reason}>{r.reason}</td>
                <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONES[urgencyTone(r.urgency)]}`}>{URGENCIES[r.urgency as keyof typeof URGENCIES] ?? r.urgency}</span></td>
                <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONES[statusTone(r.status)]}`}>{REFERRAL_STATUSES[r.status as keyof typeof REFERRAL_STATUSES] ?? r.status}</span></td>
                <td className="px-4 py-3">{r.parentNotified ? <><Check className="h-5 w-5 text-success" aria-hidden="true" /><span className="sr-only">Yes</span></> : <><X className="h-5 w-5 text-danger" aria-hidden="true" /><span className="sr-only">No</span></>}</td>
              </tr>
            ))}
            {rows.length === 0 ? <tr><td colSpan={7} className="px-4 py-12 text-center text-muted">No referrals found.</td></tr> : null}
          </tbody>
        </table>
      </div>
      {pageCount > 1 ? (
        <div className="flex items-center justify-end gap-2 text-sm text-muted">
          {f.page > 1 ? <Link href={link(f.page - 1)} className={buttonClass('secondary', 'h-9')}>Previous</Link> : null}
          <span>Page {f.page} of {pageCount}</span>
          {f.page < pageCount ? <Link href={link(f.page + 1)} className={buttonClass('secondary', 'h-9')}>Next</Link> : null}
        </div>
      ) : null}
    </div>
  );
}
