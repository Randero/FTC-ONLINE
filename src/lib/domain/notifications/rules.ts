/**
 * Alerts between staff: the kinds there are, and the rules for who gets what.
 * Nothing here touches the database or the mail server. Safe to import anywhere.
 *
 * Two ways to receive an alert: in the bell inside the system, and by email. A person can silence either for a kind
 * of alert, switch email off, set quiet hours (for example off duty at night) or mute everything for a few hours.
 * An urgent alert (an emergency) can still get through by email while quiet or muted, unless the person turns that off.
 */
import { z } from 'zod';

export const NOTIFICATION_KINDS = ['emergency_visit', 'patient_ready', 'lab_request', 'lab_result', 'prescription', 'follow_up_due', 'message', 'system'] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

export const KIND_INFO: Record<NotificationKind, { label: string; help: string }> = {
  emergency_visit: { label: 'Emergencies', help: 'A {person} signed in as an emergency.' },
  patient_ready: { label: 'Ready to be seen', help: 'Vital signs are done and the {person} is ready for a clinician.' },
  lab_request: { label: 'Laboratory requests', help: 'A test has been ordered for the laboratory to run.' },
  lab_result: { label: 'Laboratory results', help: 'A test you asked for has a result.' },
  prescription: { label: 'New prescriptions', help: 'A prescription is waiting at the pharmacy to be dispensed.' },
  follow_up_due: { label: 'Follow-ups due', help: 'A follow-up you are responsible for is due.' },
  message: { label: 'Messages from colleagues', help: 'A message another member of staff sent you.' },
  system: { label: 'System notices', help: 'Notices from the administrator.' },
};

export const PRIORITIES = ['normal', 'urgent'] as const;
export type Priority = (typeof PRIORITIES)[number];

export const isKind = (k: string): k is NotificationKind => (NOTIFICATION_KINDS as readonly string[]).includes(k);

export interface Preferences {
  emailEnabled: boolean;
  /** everything muted until this moment (ISO), or null */
  mutedUntil: string | null;
  quietEnabled: boolean;
  /** "HH:MM", 24 hour clock, in the clinic's time zone */
  quietStart: string;
  quietEnd: string;
  /** an urgent alert still goes out by email during quiet hours or a mute */
  urgentBypass: boolean;
  mutedApp: readonly string[];
  mutedEmail: readonly string[];
}

export const DEFAULT_PREFERENCES: Preferences = {
  emailEnabled: true,
  mutedUntil: null,
  quietEnabled: false,
  quietStart: '20:00',
  quietEnd: '07:00',
  urgentBypass: true,
  mutedApp: [],
  mutedEmail: [],
};

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/** Minutes since midnight on the clinic's clock. */
export function minutesNow(now: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now);
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? 0);
  const m = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
  return h * 60 + m;
}

/** Is `now` inside the quiet hours? Handles a window that crosses midnight (20:00 to 07:00). Equal times mean no window. */
export function inQuietHours(prefs: Pick<Preferences, 'quietEnabled' | 'quietStart' | 'quietEnd'>, now: Date, timeZone: string): boolean {
  if (!prefs.quietEnabled || !TIME.test(prefs.quietStart) || !TIME.test(prefs.quietEnd)) return false;
  const start = minutes(prefs.quietStart);
  const end = minutes(prefs.quietEnd);
  if (start === end) return false;
  const t = minutesNow(now, timeZone);
  return start < end ? t >= start && t < end : t >= start || t < end;
}

/** Is everything muted at this moment? */
export const isMuted = (prefs: Pick<Preferences, 'mutedUntil'>, now: Date): boolean => prefs.mutedUntil !== null && new Date(prefs.mutedUntil).getTime() > now.getTime();

export interface Delivery {
  /** shows in the bell */
  inApp: boolean;
  /** is sent by email (if the mail server is set up) */
  email: boolean;
  /** why email was held back, for the record */
  emailHeldBecause?: 'email_off' | 'kind_muted' | 'muted' | 'quiet_hours';
}

/** What to do with one alert for one person. */
export function decideDelivery(prefs: Preferences | null, kind: string, priority: Priority, now: Date, timeZone: string): Delivery {
  const p = prefs ?? DEFAULT_PREFERENCES;
  const inApp = !p.mutedApp.includes(kind);
  if (!p.emailEnabled) return { inApp, email: false, emailHeldBecause: 'email_off' };
  if (p.mutedEmail.includes(kind)) return { inApp, email: false, emailHeldBecause: 'kind_muted' };

  const mutedNow = isMuted(p, now);
  const quietNow = inQuietHours(p, now, timeZone);
  if ((mutedNow || quietNow) && !(priority === 'urgent' && p.urgentBypass)) {
    return { inApp, email: false, emailHeldBecause: mutedNow ? 'muted' : 'quiet_hours' };
  }
  return { inApp, email: true };
}

// ------------------------------------------------------------------------------------------------- mute choices

export const MUTE_CHOICES = ['off', '1h', '4h', '8h', 'tomorrow'] as const;
export type MuteChoice = (typeof MUTE_CHOICES)[number];
export const MUTE_LABELS: Record<MuteChoice, string> = {
  off: 'Not muted',
  '1h': 'Mute for 1 hour',
  '4h': 'Mute for 4 hours',
  '8h': 'Mute for 8 hours',
  tomorrow: 'Mute until tomorrow morning (07:00)',
};

/** When a chosen mute ends. "tomorrow" is 07:00 on the clinic's clock. Returns null for "off". */
export function muteUntil(choice: MuteChoice, now: Date, timeZone: string): Date | null {
  const hour = 60 * 60 * 1000;
  if (choice === 'off') return null;
  if (choice === '1h') return new Date(now.getTime() + hour);
  if (choice === '4h') return new Date(now.getTime() + 4 * hour);
  if (choice === '8h') return new Date(now.getTime() + 8 * hour);
  // minutes from now until the next 07:00 on the clinic's clock
  const t = minutesNow(now, timeZone);
  const target = 7 * 60;
  const wait = t < target ? target - t : 24 * 60 - t + target;
  return new Date(now.getTime() + wait * 60 * 1000);
}

// ------------------------------------------------------------------------------------------------- forms

const time = z.string().regex(TIME, 'Use the 24 hour form, for example 20:00.');

export const preferencesFormSchema = z.object({
  emailEnabled: z.boolean(),
  quietEnabled: z.boolean(),
  quietStart: time,
  quietEnd: time,
  urgentBypass: z.boolean(),
  mute: z.enum(MUTE_CHOICES),
  keepMute: z.boolean(),
  mutedApp: z.array(z.string()),
  mutedEmail: z.array(z.string()),
});

/** Reads the preferences form. Checked boxes are the alerts the person WANTS; the saved lists hold the ones they muted. */
export function parsePreferencesForm(form: FormData) {
  const wantApp = new Set(form.getAll('app').map(String));
  const wantEmail = new Set(form.getAll('email').map(String));
  const raw = {
    emailEnabled: form.get('emailEnabled') === 'on',
    quietEnabled: form.get('quietEnabled') === 'on',
    quietStart: String(form.get('quietStart') ?? ''),
    quietEnd: String(form.get('quietEnd') ?? ''),
    urgentBypass: form.get('urgentBypass') === 'on',
    mute: String(form.get('mute') ?? 'off'),
    keepMute: form.get('mute') === 'keep',
    mutedApp: NOTIFICATION_KINDS.filter((k) => !wantApp.has(k)),
    mutedEmail: NOTIFICATION_KINDS.filter((k) => !wantEmail.has(k)),
  };
  if (raw.keepMute) raw.mute = 'off';
  return preferencesFormSchema.safeParse(raw);
}

export const messageSchema = z.object({
  recipients: z.array(z.coerce.number().int().positive()).min(1, 'Choose at least one person.').max(50, 'At most 50 people at once.'),
  subject: z.string().trim().min(1, 'Write a subject.').max(150, 'At most 150 characters.'),
  body: z.string().trim().min(1, 'Write a message.').max(4000, 'At most 4000 characters.'),
  urgent: z.boolean(),
});

export function parseMessageForm(form: FormData) {
  return messageSchema.safeParse({
    recipients: form.getAll('recipients').map(String),
    subject: String(form.get('subject') ?? ''),
    body: String(form.get('body') ?? ''),
    urgent: form.get('urgent') === 'on',
  });
}
