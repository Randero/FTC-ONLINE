import 'server-only';
import { and, count, desc, eq, gte, ilike, lt, max, or, sql, type SQL } from 'drizzle-orm';
import { db } from '@/lib/db';
import { auditLogs, roles, users } from '@/lib/db/schema';
import { AUDIT_PAGE_SIZE, type AuditFilters } from '@/lib/domain/audit/rules';
import { clinicLocalToDate } from '@/lib/time';

export interface AuditRow {
  id: number;
  at: string;
  event: string;
  userId: number | null;
  userName: string | null;
  type: string | null;
  recordId: number | null;
  patientId: number | null;
  description: string | null;
  ip: string | null;
  computer: string | null;
}

/**
 * Who may see which rows is decided here, not by the page: `scope.userId` set means "this person's own rows only",
 * whatever the filters say. Only the admin pages call this without it.
 */
export interface AuditScope {
  schoolId: number;
  userId?: number;
}

function conditions(scope: AuditScope, f: AuditFilters, timeZone: string): SQL[] {
  const c: SQL[] = [eq(auditLogs.schoolId, scope.schoolId)];
  if (scope.userId !== undefined) c.push(eq(auditLogs.userId, scope.userId));
  else if (f.userId) c.push(eq(auditLogs.userId, f.userId));
  if (f.event) c.push(eq(auditLogs.event, f.event));
  const from = f.from ? clinicLocalToDate(`${f.from}T00:00`, timeZone) : null;
  if (from) c.push(gte(auditLogs.createdAt, from.toISOString()));
  const to = f.to ? clinicLocalToDate(`${f.to}T00:00`, timeZone) : null;
  if (to) c.push(lt(auditLogs.createdAt, new Date(to.getTime() + 86_400_000).toISOString()));
  if (f.q) {
    const like = `%${f.q.replace(/[\\%_]/g, '\\$&')}%`;
    c.push(or(ilike(auditLogs.description, like), ilike(auditLogs.auditableType, like), ilike(auditLogs.userName, like))!);
  }
  return c;
}

const columns = {
  id: auditLogs.id,
  at: auditLogs.createdAt,
  event: auditLogs.event,
  userId: auditLogs.userId,
  userName: auditLogs.userName,
  type: auditLogs.auditableType,
  recordId: auditLogs.auditableId,
  patientId: auditLogs.patientId,
  description: auditLogs.description,
  ip: auditLogs.ipAddress,
  computer: auditLogs.computer,
};

export async function listAudit(scope: AuditScope, f: AuditFilters, timeZone: string): Promise<{ rows: AuditRow[]; total: number; pageCount: number }> {
  const where = and(...conditions(scope, f, timeZone));
  const [rows, totals] = await Promise.all([
    db.select(columns).from(auditLogs).where(where).orderBy(desc(auditLogs.createdAt), desc(auditLogs.id)).limit(AUDIT_PAGE_SIZE).offset((f.page - 1) * AUDIT_PAGE_SIZE),
    db.select({ total: count() }).from(auditLogs).where(where),
  ]);
  const total = totals[0]?.total ?? 0;
  return { rows, total, pageCount: Math.max(1, Math.ceil(total / AUDIT_PAGE_SIZE)) };
}

export interface AuditDetail extends AuditRow {
  oldValues: unknown;
  newValues: unknown;
  userAgent: string | null;
  url: string | null;
}

export async function getAuditEntry(scope: AuditScope, id: number): Promise<AuditDetail | null> {
  const [row] = await db
    .select({ ...columns, oldValues: auditLogs.oldValues, newValues: auditLogs.newValues, userAgent: auditLogs.userAgent, url: auditLogs.url })
    .from(auditLogs)
    .where(and(eq(auditLogs.id, id), eq(auditLogs.schoolId, scope.schoolId), scope.userId !== undefined ? eq(auditLogs.userId, scope.userId) : undefined))
    .limit(1);
  return row ?? null;
}

export interface StaffActivity {
  userId: number;
  name: string;
  role: string | null;
  status: string;
  actions: number;
  logins: number;
  changes: number;
  lastAt: string | null;
}

/** Every staff member with what they did in the period, busiest first. People who did nothing are listed too. */
export async function staffActivity(schoolId: number, f: AuditFilters, timeZone: string): Promise<StaffActivity[]> {
  const base = conditions({ schoolId }, { ...f, userId: null, q: '', event: null }, timeZone);
  const rows = await db
    .select({
      userId: users.id,
      name: users.name,
      role: roles.name,
      status: users.status,
      actions: count(auditLogs.id),
      logins: sql<number>`count(*) filter (where ${auditLogs.event} = 'login')`.mapWith(Number),
      changes: sql<number>`count(*) filter (where ${auditLogs.event} in ('create','update','delete','restore'))`.mapWith(Number),
      lastAt: max(auditLogs.createdAt),
    })
    .from(users)
    .leftJoin(roles, eq(roles.id, users.roleId))
    .leftJoin(auditLogs, and(eq(auditLogs.userId, users.id), ...base))
    .where(and(eq(users.schoolId, schoolId), sql`${users.deletedAt} is null`))
    .groupBy(users.id, roles.name)
    .orderBy(desc(count(auditLogs.id)), users.name);
  return rows;
}

export async function staffName(schoolId: number, userId: number): Promise<{ id: number; name: string; role: string | null; lastLoginAt: string | null } | null> {
  const [row] = await db
    .select({ id: users.id, name: users.name, role: roles.name, lastLoginAt: users.lastLoginAt })
    .from(users)
    .leftJoin(roles, eq(roles.id, users.roleId))
    .where(and(eq(users.id, userId), eq(users.schoolId, schoolId)))
    .limit(1);
  return row ?? null;
}
