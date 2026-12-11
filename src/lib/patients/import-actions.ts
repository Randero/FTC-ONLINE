'use server';

import { revalidatePath } from 'next/cache';
import { recordAudit } from '@/lib/audit';
import { requirePermission } from '@/lib/auth/session';
import { MAX_IMPORT_BYTES } from '@/lib/domain/patients/import';
import { todayIso } from '@/lib/time';
import { checkFile, writeRows } from './import';

export interface ImportFormState {
  message?: string;
  /** what the check found, for the preview */
  summary?: { filename: string; ok: number; bad: number; duplicates: number; total: number; missingColumns: string[]; rows: { line: number; name: string; className: string | null; errors: string[]; duplicate: boolean }[] };
  done?: string;
}

/** The same action serves both steps: `mode=check` shows what would happen, `mode=import` runs it again from the same file and writes. */
export async function importStudents(_prev: ImportFormState, form: FormData): Promise<ImportFormState> {
  const session = await requirePermission('patients.import');
  const schoolId = session.user.schoolId;
  const file = form.get('file');
  if (!(file instanceof File) || file.size === 0) return { message: 'Choose a file to import.' };
  if (file.size > MAX_IMPORT_BYTES) return { message: 'That file is too large. Keep it under 3 MB, or split it.' };
  const name = file.name.toLowerCase();
  const ext = name.endsWith('.xlsx') ? 'xlsx' : name.endsWith('.csv') || name.endsWith('.txt') ? 'csv' : null;
  if (!ext) return { message: 'Only .xlsx and .csv files can be imported.' };

  let checked: Awaited<ReturnType<typeof checkFile>>;
  try {
    checked = await checkFile(schoolId, Buffer.from(await file.arrayBuffer()), ext, todayIso());
  } catch (error) {
    return { message: error instanceof Error && error.message.startsWith('The file has more') ? error.message : 'That file could not be read. Check that it is a real .xlsx or .csv file.' };
  }
  const summary = {
    filename: file.name,
    ok: checked.ok,
    bad: checked.bad,
    duplicates: checked.duplicates,
    total: checked.rows.length,
    missingColumns: checked.missingColumns,
    rows: checked.rows.slice(0, 300).map((r) => ({ line: r.line, name: r.name, className: r.className, errors: r.errors, duplicate: r.duplicate })),
  };
  if (checked.missingColumns.length > 0) return { message: `The first row must name these columns: ${checked.missingColumns.join(', ')}.`, summary };
  if (form.get('mode') !== 'import') return { summary };

  const result = await writeRows(schoolId, checked.rows, form.get('updateExisting') === 'on');
  await recordAudit({ event: 'create', schoolId, userId: session.user.id, userName: session.user.name, type: 'patients', id: null, description: `Imported students from ${file.name}: ${result.created} added, ${result.updated} updated, ${result.skipped} skipped` });
  revalidatePath('/patients');
  return { done: `Import finished: ${result.created} added, ${result.updated} updated, ${result.skipped} skipped.` };
}
