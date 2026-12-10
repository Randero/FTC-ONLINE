import 'server-only';
import { after } from 'next/server';
import { and, eq, inArray, isNull, or } from 'drizzle-orm';
import { db } from '@/lib/db';
import { permissionRole, permissions, roles, users } from '@/lib/db/schema';
import { notificationPreferences, notifications } from '@/lib/db/notifications-schema';
import { env } from '@/lib/env';
import { decideDelivery, type NotificationKind, type Preferences, type Priority } from '@/lib/domain/notifications/rules';
import type { PermissionKey } from '@/lib/auth/permissions.generated';
import { sendMail, smtpConfigured } from './mailer';

export interface NotifyInput {
  schoolId: number;
  /** user ids; duplicates and people who are not active staff are dropped */
  recipients: readonly number[];
  kind: NotificationKind;
  priority?: Priority;
  /** shown in the bell and on the alerts page; may name a patient */
  title: string;
  body?: string;
  /** a path inside the system, for example /clinic/visits/12 */
  href?: string;
  patientId?: number;
  senderId?: number;
  /**
   * What the EMAIL says. Never put patient names or details here: email is not a safe place for health information.
   * Default: "{title}" only, with a link back into the system.
   */
  emailText?: string;
  /** the name used in the email header */
  organisation: string;
}

/** Active staff who hold a permission (a super admin holds them all). */
export async function usersWithPermission(schoolId: number, ...keys: PermissionKey[]): Promise<number[]> {
  const holders = await db
    .select({ id: users.id })
    .from(users)
    .innerJoin(roles, eq(roles.id, users.roleId))
    .leftJoin(permissionRole, eq(permissionRole.roleId, roles.id))
    .leftJoin(permissions, eq(permissions.id, permissionRole.permissionId))
    .where(and(eq(users.schoolId, schoolId), eq(users.status, 'active'), isNull(users.deletedAt), or(eq(roles.slug, 'super_admin'), inArray(permissions.key, keys as string[]))));
  return [...new Set(holders.map((h) => h.id))];
}

const toPreferences = (r: typeof notificationPreferences.$inferSelect): Preferences => ({
  emailEnabled: r.emailEnabled,
  mutedUntil: r.mutedUntil,
  quietEnabled: r.quietEnabled,
  quietStart: r.quietStart,
  quietEnd: r.quietEnd,
  urgentBypass: r.urgentBypass,
  mutedApp: r.mutedApp,
  mutedEmail: r.mutedEmail,
});

/**
 * Sends an alert to some staff, following each person's own choices (see domain/notifications/rules).
 * The bell entries are saved at once; emails go out just after the response so the nurse is never kept waiting.
 * It never throws: a failed alert must not stop clinical work, so a problem is only logged.
 */
export async function notify(input: NotifyInput): Promise<void> {
  try {
    const priority: Priority = input.priority ?? 'normal';
    const wanted = [...new Set(input.recipients)].filter((id) => id !== input.senderId);
    if (wanted.length === 0) return;

    const people = await db
      .select({ id: users.id, email: users.email, name: users.name })
      .from(users)
      .where(and(inArray(users.id, wanted), eq(users.schoolId, input.schoolId), eq(users.status, 'active'), isNull(users.deletedAt)));
    if (people.length === 0) return;

    const prefRows = await db.select().from(notificationPreferences).where(inArray(notificationPreferences.userId, people.map((p) => p.id)));
    const prefs = new Map(prefRows.map((r) => [r.userId, toPreferences(r)]));
    const now = new Date();
    const mailReady = smtpConfigured();

    const plan = people.map((p) => ({ person: p, delivery: decideDelivery(prefs.get(p.id) ?? null, input.kind, priority, now, env().CLINIC_TIMEZONE) }));
    const inserted = await db
      .insert(notifications)
      .values(
        plan.map(({ person, delivery }) => ({
          schoolId: input.schoolId,
          userId: person.id,
          senderId: input.senderId ?? null,
          kind: input.kind,
          priority,
          title: input.title,
          body: input.body ?? null,
          href: input.href ?? null,
          patientId: input.patientId ?? null,
          // an alert the person silenced in the bell is kept in their history, already read
          readAt: delivery.inApp ? null : now.toISOString(),
          emailStatus: !delivery.email ? (delivery.emailHeldBecause === 'email_off' ? 'off' : 'held') : mailReady ? null : 'off',
        })),
      )
      .returning({ id: notifications.id, userId: notifications.userId });

    if (!mailReady) return;
    const toEmail = plan.filter((x) => x.delivery.email);
    if (toEmail.length === 0) return;
    const idFor = new Map(inserted.map((r) => [r.userId, r.id]));
    const send = async () => {
      const link = input.href ? { label: 'Open in the system', url: new URL(input.href, env().NEXT_PUBLIC_APP_URL).toString() } : undefined;
      await Promise.allSettled(
        toEmail.map(async ({ person }) => {
          const id = idFor.get(person.id);
          try {
            await sendMail({
              to: person.email,
              subject: input.title,
              text: input.emailText ?? 'Something needs your attention in the clinic system.',
              link,
              urgent: priority === 'urgent',
              organisation: input.organisation,
            });
            if (id) await db.update(notifications).set({ emailStatus: 'sent' }).where(eq(notifications.id, id));
          } catch (error) {
            const reason = error instanceof Error ? error.message.slice(0, 300) : 'Could not send.';
            if (id) await db.update(notifications).set({ emailStatus: 'failed', emailError: reason }).where(eq(notifications.id, id));
          }
        }),
      );
    };
    try {
      after(send);
    } catch {
      // not inside a request (a script or a test): send now
      await send();
    }
  } catch (error) {
    console.error('Could not send an alert:', error instanceof Error ? error.message : error);
  }
}
