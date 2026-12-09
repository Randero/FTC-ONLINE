import 'server-only';
import { cache } from 'react';
import { asc } from 'drizzle-orm';
import { db } from '@/lib/db';
import { schools } from '@/lib/db/schema';
import { createTerms, resolveVocabulary, type Terms } from '@/lib/domain/terminology';
import { getSettings } from '@/lib/settings';
import { getTerms } from '@/lib/terminology';

export interface Branding {
  schoolId: number;
  /** The name of the school or clinic (the `schools` row). */
  organisationName: string;
  motto: string | null;
  address: string | null;
  systemName: string;
  confidentialityNotice: string;
  terms: Terms;
}

/** The place's name, motto, system name and wording, for the sign-in page and the menu. Works before anything is set up. */
export const getBranding = cache(async (): Promise<Branding> => {
  const [school] = await db.select().from(schools).orderBy(asc(schools.id)).limit(1);
  if (!school) {
    const terms = createTerms(resolveVocabulary(null));
    return { schoolId: 1, organisationName: 'Clinic', motto: null, address: null, systemName: 'Clinic Management', confidentialityNotice: '', terms };
  }
  const [s, terms] = await Promise.all([getSettings(school.id), getTerms(school.id)]);
  return {
    schoolId: school.id,
    organisationName: school.name,
    motto: school.motto,
    address: school.address,
    systemName: s.system_name.trim() || 'Clinic Management',
    confidentialityNotice: terms.phrase('notice.confidentiality'),
    terms,
  };
});
