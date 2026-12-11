import type { Metadata } from 'next';
import { requirePharmacy } from '@/lib/pharmacy/access';
import { FREQUENCIES } from '@/lib/domain/pharmacy/prescribing';
import { allTemplates, prescribableDrugs } from '@/lib/pharmacy/rx-queries';
import { deleteTemplate, saveTemplate } from '@/lib/pharmacy/stocktake-actions';
import { todayIso } from '@/lib/time';
import { RemoveTemplate, TemplateForm } from '../_components/stocktake-forms';

export const metadata: Metadata = { title: 'Dosing templates' };

export default async function DosingPage() {
  const session = await requirePharmacy('pharmacy.catalogue');
  const [templates, drugs] = await Promise.all([allTemplates(session.user.schoolId), prescribableDrugs(session.user.schoolId, todayIso())]);
  const choices = drugs.map((d) => ({ id: d.id, label: d.name }));
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Dosing templates</h1>
        <p className="mt-1 text-sm text-muted">Standard courses, such as an antimalarial by weight band. They pre-fill the prescribing screen; the prescriber can still change every box.</p>
      </div>
      <section aria-labelledby="add-title" className="space-y-3 rounded-card bg-surface p-6 shadow-card">
        <h2 id="add-title" className="font-display text-lg font-semibold">Add a template</h2>
        <TemplateForm existing={false} action={saveTemplate.bind(null, null)} drugs={choices} />
      </section>
      <ul className="space-y-3">
        {templates.map((t) => (
          <li key={t.id} className="rounded-card bg-surface shadow-card">
            <details>
              <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-3 px-5 py-4">
                <span>
                  <span className="font-medium">{t.name}</span>
                  {!t.isActive ? <span className="ml-2 rounded-full bg-surface-2 px-2 py-0.5 text-xs text-muted">Not in use</span> : null}
                  <span className="block text-xs text-muted">{t.condition ? `${t.condition} · ` : ''}{t.itemName}</span>
                </span>
                <span className="text-xs text-muted">
                  {t.weightMin !== null || t.weightMax !== null ? `${t.weightMin ?? 0}–${t.weightMax ?? 'any'} kg · ` : ''}
                  {t.doseQty} × {FREQUENCIES[t.frequency as keyof typeof FREQUENCIES]?.label ?? t.frequency} · {t.route} · {t.durationDays} days
                </span>
              </summary>
              <div className="space-y-4 border-t border-line p-5">
                <TemplateForm existing action={saveTemplate.bind(null, t.id)} drugs={choices.some((c) => c.id === t.itemId) ? choices : [...choices, { id: t.itemId, label: t.itemName }]} defaults={t} />
                <div className="flex justify-end"><RemoveTemplate name={t.name} run={deleteTemplate.bind(null, t.id)} /></div>
              </div>
            </details>
          </li>
        ))}
        {templates.length === 0 ? <li className="rounded-card bg-surface px-5 py-10 text-center text-sm text-muted shadow-card">No templates yet.</li> : null}
      </ul>
    </div>
  );
}
