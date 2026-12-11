import { NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth/session';
import { templateCsv } from '@/lib/domain/patients/import';

export async function GET() {
  await requirePermission('patients.import');
  return new NextResponse(templateCsv(), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="student-import-template.csv"', 'Cache-Control': 'no-store' } });
}
