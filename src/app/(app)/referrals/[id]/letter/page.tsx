import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PrintButton } from '@/components/print-button';
import { recordAudit } from '@/lib/audit';
import { requirePermission } from '@/lib/auth/session';
import { getBranding } from '@/lib/branding';
import { ageLabel } from '@/lib/domain/patients/rules';
import { TRANSPORTS, URGENCIES } from '@/lib/domain/referrals/rules';
import { getReferral } from '@/lib/referrals/queries';
import { formatDate, formatDateTime, todayIso } from '@/lib/time';

export const metadata: Metadata = { title: 'Referral letter' };

export default async function ReferralLetterPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePermission('referrals.view');
  const brand = await getBranding();
  if (!brand.terms.features.referrals) notFound();
  const id = Number.parseInt((await params).id, 10);
  if (!Number.isInteger(id) || id < 1) notFound();
  const r = await getReferral(session.user.schoolId, id, brand.terms);
  if (!r) notFound();
  await recordAudit({ event: 'print', schoolId: session.user.schoolId, userId: session.user.id, userName: session.user.name, type: 'referrals', id: r.id, patientId: r.patient.id, description: `Printed referral letter ${r.referralNo}` });
  const tz = process.env.CLINIC_TIMEZONE || 'Africa/Lagos';
  const p = r.patient;
  const details: [string, string][] = [
    ['Date of birth', p.dateOfBirth ? formatDate(p.dateOfBirth) : '–'],
    ['Blood group / genotype', `${p.bloodGroup ?? '–'} / ${p.genotype ?? '–'}`],
    ['Weight', p.weightKg ? `${p.weightKg} kg` : '–'],
    ['Chronic conditions', r.conditions.map((c) => c.name).join(', ') || 'None recorded'],
  ];
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-center justify-between gap-3 print:hidden">
        <Link href={`/referrals/${r.id}`} className="text-sm font-semibold text-brand-text hover:underline">Back to the referral</Link>
        <PrintButton />
      </div>
      <article className="rounded-card bg-white p-8 text-sm text-slate-900 shadow-card print:rounded-none print:p-0 print:shadow-none">
        <header className="border-b-2 border-slate-800 pb-4 text-center">
          <p className="font-serif text-xl font-semibold">{brand.organisationName}</p>
          {brand.address ? <p className="text-xs text-slate-600">{brand.address}</p> : null}
          <h1 className="mt-3 text-lg font-bold uppercase tracking-widest">Referral Letter</h1>
          <p className="text-xs text-slate-600">Urgency: {URGENCIES[r.urgency as keyof typeof URGENCIES] ?? r.urgency} · {r.referralNo} · {formatDateTime(r.referredAt, tz)}</p>
        </header>

        <div className="mt-5"><p className="font-semibold">The Medical Director / Doctor on duty</p><p>{r.hospital.name}</p>{r.hospital.address ? <p className="text-slate-600">{r.hospital.address}</p> : null}</div>
        <p className="mt-5">Dear Doctor,</p>
        <h2 className="mt-3 text-base font-extrabold uppercase tracking-wide">Re: {p.name}, {p.dateOfBirth ? ageLabel(p.dateOfBirth, todayIso()) : ''} {p.gender ?? ''}, {p.group}</h2>
        <p className="mb-4 mt-2 leading-relaxed">Kindly see and manage the above-named {brand.terms.t('{person}')}, referred from our clinic.</p>

        <table className="mb-5 w-full border border-slate-300">
          <tbody>
            {details.map(([k, v]) => <tr key={k} className="border-b border-slate-200"><th scope="row" className="w-44 bg-slate-50 px-3 py-2 text-left font-semibold text-slate-600">{k}</th><td className="px-3 py-2">{v}</td></tr>)}
            <tr><th scope="row" className="bg-slate-50 px-3 py-2 text-left font-semibold text-slate-600">Known allergies</th><td className={`px-3 py-2 font-semibold ${r.allergies.length ? 'text-red-700' : ''}`}>{r.allergies.map((a) => `${a.allergen} (${a.severity})`).join(', ') || 'None known'}</td></tr>
          </tbody>
        </table>

        {([['Reason for referral', r.reason], ['Clinical findings', r.findings], ['Treatment given at the clinic', r.treatmentGiven]] as const).map(([k, v]) => (
          <div key={k} className="mb-4"><h3 className="mb-1 text-xs font-bold uppercase tracking-wider text-slate-500">{k}</h3><p className="whitespace-pre-line leading-relaxed">{v || 'Not recorded'}</p></div>
        ))}

        <h3 className="mb-1 text-xs font-bold uppercase tracking-wider text-slate-500">Escort and parent contact</h3>
        <p>Accompanied by: <b>{r.escort ?? r.escortName ?? 'Not recorded'}</b>{r.transport ? ` by ${(TRANSPORTS[r.transport as keyof typeof TRANSPORTS] ?? r.transport).toLowerCase()}` : ''}</p>
        {r.guardians.map((g) => <p key={g.id}>Guardian: <b>{g.name}</b>{g.relationship ? ` (${g.relationship})` : ''} {g.phone ?? ''}</p>)}
        <p className="mb-4">Parent informed: <b>{r.parentNotified ? `Yes${r.parentNotifiedAt ? `, ${formatDateTime(r.parentNotifiedAt, tz)}` : ''}` : 'Not yet'}</b></p>

        <p className="mb-10 leading-relaxed">Please send back a report with your diagnosis, treatment and any follow-up needed. Thank you.</p>
        <div className="grid grid-cols-2 gap-10 text-xs text-slate-600">
          <div className="border-t border-slate-400 pt-2"><b className="text-slate-900">{r.referrer ?? ''}</b><br />{brand.organisationName}<br />Signature and stamp</div>
          <div className="border-t border-slate-400 pt-2">Receiving doctor: name, signature, date</div>
        </div>
      </article>
    </div>
  );
}
