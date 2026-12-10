import 'server-only';
import { and, count, desc, eq, isNull, ne, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { roles, users } from '@/lib/db/schema';
import { notificationPreferences, notifications } from '@/lib/db/notifications-schema';
import { DEFAULT_PREFERENCES, type Preferences } from '@/lib/domain/notifications/rules';

export interface AlertRow {
  id: number;
  kind: string;
  priority: string;
  title: string;
  body: string | null;
  href: string | null;
  read: boolean;
  createdAt: string;
  sender: string | null;
  emailStatus: string | null;
}

const rowOf = (r: { n: typeof notifications.$inferSelect; sender: string | null }): AlertRow => ({
  id: r.n.id,
  kind: r.n.kind,
  priority: r.n.priority,
  title: r.n.title,
  body: r.n.body,
  href: r.n.href,
  read: r.n.readAt !== null,
  createdAt: r.n.createdAt,
  sender: r.sender,
  emailStatus: r.n.emailStatus,
});

/** What the bell needs on every page: how many are unread and the latest few. */
export async function getBell(userId: number): Promise<{ unread: number; urgentUnread: number; latest: AlertRow[] }> {
  const [[counts], latest] = await Promise.all([
    db
      .select({ unread: count(), urgent: sql<number>`count(*) filter (where ${notifications.priority} = 'urgent')`.mapWith(Number) })
      .from(notifications)
      .where(and(eq(notifications.userId, userId), isNull(notifications.readAt))),
    db
      .select({ n: notifications, sender: users.name })
      .from(notifications)
      .leftJoin(users, eq(users.id, notifications.senderId))
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt))
      .limit(6),
  ]);
  return { unread: counts?.unread ?? 0, urgentUnread: counts?.urgent ?? 0, latest: latest.map(rowOf) };
}

export async function listAlerts(userId: number, opts: { unreadOnly?: boolean; limit?: number } = {}): Promise<AlertRow[]> {
  const rows = await db
    .select({ n: notifications, sender: users.name })
    .from(notifications)
    .leftJoin(users, eq(users.id, notifications.senderId))
    .where(and(eq(notifications.userId, userId), opts.unreadOnly ? isNull(notifications.readAt) : undefined))
    .orderBy(desc(notifications.createdAt))
    .limit(opts.limit ?? 60);
  return rows.map(rowOf);
}

export async function getPreferences(userId: number): Promise<Preferences> {
  const [r] = await db.select().from(notificationPreferences).where(eq(notificationPreferences.userId, userId)).limit(1);
  if (!r) return DEFAULT_PREFERENCES;
  return {
    emailEnabled: r.emailEnabled,
    mutedUntil: r.mutedUntil,
    quietEnabled: r.quietEnabled,
    quietStart: r.quietStart,
    quietEnd: r.quietEnd,
    urgentBypass: r.urgentBypass,
    mutedApp: r.mutedApp,
    mutedEmail: r.mutedEmail,
  };
}

/** Other active staff a message can go to. */
export async function listColleagues(schoolId: number, selfId: number) {
  return db
    .select({ id: users.id, name: users.name, role: roles.name, jobTitle: users.jobTitle })
    .from(users)
    .leftJoin(roles, eq(roles.id, users.roleId))
    .where(and(eq(users.schoolId, schoolId), eq(users.status, 'active'), isNull(users.deletedAt), ne(users.id, selfId)))
    .orderBy(users.name);
}
