import type { Metadata } from 'next';
import { requireSession } from '@/lib/auth/session';
import { env } from '@/lib/env';
import { smtpConfigured } from '@/lib/notifications/mailer';
import { isMuted } from '@/lib/domain/notifications/rules';
import { getPreferences } from '@/lib/notifications/queries';
import { formatDateTime } from '@/lib/time';
import { PreferencesForm } from './preferences-form';

export const metadata: Metadata = { title: 'Alert settings' };

export default async function AlertSettingsPage() {
  const session = await requireSession();
  const prefs = await getPreferences(session.user.id);
  const mutedUntil = isMuted(prefs, new Date()) && prefs.mutedUntil ? formatDateTime(prefs.mutedUntil, env().CLINIC_TIMEZONE) : null;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Alert settings</h1>
        <p className="mt-1 text-sm text-muted">Decide what reaches you and when, so you are not disturbed when you are off duty. These choices are yours alone.</p>
      </div>
      <PreferencesForm prefs={prefs} mutedUntil={mutedUntil} email={session.user.email} mailReady={smtpConfigured()} />
    </div>
  );
}
