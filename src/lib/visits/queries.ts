import 'server-only';
import { aliasedTable, and, asc, count, desc, eq, gte, ilike, inArray, isNull, lte, or, sql, type SQL } from 'drizzle-orm';
import { db } from '@/lib/db';
import { arms, complaints, patients, schoolClasses, terms, users, visits } from '@/lib/db/schema';
import { fullName, groupLabelFor, likePattern, searchWords } from '@/lib/domain/patients/rules';
import { isFrequentVisitor, maskRestricted, OPEN_STATUSES, waitingMinutes } from '@/lib/domain/visits/rules';
import { getSettings } from '@/lib/settings';
import { getTerms } from '@/lib/terminology';
import { parseTimestamp } from '@/lib/time';

export const VISIT_PAGE_SIZE = 30;
const attendant = aliasedTable(users, 'attendant');

/** The term that contains this date ("YYYY-MM-DD"), if any. */
export async function termContaining(schoolId: number, date: string) {
  const [term] = await db
    .select()
    .from(terms)
    .where(and(eq(terms.schoolId, schoolId), lte(terms.startsOn, date), gte(terms.endsOn, date)))
    .limit(1);
  return term ?? null;
}

/** How many visits each of these patients has had in the term. */
async function termVisitCounts(schoolId: number, termId: number | null, patientIds: number[]): Promise<Map<number, number>> {
  if (!termId || patientIds.length === 0) return new Map();
  const rows = await db
    .select({ patientId: visits.patientId, n: count() })
    .from(visits)
    .where(and(eq(visits.schoolId, schoolId), eq(visits.termId, termId), inArray(visits.patientId, patientIds), isNull(visits.deletedAt)))
    .groupBy(visits.patientId);
  return new Map(rows.map((r) => [r.patientId, r.n]));
}

/** What the queue shows for one waiting patient. Plain data, so it can be sent to the browser as JSON. */
export interface QueueEntry {
  id: number;
  visitNo: string;
  priority: string;
  status: string;
  complaint: string;
  hidden: boolean;
  arrivedAt: string;
  calledAt: string | null;
  waitingMinutes: number;
  patientId: number;
  patientName: string;
  clinicNo: string;
  classLabel: string;
  attendedBy: string | null;
  termVisits: number;
  frequent: boolean;
}

export interface QueueSnapshot {
  entries: QueueEntry[];
  stats: { waiting: number; triage: number; clinician: number; done: number };
  generatedAt: string;
}

export async function getQueue(schoolId: number, named: ReadonlySet<string>, now: Date, today: string): Promise<QueueSnapshot> {
  const open = and(eq(visits.schoolId, schoolId), isNull(visits.deletedAt), inArray(visits.status, [...OPEN_STATUSES]));
  const rows = await db
    .select({
      id: visits.id,
      visitNo: visits.visitNo,
      priority: visits.priority,
      status: visits.status,
      complaint: visits.complaint,
      restrictedCategory: visits.restrictedCategory,
      arrivedAt: visits.arrivedAt,
      calledAt: visits.calledAt,
      termId: visits.termId,
      patientId: patients.id,
      firstName: patients.firstName,
      lastName: patients.lastName,
      otherNames: patients.otherNames,
      type: patients.type,
      clinicNo: patients.clinicNo,
      className: schoolClasses.name,
      armName: arms.name,
      attendedBy: attendant.name,
    })
    .from(visits)
    .innerJoin(patients, eq(patients.id, visits.patientId))
    .leftJoin(schoolClasses, eq(schoolClasses.id, patients.schoolClassId))
    .leftJoin(arms, eq(arms.id, patients.armId))
    .leftJoin(attendant, eq(attendant.id, visits.attendedBy))
    .where(open)
    .orderBy(sql`case ${visits.priority} when 'emergency' then 1 when 'urgent' then 2 else 3 end`, asc(visits.arrivedAt), asc(visits.id));

  const [settings, wording] = await Promise.all([getSettings(schoolId), getTerms(schoolId)]);
  const term = await termContaining(schoolId, today);
  const counts = await termVisitCounts(schoolId, term?.id ?? null, [...new Set(rows.map((r) => r.patientId))]);

  const entries: QueueEntry[] = rows.map((r) => {
    const masked = maskRestricted({ restrictedCategory: r.restrictedCategory, complaint: r.complaint }, named);
    const arrived = parseTimestamp(r.arrivedAt);
    const termVisits = counts.get(r.patientId) ?? 0;
    return {
      id: r.id,
      visitNo: r.visitNo,
      priority: r.priority,
      status: r.status,
      complaint: masked.complaint ?? '',
      hidden: masked.hidden,
      arrivedAt: arrived.toISOString(),
      calledAt: r.calledAt ? parseTimestamp(r.calledAt).toISOString() : null,
      waitingMinutes: waitingMinutes(arrived, r.calledAt ? parseTimestamp(r.calledAt) : null, null, now),
      patientId: r.patientId,
      patientName: fullName(r),
      clinicNo: r.clinicNo,
      classLabel: groupLabelFor(wording, { type: r.type, className: r.className, armName: r.armName }),
      attendedBy: r.attendedBy,
      termVisits,
      frequent: isFrequentVisitor(termVisits, settings.frequent_visit_threshold),
    };
  });

  // today's finished visits, for the "done today" counter (the day in the clinic's own time zone)
  const [done] = await db
    .select({ n: count() })
    .from(visits)
    .where(and(eq(visits.schoolId, schoolId), isNull(visits.deletedAt), eq(visits.status, 'completed'), sql`(${visits.arrivedAt} at time zone ${process.env.CLINIC_TIMEZONE || 'Africa/Lagos'})::date = ${today}::date`));

  return {
    entries,
    stats: {
      waiting: entries.filter((e) => e.status === 'waiting').length,
      triage: entries.filter((e) => e.status === 'in_triage').length,
      clinician: entries.filter((e) => e.status === 'with_clinician').length,
      done: done?.n ?? 0,
    },
    generatedAt: now.toISOString(),
  };
}

export interface VisitFilters {
  from: string;
  to: string;
  status?: string;
  priority?: string;
  outcome?: string;
  class?: number;
  q?: string;
  page: number;
}

const isDate = (v: string | undefined): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));
const num = (v: string | undefined) => (v && /^\d+$/.test(v) ? Number(v) : undefined);

export function parseVisitFilters(raw: Record<string, string | string[] | undefined>, today: string): VisitFilters {
  const get = (k: string) => (Array.isArray(raw[k]) ? raw[k]![0] : (raw[k] as string | undefined));
  const date = get('date');
  const from = isDate(get('from')) ? get('from')! : isDate(date) ? date : today;
  const to = isDate(get('to')) ? get('to')! : isDate(date) ? date : today;
  return {
    from: from <= to ? from : to,
    to: from <= to ? to : from,
    status: get('status') || undefined,
    priority: get('priority') || undefined,
    outcome: get('outcome') || undefined,
    class: num(get('class')),
    q: get('q')?.trim() || undefined,
    page: Math.max(1, num(get('page')) ?? 1),
  };
}

export interface VisitRow {
  id: number;
  visitNo: string;
  arrivedAt: string;
  priority: string;
  status: string;
  outcome: string | null;
  complaint: string;
  hidden: boolean;
  patientId: number;
  patientName: string;
  clinicNo: string;
  classLabel: string;
  attendedBy: string | null;
}

export async function listVisits(schoolId: number, f: VisitFilters, named: ReadonlySet<string>, timeZone: string) {
  const day = (col: typeof visits.arrivedAt) => sql`(${col} at time zone ${timeZone})::date`;
  const conditions: (SQL | undefined)[] = [
    eq(visits.schoolId, schoolId),
    isNull(visits.deletedAt),
    sql`${day(visits.arrivedAt)} >= ${f.from}::date`,
    sql`${day(visits.arrivedAt)} <= ${f.to}::date`,
  ];
  if (f.status) conditions.push(eq(visits.status, f.status));
  if (f.priority) conditions.push(eq(visits.priority, f.priority));
  if (f.outcome) conditions.push(eq(visits.outcome, f.outcome));
  if (f.class) conditions.push(eq(patients.schoolClassId, f.class));
  const words = searchWords(f.q);
  if (words.length) {
    // every word must match the patient's name or numbers, or the complaint
    for (const word of words) {
      const like = likePattern(word);
      conditions.push(or(ilike(patients.firstName, like), ilike(patients.lastName, like), ilike(patients.otherNames, like), ilike(patients.clinicNo, like), ilike(patients.admissionNo, like), ilike(visits.complaint, like)));
    }
  }
  const where = and(...conditions);
  const wording = await getTerms(schoolId);

  const [rows, [total], byStatus] = await Promise.all([
    db
      .select({
        id: visits.id,
        visitNo: visits.visitNo,
        arrivedAt: visits.arrivedAt,
        priority: visits.priority,
        status: visits.status,
        outcome: visits.outcome,
        complaint: visits.complaint,
        restrictedCategory: visits.restrictedCategory,
        patientId: patients.id,
        firstName: patients.firstName,
        lastName: patients.lastName,
        otherNames: patients.otherNames,
        type: patients.type,
        clinicNo: patients.clinicNo,
        className: schoolClasses.name,
        armName: arms.name,
        attendedBy: attendant.name,
      })
      .from(visits)
      .innerJoin(patients, eq(patients.id, visits.patientId))
      .leftJoin(schoolClasses, eq(schoolClasses.id, patients.schoolClassId))
      .leftJoin(arms, eq(arms.id, patients.armId))
      .leftJoin(attendant, eq(attendant.id, visits.attendedBy))
      .where(where)
      .orderBy(desc(visits.arrivedAt), desc(visits.id))
      .limit(VISIT_PAGE_SIZE)
      .offset((f.page - 1) * VISIT_PAGE_SIZE),
    db.select({ n: count() }).from(visits).innerJoin(patients, eq(patients.id, visits.patientId)).where(where),
    db.select({ status: visits.status, n: count() }).from(visits).innerJoin(patients, eq(patients.id, visits.patientId)).where(where).groupBy(visits.status),
  ]);

  const list: VisitRow[] = rows.map((r) => {
    const masked = maskRestricted({ restrictedCategory: r.restrictedCategory, complaint: r.complaint }, named);
    return {
      id: r.id,
      visitNo: r.visitNo,
      arrivedAt: parseTimestamp(r.arrivedAt).toISOString(),
      priority: r.priority,
      status: r.status,
      outcome: masked.hidden ? null : r.outcome,
      complaint: masked.complaint ?? '',
      hidden: masked.hidden,
      patientId: r.patientId,
      patientName: fullName(r),
      clinicNo: r.clinicNo,
      classLabel: groupLabelFor(wording, { type: r.type, className: r.className, armName: r.armName }),
      attendedBy: r.attendedBy,
    };
  });
  const total_ = total?.n ?? 0;
  return { rows: list, total: total_, pageCount: Math.max(1, Math.ceil(total_ / VISIT_PAGE_SIZE)), summary: Object.fromEntries(byStatus.map((s) => [s.status, s.n])) as Record<string, number> };
}

/** One visit of this school with its patient; null when not found. */
export async function getVisit(schoolId: number, id: number) {
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  const creator = aliasedTable(users, 'creator');
  const [row] = await db
    .select({
      visit: visits,
      patient: patients,
      className: schoolClasses.name,
      armName: arms.name,
      attendedBy: attendant.name,
      createdBy: creator.name,
    })
    .from(visits)
    .innerJoin(patients, eq(patients.id, visits.patientId))
    .leftJoin(schoolClasses, eq(schoolClasses.id, patients.schoolClassId))
    .leftJoin(arms, eq(arms.id, patients.armId))
    .leftJoin(attendant, eq(attendant.id, visits.attendedBy))
    .leftJoin(creator, eq(creator.id, visits.createdBy))
    .where(and(eq(visits.id, id), eq(visits.schoolId, schoolId), isNull(visits.deletedAt)))
    .limit(1);
  return row ?? null;
}

/** The patient's open visit, if they have one. */
export async function openVisitOf(schoolId: number, patientId: number) {
  const [row] = await db
    .select({ id: visits.id, visitNo: visits.visitNo })
    .from(visits)
    .where(and(eq(visits.schoolId, schoolId), eq(visits.patientId, patientId), isNull(visits.deletedAt), inArray(visits.status, [...OPEN_STATUSES])))
    .limit(1);
  return row ?? null;
}

/** Patients matching what was typed in the picker: active records only, at most 10. */
export async function searchPatientsForPicker(schoolId: number, term: string) {
  const words = searchWords(term);
  if (words.length === 0) return [];
  const conditions = words.map((w) => {
    const like = likePattern(w);
    return or(ilike(patients.firstName, like), ilike(patients.lastName, like), ilike(patients.otherNames, like), ilike(patients.clinicNo, like), ilike(patients.admissionNo, like), ilike(patients.staffNo, like));
  });
  return db
    .select({
      id: patients.id,
      firstName: patients.firstName,
      lastName: patients.lastName,
      otherNames: patients.otherNames,
      clinicNo: patients.clinicNo,
      admissionNo: patients.admissionNo,
      type: patients.type,
      gender: patients.gender,
      dateOfBirth: patients.dateOfBirth,
      residence: patients.residence,
      hasAlert: patients.hasAlert,
      className: schoolClasses.name,
      armName: arms.name,
    })
    .from(patients)
    .leftJoin(schoolClasses, eq(schoolClasses.id, patients.schoolClassId))
    .leftJoin(arms, eq(arms.id, patients.armId))
    .where(and(eq(patients.schoolId, schoolId), isNull(patients.deletedAt), eq(patients.status, 'active'), ...conditions))
    .orderBy(asc(patients.lastName), asc(patients.firstName))
    .limit(10);
}

/** Common complaints offered as suggestions on the sign-in form. */
export async function listComplaints(schoolId: number): Promise<string[]> {
  const rows = await db.select({ name: complaints.name }).from(complaints).where(and(eq(complaints.schoolId, schoolId), eq(complaints.isActive, true))).orderBy(asc(complaints.name));
  return rows.map((r) => r.name);
}
