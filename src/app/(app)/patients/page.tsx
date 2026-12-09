import type { Metadata } from 'next';
import Link from 'next/link';
import { Plus, TriangleAlert } from 'lucide-react';
import { buttonClass } from '@/components/ui/button';
import { inputClass } from '@/components/ui/field';
import { can, requirePermission } from '@/lib/auth/session';
import { ageLabel, archiveLabel, groupLabelFor, registerName } from '@/lib/domain/patients/rules';
import { getPatientLookups, listPatients, parseFilters, patientTotals, type PatientFilters } from '@/lib/patients/queries';
import { getTerms } from '@/lib/terminology';
import { todayIso } from '@/lib/time';

export const metadata: Metadata = { title: 'All patients' };

/** The current filters as an address-bar string, with some values changed. */
function href(f: PatientFilters, change: Partial<Record<string, string | number | undefined>> = {}): string {
  const base: Record<string, string | number | boolean | undefined> = {
    q: f.q, class: f.class, arm: f.arm, house: f.house, hostel: f.hostel, gender: f.gender, residence: f.residence, type: f.type,
    status: f.status === 'active' ? undefined : f.status, alert: f.alert ? 1 : undefined, page: f.page > 1 ? f.page : undefined,
  };
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...base, ...change })) if (v !== undefined && v !== '' && v !== false) params.set(k, String(v));
  const s = params.toString();
  return s ? `/patients?${s}` : '/patients';
}

export default async function PatientsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requirePermission('patients.view');
  const filters = parseFilters(await searchParams);
  const schoolId = session.user.schoolId;
  const [{ rows, total, pageCount }, totals, lookups, terms] = await Promise.all([listPatients(schoolId, filters), patientTotals(schoolId), getPatientLookups(schoolId), getTerms(schoolId)]);
  const f = terms.features;
  const groupHeading = [f.groups ? terms.one('group') : null, f.subgroups ? terms.one('subgroup') : null].filter(Boolean).join(' / ');
  const columns = 4 + (groupHeading ? 1 : 0) + (f.boarding ? 1 : 0);
  const today = todayIso();
  const canMedical = can(session, 'patients.medical');
  const tabs: { key: PatientFilters['status']; label: string; n?: number }[] = [
    { key: 'active', label: 'Active', n: totals.active },
    { key: 'archived', label: 'Archived', n: totals.archived },
    { key: 'all', label: 'All' },
  ];
  const select = (name: string, label: string, options: readonly { id: number | string; name: string }[], current: unknown) => (
    <select name={name} aria-label={label} defaultValue={current === undefined ? '' : String(current)} className={`${inputClass} h-10`}>
      <option value="">{label}</option>
      {options.map((o) => (
        <option key={o.id} value={o.id}>
          {o.name}
        </option>
      ))}
    </select>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">All patients</h1>
          <p className="mt-1 text-sm text-muted">
            {totals.active} active{canMedical && totals.alerts ? ` · ${totals.alerts} with a health alert` : ''}
          </p>
        </div>
        {can(session, 'patients.create') ? (
          <Link href="/patients/new" className={buttonClass('primary')}>
            <Plus className="h-4 w-4" aria-hidden="true" /> Register a patient
          </Link>
        ) : null}
      </div>

      <nav aria-label="Register" className="flex gap-1 border-b border-line">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={href(filters, { status: t.key === 'active' ? undefined : t.key, page: undefined })}
            aria-current={filters.status === t.key ? 'page' : undefined}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium transition ${filters.status === t.key ? 'border-brand-500 text-brand-text' : 'border-transparent text-muted hover:text-ink'}`}
          >
            {t.label}
            {t.n !== undefined ? <span className="ml-1.5 text-xs text-subtle">{t.n}</span> : null}
          </Link>
        ))}
      </nav>

      <form method="get" className="grid gap-2 rounded-card bg-surface p-4 shadow-card sm:grid-cols-2 lg:grid-cols-4">
        {filters.status !== 'active' ? <input type="hidden" name="status" value={filters.status} /> : null}
        <input type="search" name="q" defaultValue={filters.q} placeholder={terms.t('Search name, clinic or {idNumber}')} aria-label="Search" className={`${inputClass} h-10 sm:col-span-2`} />
        {f.groups ? select('class', terms.t('Any {group}'), lookups.classes, filters.class) : null}
        {f.subgroups ? select('arm', terms.t('Any {subgroup}'), lookups.arms, filters.arm) : null}
        {f.houses ? select('house', terms.t('Any {house}'), lookups.houses, filters.house) : null}
        {f.boarding ? select('hostel', terms.t('Any {hostel}'), lookups.hostels, filters.hostel) : null}
        {select('gender', 'Any gender', [{ id: 'male', name: 'Male' }, { id: 'female', name: 'Female' }], filters.gender)}
        {f.boarding ? select('residence', 'Boarding or day', [{ id: 'boarding', name: 'Boarding' }, { id: 'day', name: 'Day' }], filters.residence) : null}
        {f.staffRecords ? select('type', terms.t('{Persons} and {staffMembers}'), [{ id: 'student', name: terms.many('person') }, { id: 'staff', name: terms.many('staffMember') }], filters.type) : null}
        {canMedical ? (
          <label className="flex items-center gap-2 text-sm text-muted">
            <input type="checkbox" name="alert" value="1" defaultChecked={filters.alert} className="h-4 w-4 accent-brand-500" /> Health alert only
          </label>
        ) : null}
        <div className="flex gap-2 sm:col-span-2 lg:col-span-4 lg:justify-end">
          <button type="submit" className={buttonClass('primary', 'h-10')}>
            Search
          </button>
          <Link href="/patients" className={buttonClass('secondary', 'h-10')}>
            Clear
          </Link>
        </div>
      </form>

      <div className="overflow-x-auto rounded-card bg-surface shadow-card">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <caption className="sr-only">Patients</caption>
          <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Name</th>
              <th scope="col" className="px-4 py-3 font-semibold">Clinic no.</th>
              {groupHeading ? <th scope="col" className="px-4 py-3 font-semibold">{groupHeading}</th> : null}
              <th scope="col" className="px-4 py-3 font-semibold">Age</th>
              {f.boarding ? <th scope="col" className="px-4 py-3 font-semibold">Residence</th> : null}
              <th scope="col" className="px-4 py-3 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((p) => (
              <tr key={p.id} className="transition hover:bg-surface-2">
                <td className="px-4 py-3">
                  <Link href={`/patients/${p.id}`} className="font-medium text-ink hover:text-brand-text">
                    {registerName(p)}
                  </Link>
                  {canMedical && p.hasAlert ? (
                    <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-danger-soft px-2 py-0.5 text-xs font-medium text-danger">
                      <TriangleAlert className="h-3 w-3" aria-hidden="true" /> Alert
                    </span>
                  ) : null}
                </td>
                <td className="px-4 py-3 font-mono text-xs text-muted">{p.clinicNo}</td>
                {groupHeading ? <td className="px-4 py-3">{groupLabelFor(terms, p)}</td> : null}
                <td className="px-4 py-3">{ageLabel(p.dateOfBirth, today)}</td>
                {f.boarding ? <td className="px-4 py-3 capitalize">{p.residence}</td> : null}
                <td className="px-4 py-3 text-muted">{p.status === 'active' ? 'Active' : archiveLabel(terms, p.status)}</td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={columns} className="px-4 py-12 text-center text-muted">
                  No patients match. {filters.q || filters.class ? 'Try fewer filters.' : ''}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-sm text-muted">
        <p>
          {total} {total === 1 ? 'patient' : 'patients'}
        </p>
        {pageCount > 1 ? (
          <div className="flex items-center gap-2">
            {filters.page > 1 ? (
              <Link href={href(filters, { page: filters.page - 1 })} className={buttonClass('secondary', 'h-9')}>
                Previous
              </Link>
            ) : null}
            <span>
              Page {filters.page} of {pageCount}
            </span>
            {filters.page < pageCount ? (
              <Link href={href(filters, { page: filters.page + 1 })} className={buttonClass('secondary', 'h-9')}>
                Next
              </Link>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
