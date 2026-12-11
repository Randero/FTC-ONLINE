'use client';

import { Plus, TriangleAlert, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { inputClass } from '@/components/ui/field';
import { checkSafety, FREQUENCIES, hasDanger, ROUTES, suggestedQuantity, type FrequencyKey, type SafetyAllergy, type SafetyItem, type SafetyMedication } from '@/lib/domain/pharmacy/prescribing';
import type { PharmacyFormState } from '@/lib/pharmacy/actions';
import { useKeptForm } from '@/lib/use-kept-form';

export interface Drug extends SafetyItem { name: string; unit: string; onHand: number }
export interface Template { id: number; name: string; condition: string | null; itemId: number; weightMin: number | null; weightMax: number | null; doseQty: number; frequency: string; route: string; durationDays: number; instructions: string | null }

interface Row { key: number; itemId: string; dose: string; freq: FrequencyKey; route: string; days: string; qty: string; qtyTouched: boolean; instr: string }
const blank = (key: number): Row => ({ key, itemId: '', dose: '', freq: 'BD', route: 'oral', days: '5', qty: '', qtyTouched: false, instr: '' });

const suggest = (r: Row): string => {
  const dose = Number(r.dose.replace(',', '.'));
  const days = Number.parseInt(r.days, 10);
  return dose > 0 && days > 0 ? String(suggestedQuantity(dose, FREQUENCIES[r.freq].perDay, days)) : '';
};

export function PrescribeForm({ action, drugs, templates, allergies, medications, patientWeight }: { action: (p: PharmacyFormState, f: FormData) => Promise<PharmacyFormState>; drugs: Drug[]; templates: Template[]; allergies: SafetyAllergy[]; medications: SafetyMedication[]; patientWeight: number | null }) {
  const { state, pending, onSubmit } = useKeptForm<PharmacyFormState>(action, {});
  const e = state.errors ?? {};
  const [rows, setRows] = useState<Row[]>([blank(0)]);
  const [next, setNext] = useState(1);
  const [weight, setWeight] = useState(patientWeight ? String(patientWeight) : '');
  const byId = useMemo(() => new Map(drugs.map((d) => [String(d.id), d])), [drugs]);
  const weightNum = Number(weight.replace(',', '.')) || null;

  const patch = (key: number, change: Partial<Row>) =>
    setRows((all) =>
      all.map((r) => {
        if (r.key !== key) return r;
        const merged = { ...r, ...change };
        // the quantity follows dose x times a day x days until the prescriber types their own
        return merged.qtyTouched ? merged : { ...merged, qty: suggest(merged) };
      }),
    );

  const chosen = rows.filter((r) => byId.has(r.itemId));
  const warnings = rows.map((r) => {
    const item = byId.get(r.itemId);
    if (!item) return [];
    const dose = Number(r.dose.replace(',', '.'));
    return checkSafety({ allergies, medications, item, doseQty: Number.isFinite(dose) ? dose : 0, dosesPerDay: FREQUENCIES[r.freq].perDay, weightKg: weightNum, others: chosen.filter((c) => c.key !== r.key).map((c) => byId.get(c.itemId)!) });
  });
  const danger = warnings.some(hasDanger);
  const applicable = templates.filter((t) => (t.weightMin === null || (weightNum !== null && weightNum >= t.weightMin)) && (t.weightMax === null || (weightNum !== null && weightNum <= t.weightMax)));

  const addTemplate = (id: number) => {
    const t = templates.find((x) => x.id === id);
    if (!t) return;
    const row: Row = { key: next, itemId: String(t.itemId), dose: String(t.doseQty), freq: (t.frequency in FREQUENCIES ? t.frequency : 'BD') as FrequencyKey, route: t.route, days: String(t.durationDays), qty: '', qtyTouched: false, instr: t.instructions ?? '' };
    row.qty = suggest(row);
    setRows((all) => [...all.filter((r) => r.itemId || r.dose), row]);
    setNext((n) => n + 1);
  };

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-6">
      {state.message ? <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{state.message}</p> : null}

      {allergies.length > 0 ? (
        <p className="flex items-start gap-2 rounded-xl bg-warning-soft px-4 py-3 text-sm text-warning">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Allergies on record: {allergies.map((a) => `${a.allergen} (${a.severity})`).join(', ')}</span>
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-3">
        <label className="text-sm">
          <span className="mb-1.5 block font-medium">Weight (kg)</span>
          <input name="weightKg" inputMode="decimal" value={weight} onChange={(ev) => setWeight(ev.target.value)} className={inputClass} aria-invalid={e.weightKg ? true : undefined} />
          <span className="mt-1 block text-xs text-muted">{e.weightKg ? <span className="text-danger">{e.weightKg}</span> : 'Used to check the dose is safe for this size of patient.'}</span>
        </label>
        {applicable.length > 0 ? (
          <label className="text-sm sm:col-span-2">
            <span className="mb-1.5 block font-medium">Start from a dosing template</span>
            <select value="" onChange={(ev) => addTemplate(Number(ev.target.value))} className={inputClass}>
              <option value="">Choose a standard course…</option>
              {applicable.map((t) => <option key={t.id} value={t.id}>{t.name}{t.condition ? ` · ${t.condition}` : ''}</option>)}
            </select>
          </label>
        ) : null}
      </div>

      {e.lines ? <p role="alert" className="text-sm text-danger">{e.lines}</p> : null}
      <ul className="space-y-3">
        {rows.map((r, n) => {
          const item = byId.get(r.itemId);
          const err = (f: string) => e[`${n}:${f}`];
          const ws = warnings[n] ?? [];
          return (
            <li key={r.key} className="space-y-3 rounded-card bg-surface p-4 shadow-card">
              <div className="grid gap-3 sm:grid-cols-6">
                <label className="text-xs text-muted sm:col-span-3">
                  Drug
                  <select name="rxItem" value={r.itemId} onChange={(ev) => patch(r.key, { itemId: ev.target.value })} className={`${inputClass} mt-1`}>
                    <option value="">Choose…</option>
                    {drugs.map((d) => <option key={d.id} value={d.id}>{d.name}{d.brandName ? ` (${d.brandName})` : ''} · {d.onHand} in stock</option>)}
                  </select>
                </label>
                <label className="text-xs text-muted">
                  Dose{item ? ` (${item.unit})` : ''}
                  <input name="rxDose" inputMode="decimal" value={r.dose} onChange={(ev) => patch(r.key, { dose: ev.target.value })} className={`${inputClass} mt-1`} aria-invalid={err('dose') ? true : undefined} />
                </label>
                <label className="text-xs text-muted sm:col-span-2">
                  How often
                  <select name="rxFreq" value={r.freq} onChange={(ev) => patch(r.key, { freq: ev.target.value as FrequencyKey })} className={`${inputClass} mt-1`}>
                    {Object.entries(FREQUENCIES).map(([k, f]) => <option key={k} value={k}>{f.label}</option>)}
                  </select>
                </label>
                <label className="text-xs text-muted">
                  Route
                  <select name="rxRoute" value={r.route} onChange={(ev) => patch(r.key, { route: ev.target.value })} className={`${inputClass} mt-1`}>
                    {ROUTES.map((x) => <option key={x} value={x}>{x}</option>)}
                  </select>
                </label>
                <label className="text-xs text-muted">
                  Days
                  <input name="rxDays" inputMode="numeric" value={r.days} onChange={(ev) => patch(r.key, { days: ev.target.value })} className={`${inputClass} mt-1`} aria-invalid={err('days') ? true : undefined} />
                </label>
                <label className="text-xs text-muted">
                  Quantity to supply{item ? ` (${item.unit})` : ''}
                  <input name="rxQty" inputMode="decimal" value={r.qty} onChange={(ev) => patch(r.key, { qty: ev.target.value, qtyTouched: true })} className={`${inputClass} mt-1`} aria-invalid={err('qty') ? true : undefined} />
                </label>
                <label className="text-xs text-muted sm:col-span-3">
                  Instructions for the patient
                  <input name="rxInstr" maxLength={255} value={r.instr} onChange={(ev) => patch(r.key, { instr: ev.target.value })} placeholder="e.g. after food" className={`${inputClass} mt-1`} />
                </label>
                <div className="flex items-end justify-end">
                  {rows.length > 1 ? <Button type="button" variant="ghost" className="h-9 px-3 text-xs" onClick={() => setRows((all) => all.filter((x) => x.key !== r.key))}><Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Remove</Button> : null}
                </div>
              </div>
              {item && item.onHand <= 0 ? <p className="text-xs text-warning">None of this drug is in stock right now. You can still prescribe it; the pharmacy will see it cannot be filled.</p> : null}
              {['item', 'dose', 'freq', 'route', 'days', 'qty'].some(err) ? <ul className="space-y-0.5 text-xs text-danger" role="alert">{['item', 'dose', 'freq', 'route', 'days', 'qty'].filter(err).map((f) => <li key={f}>{err(f)}</li>)}</ul> : null}
              {ws.length > 0 ? (
                <ul className="space-y-1.5" aria-label="Safety warnings">
                  {ws.map((w, i) => (
                    <li key={i} className={`flex items-start gap-2 rounded-lg px-3 py-2 text-xs ${w.level === 'danger' ? 'bg-danger-soft text-danger' : 'bg-warning-soft text-warning'}`}>
                      <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {w.message}
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          );
        })}
      </ul>
      <Button type="button" variant="secondary" onClick={() => { setRows((all) => [...all, blank(next)]); setNext((x) => x + 1); }}><Plus className="h-4 w-4" aria-hidden="true" /> Add another drug</Button>

      {danger || e.overrideReason ? (
        <label className="block rounded-card border border-danger/40 bg-danger-soft p-4 text-sm">
          <span className="mb-1.5 block font-semibold text-danger">There is a safety warning. Why go ahead anyway?</span>
          <textarea name="overrideReason" rows={2} maxLength={500} className={`${inputClass} h-auto py-2`} aria-invalid={e.overrideReason ? true : undefined} />
          {e.overrideReason ? <span className="mt-1 block text-xs text-danger">{e.overrideReason}</span> : <span className="mt-1 block text-xs text-muted">This is kept with the prescription and the pharmacist is told.</span>}
        </label>
      ) : null}

      <label className="block text-sm">
        <span className="mb-1.5 block font-medium">Notes for the pharmacist</span>
        <textarea name="notes" rows={2} maxLength={1000} className={`${inputClass} h-auto py-2`} />
      </label>
      <Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Send to the pharmacy'}</Button>
    </form>
  );
}
