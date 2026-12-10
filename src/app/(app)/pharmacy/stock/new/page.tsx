import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { createItem } from '@/lib/pharmacy/actions';
import { requirePharmacy } from '@/lib/pharmacy/access';
import { itemCategories } from '@/lib/pharmacy/queries';
import { ItemForm } from '../../_components/item-form';

export const metadata: Metadata = { title: 'Add an item' };

export default async function NewItemPage() {
  const session = await requirePharmacy('pharmacy.catalogue');
  const categories = await itemCategories(session.user.schoolId);
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link href="/pharmacy/stock" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Stock overview</Link>
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Add an item</h1>
        <p className="mt-1 text-sm text-muted">A drug, consumable or piece of equipment. Receive stock afterwards to make it available.</p>
      </div>
      <div className="rounded-card bg-surface p-6 shadow-card">
        <ItemForm mode="create" action={createItem} categories={categories} />
      </div>
    </div>
  );
}
