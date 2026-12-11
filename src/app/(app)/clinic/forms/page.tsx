import { Printer } from 'lucide-react';
import type { Metadata } from 'next';
import { requirePermission } from '@/lib/auth/session';
import { DOWNTIME_FORMS } from '@/lib/domain/forms/catalogue';

export const metadata: Metadata = { title: 'Printable forms' };

export default async function FormsPage() {
  await requirePermission('visits.view');
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Printable forms for downtime</h1>
        <p className="mt-1 text-sm text-muted">Keep a stack of these in the clinic. When the power or the network fails, fill them in by hand and enter the records afterwards.</p>
      </div>
      <p className="rounded-card bg-info-soft px-5 py-4 text-sm text-info">When you sign someone in from a paper sheet, tick <strong>Entering this visit later</strong> on the sign-in screen and give the real arrival time. Vital signs, notes and prescriptions are then saved against the correct visit.</p>
      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Object.entries(DOWNTIME_FORMS).map(([key, f]) => (
          <li key={key}>
            <a href={`/clinic/forms/${key}`} target="_blank" rel="noopener" className="group flex h-full flex-col gap-1 rounded-card bg-surface p-5 shadow-card transition hover:-translate-y-0.5">
              <span className="flex items-center gap-2 font-semibold group-hover:text-brand-text">{f.title}<Printer className="h-3.5 w-3.5 text-muted" aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></span>
              <span className="text-sm text-muted">{f.description}</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
