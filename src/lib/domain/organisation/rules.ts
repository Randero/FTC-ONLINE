/**
 * Rules for the administration screens that make the system fit a school or a clinic: the organisation's profile,
 * its wording and switches, and the lists people are grouped by. Pure functions: no I/O.
 */
import { z } from 'zod';
import {
  FEATURE_KEYS,
  NOUN_KEYS,
  PHRASE_KEYS,
  PRESETS,
  presetDefaults,
  resolveVocabulary,
  storedVocabularySchema,
  type Vocabulary,
} from '@/lib/domain/terminology';

const empty = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? undefined : v);
const optionalText = (max: number) => z.preprocess(empty, z.string().trim().max(max, `At most ${max} characters.`).optional());

export const profileInputSchema = z.object({
  name: z.string().trim().min(1, 'The name is required.').max(255, 'At most 255 characters.'),
  shortName: optionalText(60),
  motto: optionalText(255),
  address: optionalText(500),
  phone: optionalText(40),
  email: z.preprocess(empty, z.email('Enter a valid email address.').max(255).optional()),
  website: optionalText(255),
  headName: optionalText(255),
  systemName: z.string().trim().min(1, 'The system name is required.').max(60, 'At most 60 characters.'),
});
export type ProfileInput = z.infer<typeof profileInputSchema>;

/** The field names the wording form uses, so the page and the parser cannot drift apart. */
export const nounField = (key: string, part: 'one' | 'many') => `noun.${key}.${part}`;
export const phraseField = (key: string) => `phrase.${key}`;
export const featureField = (key: string) => `feature.${key}`;

type Values = Record<string, string>;

/**
 * Reads the wording form. Every word must be filled in; a switch is on when its box was ticked.
 * Returns the vocabulary in force, or one message per field that failed.
 */
export function parseVocabularyForm(values: Values): { ok: true; vocab: Vocabulary } | { ok: false; errors: Record<string, string> } {
  const preset = (PRESETS as readonly string[]).includes(values.preset ?? '') ? (values.preset as (typeof PRESETS)[number]) : null;
  if (!preset) return { ok: false, errors: { preset: 'Choose a starting point.' } };

  const candidate = {
    preset,
    nouns: Object.fromEntries(NOUN_KEYS.map((k) => [k, { one: values[nounField(k, 'one')] ?? '', many: values[nounField(k, 'many')] ?? '' }])),
    phrases: Object.fromEntries(PHRASE_KEYS.map((k) => [k, values[phraseField(k)] ?? ''])),
    features: Object.fromEntries(FEATURE_KEYS.map((k) => [k, values[featureField(k)] === 'on'])),
  };
  const parsed = storedVocabularySchema.safeParse(candidate);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const [group, key, part] = issue.path as [string, string, string | undefined];
      const field = group === 'nouns' ? nounField(key, (part as 'one' | 'many') ?? 'one') : group === 'phrases' ? phraseField(key) : featureField(key);
      errors[field] ??= issue.message;
    }
    return { ok: false, errors };
  }
  return { ok: true, vocab: resolveVocabulary(parsed.data) };
}

/** A vocabulary written back as the form's field values (used to show saved or typed values again). */
export function vocabularyToValues(vocab: Vocabulary): Values {
  const out: Values = { preset: vocab.preset };
  for (const k of NOUN_KEYS) {
    out[nounField(k, 'one')] = vocab.nouns[k].one;
    out[nounField(k, 'many')] = vocab.nouns[k].many;
  }
  for (const k of PHRASE_KEYS) out[phraseField(k)] = vocab.phrases[k];
  for (const k of FEATURE_KEYS) if (vocab.features[k]) out[featureField(k)] = 'on';
  return out;
}

/** The vocabulary of a preset with nothing changed. */
export const freshVocabulary = (preset: (typeof PRESETS)[number]): Vocabulary => ({ preset, ...presetDefaults(preset) });

// ------------------------------------------------------------------------------------------------- lists

export const LISTS = ['groups', 'subgroups', 'houses', 'hostels'] as const;
export type ListName = (typeof LISTS)[number];
export const isListName = (v: unknown): v is ListName => (LISTS as readonly string[]).includes(String(v));

const name = z.string().trim().min(1, 'The name is required.').max(100, 'At most 100 characters.');
const level = z.preprocess(empty, z.coerce.number({ error: 'Enter a whole number.' }).int('Enter a whole number.').min(0, 'Between 0 and 99.').max(99, 'Between 0 and 99.').default(1));

/** What each list asks for when adding or renaming an entry. */
export const listItemSchemas = {
  groups: z.object({ name, level }),
  subgroups: z.object({ name }),
  houses: z.object({ name, colour: optionalText(30) }),
  hostels: z.object({
    name,
    gender: z.preprocess(empty, z.enum(['male', 'female', 'mixed'], { error: 'Choose male, female or mixed.' }).default('mixed')),
    capacity: z.preprocess(empty, z.coerce.number({ error: 'Enter a whole number.' }).int('Enter a whole number.').min(1, 'At least 1.').max(5000, 'At most 5000.').optional()),
  }),
} as const;

/** Names are compared without regard to case or surrounding space, so "jss1" and "JSS1 " are the same entry. */
export const sameName = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();
