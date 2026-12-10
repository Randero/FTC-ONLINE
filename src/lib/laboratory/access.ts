import 'server-only';
import { notFound } from 'next/navigation';
import { requirePermission, type StaffSession } from '@/lib/auth/session';
import type { PermissionKey } from '@/lib/auth/permissions.generated';
import { getTerms } from '@/lib/terminology';

/** The gate for every laboratory page and action: the right permission, and the laboratory switched on in the settings. */
export async function requireLaboratory(...keys: PermissionKey[]): Promise<StaffSession> {
  const session = await requirePermission(...keys);
  if (!(await getTerms(session.user.schoolId)).features.laboratory) notFound();
  return session;
}
