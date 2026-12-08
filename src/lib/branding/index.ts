import 'server-only';
import { cache } from 'react';
import { asc } from 'drizzle-orm';
import { db } from '@/lib/db';
import { schools } from '@/lib/db/schema';
import { getSettings } from '@/lib/settings';

export interface Branding {
  schoolId: number;
  schoolName: string;
  motto: string | null;
  address: string | null;
  systemName: string;
  confidentialityNotice: string;
}

/** The school's name, motto and the system name shown on the sign-in page and in the menu. */
export const getBranding = cache(async (): Promise<Branding> => {
  const [school] = await db.select().from(schools).orderBy(asc(schools.id)).limit(1);
  if (!school) {
    return { schoolId: 1, schoolName: 'School Clinic', motto: null, address: null, systemName: 'School Clinic', confidentialityNotice: '' };
  }
  const s = await getSettings(school.id);
  return {
    schoolId: school.id,
    schoolName: school.name,
    motto: school.motto,
    address: school.address,
    systemName: s.system_name.trim() || 'School Clinic',
    confidentialityNotice: s.confidentiality_notice,
  };
});
