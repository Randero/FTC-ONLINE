import type { Metadata } from 'next';
import { requireSession } from '@/lib/auth/session';
import { listColleagues } from '@/lib/notifications/queries';
import { smtpConfigured } from '@/lib/notifications/mailer';
import { ComposeForm } from './compose-form';

export const metadata: Metadata = { title: 'Send a message' };

export default async function ComposePage() {
  const session = await requireSession();
  const colleagues = await listColleagues(session.user.schoolId, session.user.id);
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Send a message</h1>
        <p className="mt-1 text-sm text-muted">
          Your colleagues get it in their alerts bell{smtpConfigured() ? ' and by email' : ''}, following their own alert settings.
        </p>
      </div>
      {colleagues.length === 0 ? <p className="rounded-card bg-surface p-6 text-sm text-muted shadow-card">There are no other staff accounts yet.</p> : <ComposeForm colleagues={colleagues} mailReady={smtpConfigured()} />}
    </div>
  );
}
