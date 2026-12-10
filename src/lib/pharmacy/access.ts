import 'server-only';
import { notFound } from 'next/navigation';
import { requirePermission, type StaffSession } from '@/lib/auth/session';
import type { PermissionKey } from '@/lib/auth/permissions.generated';
import { getTerms } from '@/lib/terminology';

/** The gate for every pharmacy page and action: the right permission, and the pharmacy switched on in the settings. */
export async function requirePharmacy(...keys: PermissionKey[]): Promise<StaffSession> {
  const session = await requirePermission(...keys);
  if (!(await getTerms(session.user.schoolId)).features.pharmacy) notFound();
  return session;
}
