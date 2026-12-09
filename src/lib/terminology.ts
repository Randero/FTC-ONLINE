import 'server-only';
import { cache } from 'react';
import { and, eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { settings } from '@/lib/db/schema';
import { createTerms, diffFromPreset, resolveVocabulary, type Preset, type Terms, type Vocabulary } from '@/lib/domain/terminology';

/** The settings row that holds the wording and switches (a JSON text, see storedVocabularySchema). */
export const VOCABULARY_KEY = 'vocabulary';

export async function loadVocabulary(schoolId: number): Promise<Vocabulary> {
  const [row] = await db
    .select({ value: settings.value })
    .from(settings)
    .where(and(eq(settings.schoolId, schoolId), eq(settings.key, VOCABULARY_KEY)))
    .limit(1);
  let stored: unknown = null;
  if (row?.value) {
    try {
      stored = JSON.parse(row.value);
    } catch {
      stored = null;
    }
  }
  return resolveVocabulary(stored);
}

/** The words this place uses, for the current request. Cached so a page and its layout read the database once. */
export const getTerms = cache(async (schoolId: number): Promise<Terms> => createTerms(await loadVocabulary(schoolId)));

/** Saves a vocabulary (only its differences from the preset). Pass `tx` to save inside a transaction. */
export async function saveVocabulary(schoolId: number, vocab: Vocabulary, executor: Pick<typeof db, 'insert'> = db): Promise<void> {
  const value = JSON.stringify(diffFromPreset(vocab));
  const now = new Date().toISOString();
  await executor
    .insert(settings)
    .values({ schoolId, key: VOCABULARY_KEY, value, createdAt: now, updatedAt: now })
    .onConflictDoUpdate({ target: [settings.key, settings.schoolId], set: { value, updatedAt: now } });
}

export type { Preset };
