import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requirePermission } from '@/lib/auth/session';
import { promote } from '@/lib/promotion/actions';
import { classesForPromotion } from '@/lib/promotion/service';
import { getTerms } from '@/lib/terminology';
import { PromotionForm } from './promotion-form';

export const metadata: Metadata = { title: 'Annual promotion' };

export default async function PromotionPage({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  const session = await requirePermission('patients.promote');
  const terms = await getTerms(session.user.schoolId);
  if (!terms.features.promotion) notFound();
  const [classes, { done }] = await Promise.all([classesForPromotion(session.user.schoolId), searchParams]);
  const result = /^(\d+)-(\d+)-(\d+)$/.exec(done ?? '');
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Annual promotion</h1>
        <p className="mt-1 text-sm text-muted">Moves each chosen {terms.one('group').toLowerCase()} up to the next one. The last {terms.one('group').toLowerCase()} graduates into the archive. Do this once a year, after a backup.</p>
      </div>
      {result ? <p role="status" className="rounded-xl bg-success-soft px-4 py-3 text-sm text-success">Promotion complete: {result[1]} promoted, {result[2]} graduated and archived, {result[3]} held back.</p> : null}
      <section className="rounded-card bg-surface p-6 shadow-card">
        <PromotionForm action={promote} classes={classes} group={terms.one('group')} />
      </section>
    </div>
  );
}
