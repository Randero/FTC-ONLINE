import { asc, eq, and } from 'drizzle-orm';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requirePermission } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { beds, wards } from '@/lib/db/schema';
import { WARD_GENDERS } from '@/lib/domain/sickbay/rules';
import { getTerms } from '@/lib/terminology';
import { addBed, addWard, closeWard, removeBed } from '@/lib/sickbay/ward-actions';
import { AddBedForm, AddWardForm, RunAction } from './ward-forms';

export const metadata: Metadata = { title: 'Wards and beds' };

export default async function WardsPage() {
  const session = await requirePermission('master.manage');
  const schoolId = session.user.schoolId;
  const terms = await getTerms(schoolId);
  if (!terms.features.sickBay) notFound();
  const [allWards, allBeds] = await Promise.all([
    db.select().from(wards).where(and(eq(wards.schoolId, schoolId), eq(wards.isActive, true))).orderBy(asc(wards.name)),
    db.select().from(beds).where(and(eq(beds.schoolId, schoolId), eq(beds.isActive, true))).orderBy(asc(beds.id)),
  ]);
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Wards and beds</h1>
        <p className="mt-1 text-sm text-muted">The rooms and beds the <Link href="/sick-bay" className="text-brand-text hover:underline">bed board</Link> is built from. A bed or ward in use is retired, never deleted, so past admissions stay correct.</p>
      </div>
      <section aria-labelledby="add-ward" className="space-y-3 rounded-card bg-surface p-5 shadow-card">
        <h2 id="add-ward" className="font-display text-base font-semibold">Add a ward</h2>
        <AddWardForm action={addWard} />
      </section>
      {allWards.length === 0 ? <p className="rounded-card bg-surface px-5 py-10 text-center text-sm text-muted shadow-card">No wards yet. Add the first above.</p> : null}
      {allWards.map((w) => {
        const mine = allBeds.filter((b) => b.wardId === w.id);
        return (
          <section key={w.id} aria-labelledby={`w-${w.id}`} className="space-y-3 rounded-card bg-surface p-5 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id={`w-${w.id}`} className="font-display text-base font-semibold">{w.name} <span className="text-sm font-normal text-muted">· {WARD_GENDERS[w.gender as keyof typeof WARD_GENDERS] ?? w.gender}</span></h2>
              <RunAction run={closeWard.bind(null, w.id)} label="Close ward" tone="danger" confirm={`Close ${w.name} and take all its beds out of use?`} />
            </div>
            {mine.length === 0 ? <p className="text-sm text-muted">No beds yet.</p> : (
              <ul className="flex flex-wrap gap-2">
                {mine.map((b) => (
                  <li key={b.id} className="flex items-center gap-2 rounded-xl bg-surface-2 py-1 pl-3 pr-1 text-sm">
                    {b.label}
                    <RunAction run={removeBed.bind(null, b.id)} label="Remove" confirm={`Take bed ${b.label} out of use?`} />
                  </li>
                ))}
              </ul>
            )}
            <AddBedForm action={addBed.bind(null, w.id)} />
          </section>
        );
      })}
    </div>
  );
}
