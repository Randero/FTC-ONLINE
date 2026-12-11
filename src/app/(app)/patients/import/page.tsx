import { Download } from 'lucide-react';
import type { Metadata } from 'next';
import { buttonClass } from '@/components/ui/button';
import { requirePermission } from '@/lib/auth/session';
import { IMPORT_COLUMNS } from '@/lib/domain/patients/import';
import { importStudents } from '@/lib/patients/import-actions';
import { ImportForm } from './import-form';

export const metadata: Metadata = { title: 'Import students' };

export default async function ImportPage() {
  await requirePermission('patients.import');
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Import from Excel or CSV</h1>
          <p className="mt-1 text-sm text-muted">Add many students at once. The file is checked first and nothing is saved until you press Import.</p>
        </div>
        {/* a file download, not a page: it must not go through client-side navigation */}
        <a href="/patients/import/template" download className={buttonClass('secondary')}><Download className="h-4 w-4" aria-hidden="true" /> Download the template</a>
      </div>
      <section className="rounded-card bg-surface p-6 shadow-card">
        <ImportForm action={importStudents} />
      </section>
      <section className="rounded-card bg-surface p-6 text-sm shadow-card">
        <h2 className="font-display text-base font-semibold">What the file should look like</h2>
        <p className="mt-2 text-muted">The first row names the columns. First name, last name and gender are required; the rest may be empty. Classes, arms, houses and hostels must already exist, spelled as in the settings. Dates may be written 2012-03-14 or 14/03/2012. Residence is boarding or day.</p>
        <p className="mt-2 break-words font-mono text-xs text-muted">{IMPORT_COLUMNS.join(', ')}</p>
      </section>
    </div>
  );
}
