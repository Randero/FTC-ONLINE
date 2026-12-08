import 'server-only';
import { cache } from 'react';
import { eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { settings as settingsTable } from '@/lib/db/schema';
import { DEFAULT_SETTINGS, type SettingKey, type Settings } from '@/lib/settings-defaults';

/** Defaults overridden by the school's own rows in the settings table. Numbers stay numbers. */
export const getSettings = cache(async (schoolId: number): Promise<Settings> => {
  const rows = await db.select({ key: settingsTable.key, value: settingsTable.value }).from(settingsTable).where(eq(settingsTable.schoolId, schoolId));
  return mergeSettings(rows);
});

export function mergeSettings(rows: { key: string; value: string | null }[]): Settings {
  const merged: Record<string, string | number> = { ...DEFAULT_SETTINGS };
  for (const { key, value } of rows) {
    if (!(key in DEFAULT_SETTINGS) || value === null) continue;
    const fallback = DEFAULT_SETTINGS[key as SettingKey];
    merged[key] = typeof fallback === 'number' ? (Number.isFinite(Number(value)) && value !== '' ? Number(value) : fallback) : value;
  }
  return merged as unknown as Settings;
}
