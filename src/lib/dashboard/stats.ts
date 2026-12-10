import 'server-only';
import { and, count, desc, eq, gte, inArray, isNull, lte, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { patients, schoolClasses, visits } from '@/lib/db/schema';
import { todayIso } from '@/lib/time';

export interface DayCount {
  /** "YYYY-MM-DD" */
  day: string;
  total: number;
}

export interface DashboardStats {
  waiting: number;
  withClinician: number;
  seenToday: number;
  arrivedToday: number;
  emergenciesToday: number;
  followUpsDue: number;
  followUpsOverdue: number;
  emergenciesOpen: number;
  /** people still waiting after more than 30 minutes */
  longWaiting: number;
  patientsTotal: number;
  /** the last 14 days, oldest first, with empty days included */
  daily: DayCount[];
  /** the 14 days before those, for the trend arrow */
  previousTotal: number;
  topComplaints: { label: string; total: number }[];
  byPriority: { priority: string; total: number }[];
  byGroup: { label: string; total: number }[];
  /** average minutes from arrival to being called, over the last 30 days; null when nothing to average */
  avgWaitMinutes: number | null;
}

const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** Everything the dashboard shows, in a handful of small queries. Days follow the clinic's clock, not the server's. */
export async function getDashboardStats(schoolId: number, timeZone: string): Promise<DashboardStats> {
  const today = todayIso(new Date(), timeZone);
  const from14 = addDays(today, -13);
  const from28 = addDays(today, -27);
  const from30 = addDays(today, -29);

  const arrivedDay = sql<string>`to_char((${visits.arrivedAt} at time zone ${timeZone})::date, 'YYYY-MM-DD')`;
  const live = and(eq(visits.schoolId, schoolId), isNull(visits.deletedAt), sql`${visits.status} <> 'cancelled'`);
  const since = (iso: string) => sql`(${visits.arrivedAt} at time zone ${timeZone})::date >= ${iso}::date`;

  const [open, today1, followUps, patientsTotal, perDay, complaints, priorities, groups, wait, urgentNow, overdueRows] = await Promise.all([
    db.select({ status: visits.status, total: count() }).from(visits).where(and(live, inArray(visits.status, ['waiting', 'in_triage', 'with_clinician']))).groupBy(visits.status),
    db
      .select({ total: count(), seen: sql<number>`count(*) filter (where ${visits.status} = 'completed')`.mapWith(Number), emergencies: sql<number>`count(*) filter (where ${visits.priority} = 'emergency')`.mapWith(Number) })
      .from(visits)
      .where(and(live, sql`(${visits.arrivedAt} at time zone ${timeZone})::date = ${today}::date`)),
    db.select({ total: count() }).from(visits).where(and(live, sql`${visits.followUpDate} is not null and ${visits.followUpDoneAt} is null and ${visits.followUpDate} <= ${today}::date`)),
    db.select({ total: count() }).from(patients).where(and(eq(patients.schoolId, schoolId), isNull(patients.deletedAt), eq(patients.status, 'active'))),
    db.select({ day: arrivedDay, total: count() }).from(visits).where(and(live, since(from28))).groupBy(sql`1`),
    // restricted visits never put their complaint on a shared screen
    db.select({ label: visits.complaint, total: count() }).from(visits).where(and(live, isNull(visits.restrictedCategory), since(from30))).groupBy(visits.complaint).orderBy(desc(count())).limit(6),
    db.select({ priority: visits.priority, total: count() }).from(visits).where(and(live, since(from30))).groupBy(visits.priority),
    db
      .select({ label: schoolClasses.name, total: count() })
      .from(visits)
      .innerJoin(patients, eq(patients.id, visits.patientId))
      .innerJoin(schoolClasses, eq(schoolClasses.id, patients.schoolClassId))
      .where(and(live, since(from30)))
      .groupBy(schoolClasses.name, schoolClasses.level)
      .orderBy(desc(count()))
      .limit(8),
    db
      .select({ minutes: sql<string | null>`avg(extract(epoch from (${visits.calledAt} - ${visits.arrivedAt})) / 60)` })
      .from(visits)
      .where(and(live, sql`${visits.calledAt} is not null`, since(from30), lte(visits.calledAt, sql`now()`), gte(visits.calledAt, visits.arrivedAt))),
    db
      .select({
        emergencies: sql<number>`count(*) filter (where ${visits.priority} = 'emergency')`.mapWith(Number),
        longWaiting: sql<number>`count(*) filter (where ${visits.status} = 'waiting' and ${visits.arrivedAt} < now() - interval '30 minutes')`.mapWith(Number),
      })
      .from(visits)
      .where(and(live, inArray(visits.status, ['waiting', 'in_triage', 'with_clinician']))),
    db.select({ total: count() }).from(visits).where(and(live, sql`${visits.followUpDate} is not null and ${visits.followUpDoneAt} is null and ${visits.followUpDate} < ${today}::date`)),
  ]);

  const byDay = new Map(perDay.map((r) => [r.day, r.total]));
  const daily: DayCount[] = [];
  for (let i = 0; i < 14; i++) {
    const day = addDays(from14, i);
    daily.push({ day, total: byDay.get(day) ?? 0 });
  }
  let previousTotal = 0;
  for (let i = 0; i < 14; i++) previousTotal += byDay.get(addDays(from28, i)) ?? 0;

  const status = new Map(open.map((r) => [r.status, r.total]));
  const avg = wait[0]?.minutes == null ? null : Number(wait[0].minutes);
  return {
    waiting: (status.get('waiting') ?? 0) + (status.get('in_triage') ?? 0),
    withClinician: status.get('with_clinician') ?? 0,
    seenToday: today1[0]?.seen ?? 0,
    arrivedToday: today1[0]?.total ?? 0,
    emergenciesToday: today1[0]?.emergencies ?? 0,
    followUpsDue: followUps[0]?.total ?? 0,
    followUpsOverdue: overdueRows[0]?.total ?? 0,
    emergenciesOpen: urgentNow[0]?.emergencies ?? 0,
    longWaiting: urgentNow[0]?.longWaiting ?? 0,
    patientsTotal: patientsTotal[0]?.total ?? 0,
    daily,
    previousTotal,
    topComplaints: complaints,
    byPriority: priorities,
    byGroup: groups,
    avgWaitMinutes: avg !== null && Number.isFinite(avg) ? Math.round(avg) : null,
  };
}

/** The people waiting or with a clinician right now, oldest first, for the live queue card. */
export async function getLiveQueue(schoolId: number, limit = 6) {
  return db
    .select({
      id: visits.id,
      visitNo: visits.visitNo,
      priority: visits.priority,
      status: visits.status,
      complaint: visits.complaint,
      restricted: visits.restrictedCategory,
      arrivedAt: visits.arrivedAt,
      firstName: patients.firstName,
      lastName: patients.lastName,
    })
    .from(visits)
    .innerJoin(patients, eq(patients.id, visits.patientId))
    .where(and(eq(visits.schoolId, schoolId), isNull(visits.deletedAt), inArray(visits.status, ['waiting', 'in_triage', 'with_clinician'])))
    .orderBy(sql`case ${visits.priority} when 'emergency' then 0 when 'urgent' then 1 else 2 end`, visits.arrivedAt)
    .limit(limit);
}
