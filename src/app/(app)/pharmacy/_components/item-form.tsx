'use client';

import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { SelectField } from '@/components/ui/select';
import { ITEM_FORMS, ITEM_TYPES } from '@/lib/domain/pharmacy/stock';
import type { PharmacyFormState } from '@/lib/pharmacy/actions';
import { useKeptForm } from '@/lib/use-kept-form';

export interface ItemDefaults {
  type?: string;
  genericName?: string;
  brandName?: string | null;
  form?: string | null;
  strength?: string | null;
  unit?: string;
  category?: string | null;
  drugClass?: string | null;
  strengthMg?: string | null;
  maxSingleMgPerKg?: string | null;
  maxDailyMgPerKg?: string | null;
  reorderLevel?: string;
  unitCost?: string;
  shelfLocation?: string | null;
  trackExpiry?: boolean;
  isActive?: boolean;
}

export function ItemForm({ action, defaults = {}, categories, mode }: { action: (p: PharmacyFormState, f: FormData) => Promise<PharmacyFormState>; defaults?: ItemDefaults; categories: string[]; mode: 'create' | 'edit' }) {
  const { state, pending, onSubmit } = useKeptForm<PharmacyFormState>(action, {});
  const e = state.errors ?? {};
  const d = { type: 'drug', unit: 'tablet', reorderLevel: '0', unitCost: '0', trackExpiry: true, isActive: true, ...defaults };
  return (
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-6">
      {state.message ? <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{state.message}</p> : null}
      <section className="grid gap-4 sm:grid-cols-2">
        <SelectField id="type" name="type" label="Type" defaultValue={d.type} options={Object.entries(ITEM_TYPES).map(([value, label]) => ({ value, label }))} error={e.type} />
        <Field id="genericName" name="genericName" label="Name (generic)" defaultValue={d.genericName} error={e.genericName} maxLength={150} required autoComplete="off" />
        <Field id="brandName" name="brandName" label="Brand name" defaultValue={d.brandName ?? ''} error={e.brandName} maxLength={150} />
        <SelectField id="form" name="form" label="Form" defaultValue={d.form ?? ''} placeholder="Not applicable" options={ITEM_FORMS.map((f) => ({ value: f, label: f.charAt(0).toUpperCase() + f.slice(1) }))} error={e.form} />
        <Field id="strength" name="strength" label="Strength" hint="For example 500 mg, or 125 mg/5 ml." defaultValue={d.strength ?? ''} error={e.strength} maxLength={60} />
        <Field id="unit" name="unit" label="Unit it is counted in" hint="tablet, bottle, pair, box…" defaultValue={d.unit} error={e.unit} maxLength={20} required />
        <Field id="category" name="category" label="Category" defaultValue={d.category ?? ''} error={e.category} maxLength={60} list="categories" />
        <datalist id="categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
        <Field id="drugClass" name="drugClass" label="Drug class" hint="Used to warn about duplicate therapy and allergies." defaultValue={d.drugClass ?? ''} error={e.drugClass} maxLength={60} />
      </section>
      <section className="space-y-3">
        <h2 className="font-display text-base font-semibold">Stock control</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field id="reorderLevel" name="reorderLevel" label="Reorder level" hint="An alert is raised at or below this." inputMode="decimal" defaultValue={d.reorderLevel} error={e.reorderLevel} />
          <Field id="unitCost" name="unitCost" label="Cost per unit" inputMode="decimal" defaultValue={d.unitCost} error={e.unitCost} />
          <Field id="shelfLocation" name="shelfLocation" label="Shelf or location" defaultValue={d.shelfLocation ?? ''} error={e.shelfLocation} maxLength={100} />
        </div>
        <div className="flex flex-wrap gap-6 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" name="trackExpiry" defaultChecked={d.trackExpiry} className="h-4 w-4 accent-brand-600" /> Has an expiry date</label>
          <label className="flex items-center gap-2"><input type="checkbox" name="isActive" defaultChecked={d.isActive} className="h-4 w-4 accent-brand-600" /> In use (can be prescribed and received)</label>
        </div>
      </section>
      <section className="space-y-3">
        <h2 className="font-display text-base font-semibold">Dose safety (optional)</h2>
        <p className="text-sm text-muted">With these, prescribing warns when a dose is above the safe limit for the patient&apos;s weight.</p>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field id="strengthMg" name="strengthMg" label="Active ingredient per unit (mg)" inputMode="decimal" defaultValue={d.strengthMg ?? ''} error={e.strengthMg} />
          <Field id="maxSingleMgPerKg" name="maxSingleMgPerKg" label="Highest single dose (mg/kg)" inputMode="decimal" defaultValue={d.maxSingleMgPerKg ?? ''} error={e.maxSingleMgPerKg} />
          <Field id="maxDailyMgPerKg" name="maxDailyMgPerKg" label="Highest daily dose (mg/kg)" inputMode="decimal" defaultValue={d.maxDailyMgPerKg ?? ''} error={e.maxDailyMgPerKg} />
        </div>
      </section>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>{pending ? 'Saving…' : mode === 'create' ? 'Add to the catalogue' : 'Save changes'}</Button>
        {state.saved ? <p role="status" className="text-sm text-success">{state.saved}</p> : null}
      </div>
    </form>
  );
}
