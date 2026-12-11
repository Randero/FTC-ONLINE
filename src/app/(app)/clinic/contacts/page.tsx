import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { buttonClass } from '@/components/ui/button';
import { inputClass } from '@/components/ui/field';
import { requirePermission } from '@/lib/auth/session';
import { CONTACT_METHODS, parseContactFilters } from '@/lib/domain/incidents/rules';
import { env } from '@/lib/env';
import { logContact } from '@/lib/incidents/actions';
import { guardiansOf, listContacts } from '@/lib/incidents/queries';
import { pickerPayload } from '@/lib/patients/picker';
import { getTerms } from '@/lib/terminology';
import { clinicNowLocal, formatDateTime } from '@/lib/time';
import { ContactForm } from './contact-form';

export const metadata: Metadata = { title: 'Guardian contact log' };

export default async function ContactsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const session = await requirePermission('contacts.manage');
  const terms = await getTerms(session.user.schoolId);
  if (!terms.features.contactLog) notFound();
  const sp = await searchParams;
  const f = parseContactFilters(sp);
  const patientId = Number(sp.patient);
  const [{ rows, total, pageCount }, prefill] = await Promise.all([listContacts(session.user.schoolId, f), pickerPayload(session, terms, patientId)]);
  const guardians = prefill ? await guardiansOf(prefill.id) : [];
  const tz = env().CLINIC_TIMEZONE;
  const link = (page: number) => {
    const p = new URLSearchParams({ ...(f.method ? { method: f.method } : {}), ...(f.q ? { q: f.q } : {}), ...(page > 1 ? { page: String(page) } : {}) });
    return `/clinic/contacts${p.size ? `?${p}` : ''}`;
  };
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">{terms.one('guardian')} contact log</h1>
        <p className="mt-1 text-sm text-muted">Every time the clinic reached a {terms.one('guardian').toLowerCase()}: call, message or in person. {total} logged.</p>
      </div>
      <section aria-labelledby="log-title" className="space-y-3 rounded-card bg-surface p-6 shadow-card">
        <h2 id="log-title" className="font-display text-lg font-semibold">Log a contact</h2>
        <ContactForm action={logContact} prefill={prefill} guardians={guardians} nowLocal={clinicNowLocal()} one={terms.one('guardian')} />
      </section>
      <form method="get" className="flex flex-wrap items-end gap-3 rounded-card bg-surface p-4 shadow-card">
        <div className="min-w-56 flex-1"><label htmlFor="q" className="mb-1 block text-xs font-medium text-muted">Patient</label><input id="q" name="q" defaultValue={f.q} maxLength={80} placeholder="Name or clinic number" className={inputClass} /></div>
        <div><label htmlFor="method" className="mb-1 block text-xs font-medium text-muted">How</label><select id="method" name="method" defaultValue={f.method} className={inputClass}><option value="">All</option>{Object.entries(CONTACT_METHODS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
        <button type="submit" className={buttonClass('primary', 'h-11')}>Show</button>
        <Link href="/clinic/contacts" className={buttonClass('secondary', 'h-11')}>Clear</Link>
      </form>
      <div className="overflow-x-auto rounded-card bg-surface shadow-card">
        <table className="w-full min-w-[44rem] text-left text-sm">
          <caption className="sr-only">Contacts</caption>
          <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">When</th>
              <th scope="col" className="px-4 py-3 font-semibold">Patient</th>
              <th scope="col" className="px-4 py-3 font-semibold">Reached</th>
              <th scope="col" className="px-4 py-3 font-semibold">How</th>
              <th scope="col" className="px-4 py-3 font-semibold">About</th>
              <th scope="col" className="px-4 py-3 font-semibold">By</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.id} className="align-top transition hover:bg-surface-2">
                <td className="whitespace-nowrap px-4 py-3 text-muted">{formatDateTime(r.contactedAt, tz)}</td>
                <td className="px-4 py-3"><Link href={`/patients/${r.patientId}`} className="font-medium hover:text-brand-text">{r.patientName}</Link><span className="block text-xs text-muted">{r.clinicNo}</span></td>
                <td className="px-4 py-3 text-muted">{r.guardian ?? '–'}</td>
                <td className="px-4 py-3">{CONTACT_METHODS[r.method as keyof typeof CONTACT_METHODS] ?? r.method}</td>
                <td className="max-w-[18rem] px-4 py-3 text-muted">{r.purpose ?? '–'}{r.outcome ? <span className="block text-xs">Outcome: {r.outcome}</span> : null}</td>
                <td className="px-4 py-3 text-muted">{r.by ?? '–'}</td>
              </tr>
            ))}
            {rows.length === 0 ? <tr><td colSpan={6} className="px-4 py-12 text-center text-muted">Nothing logged yet.</td></tr> : null}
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
