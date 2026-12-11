import { Mail, MapPin, Phone } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { buttonClass } from '@/components/ui/button';
import { inputClass } from '@/components/ui/field';
import { can, requirePermission } from '@/lib/auth/session';
import { HOSPITAL_TYPES, parseHospitalFilters } from '@/lib/domain/referrals/rules';
import { addHospital, removeHospital, updateHospital } from '@/lib/referrals/actions';
import { listHospitals } from '@/lib/referrals/queries';
import { getTerms } from '@/lib/terminology';
import { HospitalForm, RemoveHospital } from '../_components/forms';

export const metadata: Metadata = { title: 'Hospital directory' };

export default async function HospitalsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const session = await requirePermission('referrals.view');
  const terms = await getTerms(session.user.schoolId);
  if (!terms.features.referrals) notFound();
  const f = parseHospitalFilters(await searchParams);
  const rows = await listHospitals(session.user.schoolId, f);
  const manage = can(session, 'referrals.manage');
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Hospital directory</h1>
        <p className="mt-1 text-sm text-muted">Nearby hospitals, clinics, specialists and laboratories, nearest first. <Link href="/referrals" className="text-brand-text hover:underline">See the referrals</Link>.</p>
      </div>
      <form method="get" className="grid gap-3 rounded-card bg-surface p-4 shadow-card sm:grid-cols-[2fr_1fr_auto]">
        <div><label htmlFor="q" className="mb-1 block text-xs font-medium text-muted">Name or specialty</label><input id="q" name="q" defaultValue={f.q} maxLength={80} className={inputClass} /></div>
        <div><label htmlFor="type" className="mb-1 block text-xs font-medium text-muted">Type</label><select id="type" name="type" defaultValue={f.type} className={inputClass}><option value="">All</option>{Object.entries(HOSPITAL_TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
        <div className="flex items-end gap-2"><button type="submit" className={buttonClass('primary', 'h-11')}>Show</button><Link href="/referrals/hospitals" className={buttonClass('secondary', 'h-11')}>Clear</Link></div>
      </form>

      {manage ? (
        <details className="rounded-card bg-surface p-5 shadow-card">
          <summary className="cursor-pointer font-display text-base font-semibold">Add to the directory</summary>
          <div className="mt-4"><HospitalForm action={addHospital} /></div>
        </details>
      ) : null}

      {rows.length === 0 ? <p className="rounded-card bg-surface px-5 py-12 text-center text-sm text-muted shadow-card">No entries found.</p> : null}
      <ul className="grid gap-4 lg:grid-cols-2">
        {rows.map((h) => (
          <li key={h.id} className={`space-y-3 rounded-card bg-surface p-5 shadow-card ${h.isActive ? '' : 'opacity-70'}`}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-semibold">{h.name}</h2>
                <p className="text-xs text-muted">{HOSPITAL_TYPES[h.type as keyof typeof HOSPITAL_TYPES] ?? h.type}{h.distanceKm ? ` · ${h.distanceKm} km away` : ''}{h.specialties ? ` · ${h.specialties}` : ''}</p>
              </div>
              <p className="text-xs text-muted">{h.isActive ? '' : 'Hidden · '}{h.referrals} {h.referrals === 1 ? 'referral' : 'referrals'}</p>
            </div>
            <ul className="space-y-1 text-sm text-muted">
              {h.address ? <li className="flex gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {h.address}</li> : null}
              {h.phone || h.altPhone ? <li className="flex gap-2"><Phone className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {[h.phone, h.altPhone].filter(Boolean).join(' · ')}{h.contactPerson ? ` (${h.contactPerson})` : ''}</li> : null}
              {h.email ? <li className="flex gap-2"><Mail className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {h.email}</li> : null}
            </ul>
            {manage ? (
              <details>
                <summary className="cursor-pointer text-sm font-medium text-brand-text">Edit</summary>
                <div className="mt-3 space-y-3">
                  <HospitalForm
                    editing
                    idPrefix={`h${h.id}-`}
                    action={updateHospital.bind(null, h.id)}
                    initial={{ name: h.name, type: h.type, specialties: h.specialties ?? '', address: h.address ?? '', phone: h.phone ?? '', altPhone: h.altPhone ?? '', email: h.email ?? '', contactPerson: h.contactPerson ?? '', distanceKm: h.distanceKm ?? '', isActive: h.isActive }}
                  />
                  <RemoveHospital run={removeHospital.bind(null, h.id)} name={h.name} />
                </div>
              </details>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
