import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PrintButton } from '@/components/print-button';
import { requirePermission } from '@/lib/auth/session';
import { getBranding } from '@/lib/branding';
import { DOWNTIME_FORMS, isFormKey } from '@/lib/domain/forms/catalogue';
import { Sheet } from './sheets';

export const metadata: Metadata = { title: 'Printable form' };

export default async function FormPage({ params }: { params: Promise<{ form: string }> }) {
  await requirePermission('visits.view');
  const { form } = await params;
  if (!isFormKey(form)) notFound();
  const brand = await getBranding();
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between gap-3 print:hidden">
        <Link href="/clinic/forms" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Printable forms</Link>
        <PrintButton label="Print this form" />
      </div>
      <article className="rounded-card bg-white p-8 text-black shadow-card print:rounded-none print:p-0 print:shadow-none">
        <header className="mb-4 flex items-end justify-between gap-4 border-b-2 border-black pb-2">
          <div>
            <p className="text-sm font-bold uppercase tracking-wide">{brand.organisationName}</p>
            <h1 className="font-display text-xl font-bold">{DOWNTIME_FORMS[form].title}</h1>
          </div>
          <p className="text-sm">Date: ____ / ____ / ________</p>
        </header>
        <Sheet form={form} person={brand.terms.one('person')} />
      </article>
    </div>
  );
}
