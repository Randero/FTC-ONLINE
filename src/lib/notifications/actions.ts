'use server';

import { and, eq, isNull } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { recordAudit } from '@/lib/audit';
import { requireSession } from '@/lib/auth/session';
import { getBranding } from '@/lib/branding';
import { db } from '@/lib/db';
import { notificationPreferences, notifications } from '@/lib/db/notifications-schema';
import { users } from '@/lib/db/schema';
import { env } from '@/lib/env';
import { muteUntil, parseMessageForm, parsePreferencesForm } from '@/lib/domain/notifications/rules';
import { notify } from './notify';
import { sendMail, smtpConfigured } from './mailer';
import { getPreferences } from './queries';

export interface NotifyFormState {
  errors?: Record<string, string>;
  message?: string;
  saved?: string;
}

const firstIssues = (issues: { path: PropertyKey[]; message: string }[]) => {
  const errors: Record<string, string> = {};
  for (const issue of issues) errors[String(issue.path[0])] ??= issue.message;
  return errors;
};

export async function markRead(id: number): Promise<void> {
  const session = await requireSession();
  await db.update(notifications).set({ readAt: new Date().toISOString() }).where(and(eq(notifications.id, id), eq(notifications.userId, session.user.id), isNull(notifications.readAt)));
  revalidatePath('/', 'layout');
}

export async function markAllRead(): Promise<void> {
  const session = await requireSession();
  await db.update(notifications).set({ readAt: new Date().toISOString() }).where(and(eq(notifications.userId, session.user.id), isNull(notifications.readAt)));
  revalidatePath('/', 'layout');
}

export async function savePreferences(_previous: NotifyFormState, form: FormData): Promise<NotifyFormState> {
  const session = await requireSession();
  const parsed = parsePreferencesForm(form);
  if (!parsed.success) return { errors: firstIssues(parsed.error.issues) };
  const d = parsed.data;

  const current = await getPreferences(session.user.id);
  const now = new Date();
  const mutedUntil = d.keepMute ? current.mutedUntil : (muteUntil(d.mute, now, env().CLINIC_TIMEZONE)?.toISOString() ?? null);
  const values = {
    emailEnabled: d.emailEnabled,
    mutedUntil,
    quietEnabled: d.quietEnabled,
    quietStart: d.quietStart,
    quietEnd: d.quietEnd,
    urgentBypass: d.urgentBypass,
    mutedApp: d.mutedApp,
    mutedEmail: d.mutedEmail,
    updatedAt: now.toISOString(),
  };
  await db.insert(notificationPreferences).values({ userId: session.user.id, ...values }).onConflictDoUpdate({ target: notificationPreferences.userId, set: values });
  await recordAudit({ event: 'update', schoolId: session.user.schoolId, userId: session.user.id, userName: session.user.name, type: 'notification_preferences', id: session.user.id, description: 'Changed own alert settings' });
  revalidatePath('/account/notifications');
  return { saved: 'Your alert settings are saved.' };
}

export async function sendMessage(_previous: NotifyFormState, form: FormData): Promise<NotifyFormState> {
  const session = await requireSession();
  const parsed = parseMessageForm(form);
  if (!parsed.success) return { errors: firstIssues(parsed.error.issues) };
  const d = parsed.data;

  const valid = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.schoolId, session.user.schoolId), eq(users.status, 'active'), isNull(users.deletedAt)));
  const ok = new Set(valid.map((v) => v.id));
  const recipients = d.recipients.filter((id) => ok.has(id) && id !== session.user.id);
  if (recipients.length === 0) return { errors: { recipients: 'Choose at least one colleague.' } };

  const brand = await getBranding();
  await notify({
    schoolId: session.user.schoolId,
    recipients,
    kind: 'message',
    priority: d.urgent ? 'urgent' : 'normal',
    title: d.subject,
    body: d.body,
    href: '/notifications',
    senderId: session.user.id,
    // a message is meant to be read in the mail: it carries what its sender wrote
    emailText: `${session.user.name} wrote:\n\n${d.body}`,
    organisation: brand.organisationName,
  });
  await recordAudit({ event: 'create', schoolId: session.user.schoolId, userId: session.user.id, userName: session.user.name, type: 'notifications', description: `Sent a message "${d.subject}" to ${recipients.length} colleague(s)${d.urgent ? ' (urgent)' : ''}` });
  revalidatePath('/notifications');
  return { saved: `Sent to ${recipients.length} ${recipients.length === 1 ? 'colleague' : 'colleagues'}.` };
}

/** Sends the signed-in user a test email, so they can see that mail works and that it reaches them. */
export async function sendTestEmail(): Promise<NotifyFormState> {
  const session = await requireSession();
  if (!smtpConfigured()) return { message: 'Outgoing mail is not set up yet. Ask the administrator to add the mail server settings.' };
  const brand = await getBranding();
  try {
    await sendMail({
      to: session.user.email,
      subject: 'Test alert',
      text: `Hello ${session.user.name.split(' ')[0]},\n\nThis is a test. If you can read it, clinic alerts will reach you at this address.`,
      organisation: brand.organisationName,
    });
    return { saved: `A test email was sent to ${session.user.email}.` };
  } catch (error) {
    return { message: `The mail server did not accept it: ${error instanceof Error ? error.message.slice(0, 200) : 'unknown problem'}` };
  }
}
