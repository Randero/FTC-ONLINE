'use server';

import { eq, sql } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { recordAudit } from '@/lib/audit';
import { requireSession } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { users } from '@/lib/db/schema';
import { passwordProblem } from '@/lib/domain/auth/policy';
import { getSettings } from '@/lib/settings';
import { createSupabaseServer } from '@/lib/supabase/server';

export interface PasswordState {
  error?: string;
}

const schema = z.object({
  current: z.string().min(1, 'Enter your current password.'),
  next: z.string().min(1, 'Enter a new password.').max(200),
  confirm: z.string(),
});

export async function changePassword(_previous: PasswordState, form: FormData): Promise<PasswordState> {
  const session = await requireSession({ allowPasswordChange: true });
  const parsed = schema.safeParse({ current: form.get('current'), next: form.get('next'), confirm: form.get('confirm') });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the form and try again.' };
  const { current, next, confirm } = parsed.data;

  if (next !== confirm) return { error: 'The new password and its confirmation are not the same.' };
  if (next === current) return { error: 'Choose a password different from the current one.' };
  const settings = await getSettings(session.user.schoolId);
  const problem = passwordProblem(next, settings.password_min_length);
  if (problem) return { error: problem };

  const supabase = await createSupabaseServer();
  // prove it is really the account holder at the keyboard
  const check = await supabase.auth.signInWithPassword({ email: session.user.email, password: current });
  if (check.error) return { error: 'The current password is not correct.' };

  const { error } = await supabase.auth.updateUser({ password: next });
  if (error) return { error: error.message.includes('weak') ? 'That password is too easy to guess. Choose another.' : 'The password could not be changed. Please try again.' };

  await db.update(users).set({ mustChangePassword: false, passwordChangedAt: sql`now()` }).where(eq(users.id, session.user.id));
  await recordAudit({ event: 'update', schoolId: session.user.schoolId, userId: session.user.id, userName: session.user.name, type: 'users', id: session.user.id, description: 'Changed own password' });
  redirect('/dashboard');
}
