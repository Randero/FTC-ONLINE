import 'server-only';
import ExcelJS from 'exceljs';
import { and, eq, isNull } from 'drizzle-orm';
import { db } from '@/lib/db';
import { arms, guardians, hostels, houses, patients, schoolClasses } from '@/lib/db/schema';
import { checkSheet, MAX_IMPORT_ROWS, parseCsv, type ImportLookups } from '@/lib/domain/patients/import';
import { getSettings } from '@/lib/settings';
import { nextSequence } from './sequence';

/** One cell of a workbook as plain text: dates as YYYY-MM-DD, formulas as their result, rich text joined. */
function cellText(v: ExcelJS.CellValue): string {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'object') {
    if ('richText' in v) return v.richText.map((r) => r.text).join('');
    if ('result' in v) return cellText(v.result as ExcelJS.CellValue);
    if ('text' in v) return String(v.text);
    return '';
  }
  return String(v);
}

export async function readSheet(buffer: Buffer, ext: 'csv' | 'xlsx'): Promise<string[][]> {
  if (ext === 'csv') return parseCsv(buffer.toString('utf8'));
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(buffer as unknown as ArrayBuffer);
  const sheet = book.worksheets[0];
  if (!sheet) return [];
  const out: string[][] = [];
  sheet.eachRow({ includeEmpty: false }, (row) => {
    const cells: string[] = [];
    for (let c = 1; c <= row.cellCount; c += 1) cells.push(cellText(row.getCell(c).value));
    out.push(cells);
  });
  return out;
}

async function lookups(schoolId: number): Promise<ImportLookups> {
  const byName = (rows: { id: number; name: string }[]) => new Map(rows.map((r) => [r.name.trim().toLowerCase(), r.id]));
  const [cls, arm, house, hostel, existing] = await Promise.all([
    db.select({ id: schoolClasses.id, name: schoolClasses.name }).from(schoolClasses).where(eq(schoolClasses.schoolId, schoolId)),
    db.select({ id: arms.id, name: arms.name }).from(arms).where(eq(arms.schoolId, schoolId)),
    db.select({ id: houses.id, name: houses.name }).from(houses).where(eq(houses.schoolId, schoolId)),
    db.select({ id: hostels.id, name: hostels.name }).from(hostels).where(eq(hostels.schoolId, schoolId)),
    db.select({ id: patients.id, adm: patients.admissionNo }).from(patients).where(and(eq(patients.schoolId, schoolId), isNull(patients.deletedAt))),
  ]);
  return { class: byName(cls), arm: byName(arm), house: byName(house), hostel: byName(hostel), existing: new Map(existing.filter((e) => e.adm).map((e) => [e.adm as string, e.id])) };
}

export async function checkFile(schoolId: number, buffer: Buffer, ext: 'csv' | 'xlsx', today: string) {
  const sheet = await readSheet(buffer, ext);
  if (sheet.length - 1 > MAX_IMPORT_ROWS) throw new Error(`The file has more than ${MAX_IMPORT_ROWS} rows. Split it and import it in parts.`);
  return checkSheet(sheet, await lookups(schoolId), today);
}

/** Writes every row that passed its checks, all or nothing. Rows with an admission number already on the register are skipped, or updated when asked. */
export async function writeRows(schoolId: number, rows: ReturnType<typeof checkSheet>['rows'], updateExisting: boolean): Promise<{ created: number; updated: number; skipped: number }> {
  const settings = await getSettings(schoolId);
  let created = 0;
  let updated = 0;
  let skipped = 0;
  await db.transaction(async (tx) => {
    for (const row of rows) {
      if (row.errors.length > 0 || !row.attrs) {
        skipped += 1;
        continue;
      }
      const a = row.attrs;
      const [existing] = a.admissionNo ? await tx.select({ id: patients.id }).from(patients).where(and(eq(patients.schoolId, schoolId), eq(patients.admissionNo, a.admissionNo), isNull(patients.deletedAt))).limit(1) : [];
      if (existing) {
        if (!updateExisting) {
          skipped += 1;
          continue;
        }
        // only what the sheet actually says: an empty cell never wipes what is already recorded
        const set = Object.fromEntries(Object.entries(a).filter(([, v]) => v !== null)) as Partial<typeof patients.$inferInsert>;
        await tx.update(patients).set({ ...set, updatedAt: new Date().toISOString() }).where(eq(patients.id, existing.id));
        updated += 1;
        continue;
      }
      const clinicNo = await nextSequence(tx, schoolId, 'clinic_no', settings.prefix_clinic_no, 5);
      const [p] = await tx.insert(patients).values({ ...a, schoolId, clinicNo, type: 'student', status: 'active' }).returning({ id: patients.id });
      if (row.guardian) await tx.insert(guardians).values({ patientId: p!.id, name: row.guardian.name, relationship: row.guardian.relationship, phone: row.guardian.phone, email: row.guardian.email, isPreferred: true });
      created += 1;
    }
  });
  return { created, updated, skipped };
}
