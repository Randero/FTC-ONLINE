import type { Metadata } from 'next';
import { requireSession } from '@/lib/auth/session';
import { getSettings } from '@/lib/settings';
import { PasswordForm } from './password-form';

export const metadata: Metadata = { title: 'Change password' };
export const dynamic = 'force-dynamic';

export default async function PasswordPage() {
  const session = await requireSession({ allowPasswordChange: true });
  const settings = await getSettings(session.user.schoolId);
  return (
    <main className="flex min-h-dvh items-center justify-center px-6 py-12">
      <div className="w-full max-w-sm space-y-6">
        <div className="space-y-2">
          <h1 className="font-display text-2xl font-semibold tracking-tight">{session.user.mustChangePassword ? 'Choose your own password' : 'Change password'}</h1>
          <p className="text-sm text-muted">
            {session.user.mustChangePassword ? 'The password you were given is temporary. Choose one only you know before you continue.' : 'Pick a new password for your account.'}
          </p>
        </div>
        <PasswordForm minLength={settings.password_min_length} />
      </div>
    </main>
  );
}
