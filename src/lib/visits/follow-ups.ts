import 'server-only';
import { and, asc, count, desc, eq, inArray, isNotNull, isNull, lt, sql, type SQL } from 'drizzle-orm';
import { db } from '@/lib/db';
import { arms, guardians, patients, schoolClasses, visits } from '@/lib/db/schema';
import { fullName, groupLabelFor } from '@/lib/domain/patients/rules';
import { maskRestricted } from '@/lib/domain/visits/rules';
import type { FollowUpFilter } from '@/lib/domain/follow-ups/rules';
import type { Terms } from '@/lib/domain/terminology';

export const FOLLOW_UP_PAGE_SIZE = 30;

export interface FollowUpRow {
  visitId: number;
  dueDate: string;
  doneAt: string | null;
  notes: string | null;
  arrivedAt: string;
  complaint: string;
  hidden: boolean;
  patientId: number;
  patientName: string;
  groupLabel: string;
  contactName: string | null;
  contactPhone: string | null;
}

export async function listFollowUps(schoolId: number, filter: FollowUpFilter, page: number, today: string, named: ReadonlySet<string>, terms: Terms) {
  const conditions: SQL[] = [eq(visits.schoolId, schoolId), isNull(visits.deletedAt), isNotNull(visits.followUpDate), sql`${visits.status} <> 'cancelled'`];
  if (filter === 'done') conditions.push(isNotNull(visits.followUpDoneAt));
  else {
    conditions.push(isNull(visits.followUpDoneAt));
    if (filter === 'overdue') conditions.push(lt(visits.followUpDate, today));
  }
  const where = and(...conditions);

  const [rows, [total]] = await Promise.all([
    db
      .select({
        visitId: visits.id,
        dueDate: visits.followUpDate,
        doneAt: visits.followUpDoneAt,
        notes: visits.followUpNotes,
        arrivedAt: visits.arrivedAt,
        complaint: visits.complaint,
        restrictedCategory: visits.restrictedCategory,
        patientId: patients.id,
        firstName: patients.firstName,
        lastName: patients.lastName,
        otherNames: patients.otherNames,
        type: patients.type,
        className: schoolClasses.name,
        armName: arms.name,
      })
      .from(visits)
      .innerJoin(patients, eq(patients.id, visits.patientId))
      .leftJoin(schoolClasses, eq(schoolClasses.id, patients.schoolClassId))
      .leftJoin(arms, eq(arms.id, patients.armId))
      .where(where)
      .orderBy(filter === 'done' ? desc(visits.followUpDoneAt) : asc(visits.followUpDate), asc(visits.id))
      .limit(FOLLOW_UP_PAGE_SIZE)
      .offset((page - 1) * FOLLOW_UP_PAGE_SIZE),
    db.select({ n: count() }).from(visits).where(where),
  ]);

  const patientIds = [...new Set(rows.map((r) => r.patientId))];
  const contacts = patientIds.length
    ? await db.select().from(guardians).where(and(inArray(guardians.patientId, patientIds), isNull(guardians.deletedAt))).orderBy(desc(guardians.isPreferred), asc(guardians.id))
    : [];
  const contactOf = new Map<number, (typeof contacts)[number]>();
  for (const c of contacts) if (!contactOf.has(c.patientId)) contactOf.set(c.patientId, c);

  const out: FollowUpRow[] = rows.map((r) => {
    const masked = maskRestricted({ restrictedCategory: r.restrictedCategory, complaint: r.complaint }, named);
    const contact = contactOf.get(r.patientId);
    return {
      visitId: r.visitId,
      dueDate: r.dueDate!,
      doneAt: r.doneAt,
      notes: masked.hidden ? null : r.notes,
      arrivedAt: r.arrivedAt,
      complaint: masked.complaint ?? '',
      hidden: masked.hidden,
      patientId: r.patientId,
      patientName: fullName(r),
      groupLabel: groupLabelFor(terms, { type: r.type, className: r.className, armName: r.armName }),
      contactName: contact?.name ?? null,
      contactPhone: contact?.phone ?? null,
    };
  });
  const n = total?.n ?? 0;
  return { rows: out, total: n, pageCount: Math.max(1, Math.ceil(n / FOLLOW_UP_PAGE_SIZE)) };
}

export type { FollowUpFilter };
