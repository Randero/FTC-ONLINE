import type { Metadata } from 'next';
import { requirePermission } from '@/lib/auth/session';
import { applyPreset, currentWordingValues, saveProfile, saveWording } from '@/lib/admin/actions';
import { getProfile } from '@/lib/admin/queries';
import { getSettings } from '@/lib/settings';
import { getTerms } from '@/lib/terminology';
import { PresetPicker, ProfileForm, WordingForm } from './settings-forms';

export const metadata: Metadata = { title: 'Settings' };

export default async function SettingsPage() {
  const session = await requirePermission('settings.manage');
  const schoolId = session.user.schoolId;
  const [profile, settings, terms, wording] = await Promise.all([getProfile(schoolId), getSettings(schoolId), getTerms(schoolId), currentWordingValues(schoolId)]);

  const initialProfile: Record<string, string> = {
    name: profile?.name ?? '',
    shortName: profile?.shortName ?? '',
    systemName: settings.system_name,
    motto: profile?.motto ?? '',
    headName: profile?.principalName ?? '',
    phone: profile?.phone ?? '',
    email: profile?.email ?? '',
    website: profile?.website ?? '',
    address: profile?.address ?? '',
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">{terms.t('{Organisation} settings')}</h1>
        <p className="mt-1 text-sm text-muted">
          The same system serves a school clinic or a general clinic. Choose how it is used first, then adjust the words and parts, then fill in the profile.
        </p>
      </div>
      <PresetPicker action={applyPreset} current={terms.vocab.preset} />
      <WordingForm action={saveWording} initial={wording} />
      <ProfileForm action={saveProfile} initial={initialProfile} />
    </div>
  );
}
