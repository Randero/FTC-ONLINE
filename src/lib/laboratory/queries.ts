import 'server-only';
import { aliasedTable, and, asc, count, desc, eq, ilike, inArray, isNull, or, sql, type SQL } from 'drizzle-orm';
import { db } from '@/lib/db';
import { arms, labRequestItems, labRequests, labTests, patients, schoolClasses, users, visits } from '@/lib/db/schema';
import { fullName, groupLabelFor, likePattern, searchWords } from '@/lib/domain/patients/rules';
import type { Terms } from '@/lib/domain/terminology';
import type { LabFilter } from '@/lib/domain/laboratory/rules';

export const LAB_PAGE_SIZE = 20;

export interface LabListRow {
  id: number;
  requestNo: string;
  status: string;
  priority: string;
  requestedAt: string;
  patientId: number;
  patientName: string;
  groupLabel: string;
  requester: string | null;
  tests: string[];
  resulted: number;
  abnormal: boolean;
}

export async function listLabRequests(schoolId: number, opts: { filter: LabFilter; q: string; page: number }, terms: Terms) {
  const conditions: SQL[] = [eq(labRequests.schoolId, schoolId), isNull(labRequests.deletedAt)];
  conditions.push(opts.filter === 'open' ? inArray(labRequests.status, ['requested', 'collected']) : eq(labRequests.status, opts.filter));
  for (const word of searchWords(opts.q)) {
    const like = likePattern(word);
    conditions.push(or(ilike(labRequests.requestNo, like), ilike(patients.firstName, like), ilike(patients.lastName, like), ilike(patients.otherNames, like), ilike(patients.clinicNo, like), ilike(patients.admissionNo, like))!);
  }
  const where = and(...conditions);
  const requester = aliasedTable(users, 'requester');

  const [rows, [total]] = await Promise.all([
    db
      .select({
        id: labRequests.id,
        requestNo: labRequests.requestNo,
        status: labRequests.status,
        priority: labRequests.priority,
        requestedAt: labRequests.requestedAt,
        patientId: patients.id,
        firstName: patients.firstName,
        lastName: patients.lastName,
        otherNames: patients.otherNames,
        type: patients.type,
        className: schoolClasses.name,
        armName: arms.name,
        requester: requester.name,
      })
      .from(labRequests)
      .innerJoin(patients, eq(patients.id, labRequests.patientId))
      .leftJoin(schoolClasses, eq(schoolClasses.id, patients.schoolClassId))
      .leftJoin(arms, eq(arms.id, patients.armId))
      .leftJoin(requester, eq(requester.id, labRequests.requestedBy))
      .where(where)
      .orderBy(...(opts.filter === 'open' ? [sql`case when ${labRequests.priority} = 'urgent' then 0 else 1 end`, asc(labRequests.requestedAt)] : [desc(labRequests.requestedAt)]))
      .limit(LAB_PAGE_SIZE)
      .offset((opts.page - 1) * LAB_PAGE_SIZE),
    db.select({ n: count() }).from(labRequests).innerJoin(patients, eq(patients.id, labRequests.patientId)).where(where),
  ]);

  const ids = rows.map((r) => r.id);
  const items = ids.length
    ? await db
        .select({ requestId: labRequestItems.labRequestId, name: labTests.name, resultedAt: labRequestItems.resultedAt, flag: labRequestItems.flag })
        .from(labRequestItems)
        .innerJoin(labTests, eq(labTests.id, labRequestItems.labTestId))
        .where(inArray(labRequestItems.labRequestId, ids))
        .orderBy(asc(labRequestItems.id))
    : [];

  const out: LabListRow[] = rows.map((r) => {
    const mine = items.filter((i) => i.requestId === r.id);
    return {
      id: r.id,
      requestNo: r.requestNo,
      status: r.status,
      priority: r.priority,
      requestedAt: r.requestedAt,
      patientId: r.patientId,
      patientName: fullName(r),
      groupLabel: groupLabelFor(terms, { type: r.type, className: r.className, armName: r.armName }),
      requester: r.requester,
      tests: mine.map((i) => i.name),
      resulted: mine.filter((i) => i.resultedAt).length,
      abnormal: mine.some((i) => i.flag === 'low' || i.flag === 'high' || i.flag === 'abnormal'),
    };
  });
  const n = total?.n ?? 0;
  return { rows: out, total: n, pageCount: Math.max(1, Math.ceil(n / LAB_PAGE_SIZE)) };
}

export async function labCounts(schoolId: number): Promise<{ open: number; completed: number; cancelled: number; urgentOpen: number }> {
  const rows = await db
    .select({ status: labRequests.status, n: count(), urgent: sql<number>`count(*) filter (where ${labRequests.priority} = 'urgent')`.mapWith(Number) })
    .from(labRequests)
    .where(and(eq(labRequests.schoolId, schoolId), isNull(labRequests.deletedAt)))
    .groupBy(labRequests.status);
  const by = new Map(rows.map((r) => [r.status, r]));
  const open = ['requested', 'collected'].map((s) => by.get(s));
  return {
    open: open.reduce((n, r) => n + (r?.n ?? 0), 0),
    urgentOpen: open.reduce((n, r) => n + (r?.urgent ?? 0), 0),
    completed: by.get('completed')?.n ?? 0,
    cancelled: by.get('cancelled')?.n ?? 0,
  };
}

export async function getLabRequest(schoolId: number, id: number, terms: Terms) {
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  const requester = aliasedTable(users, 'requester');
  const collector = aliasedTable(users, 'collector');
  const [row] = await db
    .select({
      request: labRequests,
      patient: patients,
      className: schoolClasses.name,
      armName: arms.name,
      requester: requester.name,
      collector: collector.name,
      visitNo: visits.visitNo,
    })
    .from(labRequests)
    .innerJoin(patients, eq(patients.id, labRequests.patientId))
    .leftJoin(schoolClasses, eq(schoolClasses.id, patients.schoolClassId))
    .leftJoin(arms, eq(arms.id, patients.armId))
    .leftJoin(requester, eq(requester.id, labRequests.requestedBy))
    .leftJoin(collector, eq(collector.id, labRequests.collectedBy))
    .leftJoin(visits, eq(visits.id, labRequests.visitId))
    .where(and(eq(labRequests.id, id), eq(labRequests.schoolId, schoolId), isNull(labRequests.deletedAt)))
    .limit(1);
  if (!row) return null;

  const resulter = aliasedTable(users, 'resulter');
  const items = await db
    .select({ item: labRequestItems, test: labTests, resulter: resulter.name })
    .from(labRequestItems)
    .innerJoin(labTests, eq(labTests.id, labRequestItems.labTestId))
    .leftJoin(resulter, eq(resulter.id, labRequestItems.resultedBy))
    .where(eq(labRequestItems.labRequestId, id))
    .orderBy(asc(labRequestItems.id));
  return { ...row, patientName: fullName(row.patient), groupLabel: groupLabelFor(terms, { type: row.patient.type, className: row.className, armName: row.armName }), items };
}

/** The tests that can be ordered, by category. */
export async function listActiveTests(schoolId: number) {
  const rows = await db.select().from(labTests).where(and(eq(labTests.schoolId, schoolId), eq(labTests.isActive, true))).orderBy(asc(labTests.category), asc(labTests.name));
  const groups = new Map<string, typeof rows>();
  for (const t of rows) groups.set(t.category, [...(groups.get(t.category) ?? []), t]);
  return [...groups.entries()].map(([category, tests]) => ({ category, tests }));
}

/** Lab requests made during one visit, for the visit page. */
export async function labForVisit(schoolId: number, visitId: number) {
  return db
    .select({ id: labRequests.id, requestNo: labRequests.requestNo, status: labRequests.status, priority: labRequests.priority })
    .from(labRequests)
    .where(and(eq(labRequests.schoolId, schoolId), eq(labRequests.visitId, visitId), isNull(labRequests.deletedAt)))
    .orderBy(desc(labRequests.id));
}
