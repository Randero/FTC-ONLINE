'use server';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { z } from 'zod';
import { recordAudit } from '@/lib/audit';
import { db } from '@/lib/db';
import { users } from '@/lib/db/schema';
import { isLocked, registerFailure } from '@/lib/domain/auth/policy';
import { getSettings } from '@/lib/settings';
import { createSupabaseServer } from '@/lib/supabase/server';

export interface LoginState {
  error?: string;
  email?: string;
}

const schema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(1).max(200),
});

/** Same wording whether the address exists or not, so the form cannot be used to find out who has an account. */
const WRONG = 'The email or password is not correct.';

/** Only allow a return address inside this site. */
function safeNext(next: FormDataEntryValue | null): string {
  const value = typeof next === 'string' ? next : '';
  return value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/login') ? value : '/dashboard';
}

export async function signIn(_previous: LoginState, form: FormData): Promise<LoginState> {
  const parsed = schema.safeParse({ email: form.get('email'), password: form.get('password') });
  const typedEmail = String(form.get('email') ?? '').trim();
  if (!parsed.success) return { error: 'Enter your email address and password.', email: typedEmail };
  const { email, password } = parsed.data;

  const [staff] = await db
    .select()
    .from(users)
    .where(and(eq(users.email, email), isNull(users.deletedAt)))
    .limit(1);

  const settings = staff ? await getSettings(staff.schoolId) : null;
  const now = new Date();

  if (staff && settings) {
    const state = { failedAttempts: staff.failedLoginAttempts, lockedUntil: staff.lockedUntil ? new Date(staff.lockedUntil) : null };
    if (isLocked(state, now)) {
      const minutes = Math.max(1, Math.ceil((state.lockedUntil!.getTime() - now.getTime()) / 60_000));
      await recordAudit({ event: 'login_failed', schoolId: staff.schoolId, userId: staff.id, userName: staff.name, type: 'users', id: staff.id, description: 'Sign-in refused: account is locked' });
      return { error: `This account is locked after too many wrong passwords. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`, email };
    }
  }

  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  const profileMatches = !!staff && !!data.user && staff.authUserId === data.user.id;
  if (error || !data.user || !staff || !settings || !profileMatches) {
    if (data?.user) await supabase.auth.signOut();
    if (staff && settings) {
      const next = registerFailure(
        { failedAttempts: staff.failedLoginAttempts, lockedUntil: staff.lockedUntil ? new Date(staff.lockedUntil) : null },
        now,
        settings.max_login_attempts,
        settings.lockout_minutes,
      );
      await db
        .update(users)
        .set({ failedLoginAttempts: next.failedAttempts, lockedUntil: next.lockedUntil ? next.lockedUntil.toISOString() : null })
        .where(eq(users.id, staff.id));
      await recordAudit({
        event: 'login_failed',
        schoolId: staff.schoolId,
        userId: staff.id,
        userName: staff.name,
        type: 'users',
        id: staff.id,
        description: next.justLocked ? `Wrong password: account locked for ${settings.lockout_minutes} minutes` : 'Wrong password',
      });
      if (next.justLocked) {
        return { error: `Too many wrong passwords. This account is locked for ${settings.lockout_minutes} minutes.`, email };
      }
    } else {
      await recordAudit({ event: 'login_failed', description: 'Sign-in with an unknown email address' });
    }
    return { error: WRONG, email };
  }

  if (staff.status !== 'active') {
    await supabase.auth.signOut();
    await recordAudit({ event: 'login_failed', schoolId: staff.schoolId, userId: staff.id, userName: staff.name, type: 'users', id: staff.id, description: 'Sign-in refused: account is not active' });
    return { error: 'This account is not active. Please contact the clinic administrator.', email };
  }

  const h = await headers();
  const ip = h.get('x-forwarded-for')?.split(',')[0]?.trim() ?? h.get('x-real-ip');
  await db
    .update(users)
    .set({ failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: sql`now()`, lastLoginIp: ip?.slice(0, 45) ?? null })
    .where(eq(users.id, staff.id));
  await recordAudit({ event: 'login', schoolId: staff.schoolId, userId: staff.id, userName: staff.name, type: 'users', id: staff.id, description: 'Signed in' });

  const jar = await cookies();
  const secure = process.env.NODE_ENV === 'production';
  jar.set('clinic_idle_min', String(settings.idle_timeout_minutes), { httpOnly: true, sameSite: 'lax', secure, path: '/' });
  jar.set('clinic_seen', String(Date.now()), { httpOnly: true, sameSite: 'lax', secure, path: '/' });

  redirect(staff.mustChangePassword ? '/account/password' : safeNext(form.get('next')));
}

export async function signOut(): Promise<void> {
  const supabase = await createSupabaseServer();
  const { data } = await supabase.auth.getUser();
  if (data.user) {
    const [staff] = await db.select().from(users).where(eq(users.authUserId, data.user.id)).limit(1);
    if (staff) await recordAudit({ event: 'logout', schoolId: staff.schoolId, userId: staff.id, userName: staff.name, type: 'users', id: staff.id, description: 'Signed out' });
  }
  await supabase.auth.signOut();
  const jar = await cookies();
  jar.delete('clinic_seen');
  jar.delete('clinic_idle_min');
  redirect('/login');
}
