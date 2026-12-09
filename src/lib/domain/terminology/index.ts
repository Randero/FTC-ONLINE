/**
 * The words and switches that make this system a school clinic, a company clinic or a general clinic.
 *
 * Nothing here touches the database. The administrator picks a preset and can then change any word or switch;
 * only the differences from the preset are stored (see src/lib/terminology.ts). Safe to import anywhere.
 *
 * Wording is written with placeholders: "Sign in a {person}" becomes "Sign in a student" or "Sign in a patient".
 * `{person}` is the singular in lower case, `{Person}` capitalised, `{persons}` the plural, `{Patients}` the plural capitalised.
 */
import { z } from 'zod';

export const PRESETS = ['school', 'clinic'] as const;
export type Preset = (typeof PRESETS)[number];

export const PRESET_TITLES: Record<Preset, { title: string; description: string }> = {
  school: {
    title: 'School clinic',
    description: 'Students in classes and arms, houses and boarding, parents, terms, excuse slips, parent contact log, class notices and yearly promotion, plus the clinical parts.',
  },
  clinic: {
    title: 'General clinic (EMR)',
    description: 'Patients in departments, with next of kin and a ward with beds. The clinical parts only: no houses, boarding, terms, excuse slips, class notices or promotion.',
  },
};

/** A name for something, in the singular and the plural. */
export interface Noun {
  one: string;
  many: string;
}

/** The nouns an administrator can rename. The first column is the key used in `{placeholders}`. */
export const NOUN_KEYS = ['organisation', 'person', 'staffMember', 'group', 'subgroup', 'house', 'hostel', 'guardian', 'idNumber', 'period', 'head', 'sickbay', 'bed'] as const;
export type NounKey = (typeof NOUN_KEYS)[number];

export const NOUN_INFO: Record<NounKey, { label: string; help: string }> = {
  organisation: { label: 'The place', help: 'What the whole place is called, e.g. school or clinic.' },
  person: { label: 'The people looked after', help: 'The main kind of person on the register, e.g. student or patient.' },
  staffMember: { label: 'Staff', help: 'The second kind of person on the register, e.g. staff or employee.' },
  group: { label: 'Main grouping', help: 'How people are grouped, e.g. class or department.' },
  subgroup: { label: 'Smaller grouping', help: 'A division of the main grouping, e.g. arm or section.' },
  house: { label: 'House', help: 'A second way to group people, e.g. house, unit or team.' },
  hostel: { label: 'Residence', help: 'Where people stay overnight, e.g. hostel or ward.' },
  guardian: { label: 'Family contact', help: 'Who to call, e.g. parent or guardian, or next of kin.' },
  idNumber: { label: 'Identity number', help: 'The number the place gives each person, e.g. admission number or hospital number.' },
  period: { label: 'Reporting period', help: 'The span used for "frequent visitor" checks, e.g. term or quarter.' },
  head: { label: 'Head of the place', help: 'e.g. principal or medical director. Printed on letters and slips.' },
  sickbay: { label: 'Where people are kept in', help: 'The room or unit with beds for people kept in, e.g. sick bay, ward or observation room.' },
  bed: { label: 'Bed', help: 'One place to lie down in that room, e.g. bed or cot.' },
};

/** Whole phrases that cannot be built from a noun. */
export const PHRASE_KEYS = [
  'outcome.returned_to_class',
  'outcome.rest_in_hostel',
  'outcome.admitted',
  'source.teacher',
  'source.house_master',
  'source.parent',
  'archive.graduated',
  'notice.confidentiality',
  'notice.print_footer',
] as const;
export type PhraseKey = (typeof PHRASE_KEYS)[number];

export const PHRASE_INFO: Record<PhraseKey, { label: string; long?: boolean }> = {
  'outcome.returned_to_class': { label: 'Visit outcome: back to normal activity' },
  'outcome.rest_in_hostel': { label: 'Visit outcome: rest where they stay' },
  'outcome.admitted': { label: 'Visit outcome: kept for observation' },
  'source.teacher': { label: 'Who sent them: a teacher or colleague' },
  'source.house_master': { label: 'Who sent them: a house or residence carer' },
  'source.parent': { label: 'Who sent them: family' },
  'archive.graduated': { label: 'Why a record is archived: finished here' },
  'notice.confidentiality': { label: 'Confidentiality notice (page footer)', long: true },
  'notice.print_footer': { label: 'Footer printed on every document', long: true },
};

/**
 * Switches that show or hide a whole part of the system.
 * Two kinds: what is recorded about each person ('register'), and whole areas of the system ('module').
 */
export const FEATURE_KEYS = [
  'groups',
  'subgroups',
  'houses',
  'boarding',
  'admissionPeriod',
  'staffRecords',
  'promotion',
  'notices',
  'excuseSlips',
  'contactLog',
  'incidents',
  'sickBay',
  'pharmacy',
  'laboratory',
  'immunisation',
  'referrals',
  'emergency',
] as const;
export type FeatureKey = (typeof FEATURE_KEYS)[number];

export type FeatureSection = 'register' | 'module';
export const FEATURE_SECTIONS: Record<FeatureSection, { title: string; intro: string }> = {
  register: {
    title: 'What is recorded about each person',
    intro: 'Switch off what this place does not use. Records that already hold the information keep it; it is simply not shown.',
  },
  module: {
    title: 'Parts of the system',
    intro: 'Switch a whole area on or off. A part that is off disappears from the menu and from forms. Nothing is deleted: switch it back on and everything is still there.',
  },
};

export const FEATURE_INFO: Record<FeatureKey, { label: string; help: string; section: FeatureSection }> = {
  groups: { section: 'register', label: 'Group people (class or department)', help: 'Show the main grouping on records, filters and reports.' },
  subgroups: { section: 'register', label: 'Smaller groupings (arm or section)', help: 'Show the second level under the main grouping.' },
  houses: { section: 'register', label: 'Houses', help: 'Show a house, unit or team on each record.' },
  boarding: { section: 'register', label: 'Boarding and residences', help: 'Day or boarding status, hostels, and visit outcomes that depend on them.' },
  admissionPeriod: { section: 'register', label: 'Year of admission', help: 'Record the year each person joined.' },
  staffRecords: { section: 'register', label: 'A second kind of person (staff)', help: 'Allow records for staff as well as the main group.' },
  promotion: { section: 'register', label: 'Yearly promotion', help: 'The tool that moves a whole group up to the next one.' },
  notices: { section: 'module', label: 'Notices to a class or group', help: 'Send a health notice about a group to the people who look after it, such as class teachers. Needs grouping to be on.' },
  excuseSlips: { section: 'module', label: 'Excuse slips', help: 'Printed slips excusing someone from class or duty after a visit.' },
  contactLog: { section: 'module', label: 'Family contact log', help: 'A record of each call or message to a parent, guardian or next of kin.' },
  incidents: { section: 'module', label: 'Injuries and incidents', help: 'Record accidents and injuries, with what happened and what was done.' },
  sickBay: { section: 'module', label: 'Beds and admissions', help: 'The bed board, admitting people, shift handover and who is kept in.' },
  pharmacy: { section: 'module', label: 'Pharmacy', help: 'Medicines stock, dispensing, prescriptions and medication rounds.' },
  laboratory: { section: 'module', label: 'Laboratory', help: 'Test requests and results.' },
  immunisation: { section: 'module', label: 'Immunisation', help: 'Vaccination records, who is due, and campaigns.' },
  referrals: { section: 'module', label: 'Referrals', help: 'Referring people to a hospital and keeping the hospital directory.' },
  emergency: { section: 'module', label: 'Emergency', help: 'Emergency protocols, emergency records and first-aid kits.' },
};

export type Features = Record<FeatureKey, boolean>;

const SCHOOL_CONFIDENTIALITY =
  'This system holds confidential {person} health information protected under the Nigeria Data Protection Act 2023. Access is for authorised clinic and {organisation} staff only. Every view, change, print and export is recorded against your name. Do not share, copy or discuss records outside your duties.';
const CLINIC_CONFIDENTIALITY =
  'This system holds confidential {person} health information protected under the Nigeria Data Protection Act 2023. Access is for authorised {organisation} staff only. Every view, change, print and export is recorded against your name. Do not share, copy or discuss records outside your duties.';

interface PresetDefinition {
  nouns: Record<NounKey, Noun>;
  phrases: Record<PhraseKey, string>;
  features: Features;
}

const PRESET_DEFINITIONS: Record<Preset, PresetDefinition> = {
  school: {
    nouns: {
      organisation: { one: 'school', many: 'schools' },
      person: { one: 'student', many: 'students' },
      staffMember: { one: 'staff', many: 'staff' },
      group: { one: 'class', many: 'classes' },
      subgroup: { one: 'arm', many: 'arms' },
      house: { one: 'house', many: 'houses' },
      hostel: { one: 'hostel', many: 'hostels' },
      guardian: { one: 'parent or guardian', many: 'parents and guardians' },
      idNumber: { one: 'admission number', many: 'admission numbers' },
      period: { one: 'term', many: 'terms' },
      head: { one: 'principal', many: 'principals' },
      sickbay: { one: 'sick bay', many: 'sick bays' },
      bed: { one: 'bed', many: 'beds' },
    },
    phrases: {
      'outcome.returned_to_class': 'Returned to class',
      'outcome.rest_in_hostel': 'Rest in hostel',
      'outcome.admitted': 'Admitted to sick bay',
      'source.teacher': 'Sent by teacher',
      'source.house_master': 'Sent by house master / matron',
      'source.parent': 'Brought by parent',
      'archive.graduated': 'Graduated',
      'notice.confidentiality': SCHOOL_CONFIDENTIALITY,
      'notice.print_footer': 'CONFIDENTIAL: {person} health information. Handle in line with the Nigeria Data Protection Act 2023.',
    },
    features: {
      groups: true,
      subgroups: true,
      houses: true,
      boarding: true,
      admissionPeriod: true,
      staffRecords: true,
      promotion: true,
      notices: true,
      excuseSlips: true,
      contactLog: true,
      incidents: true,
      sickBay: true,
      pharmacy: true,
      laboratory: true,
      immunisation: true,
      referrals: true,
      emergency: true,
    },
  },
  clinic: {
    nouns: {
      organisation: { one: 'clinic', many: 'clinics' },
      person: { one: 'patient', many: 'patients' },
      staffMember: { one: 'staff', many: 'staff' },
      group: { one: 'department', many: 'departments' },
      subgroup: { one: 'section', many: 'sections' },
      house: { one: 'unit', many: 'units' },
      hostel: { one: 'ward', many: 'wards' },
      guardian: { one: 'next of kin', many: 'next of kin' },
      idNumber: { one: 'hospital number', many: 'hospital numbers' },
      period: { one: 'period', many: 'periods' },
      head: { one: 'medical director', many: 'medical directors' },
      sickbay: { one: 'ward', many: 'wards' },
      bed: { one: 'bed', many: 'beds' },
    },
    phrases: {
      'outcome.returned_to_class': 'Treated and discharged',
      'outcome.rest_in_hostel': 'Rest in ward',
      'outcome.admitted': 'Admitted for observation',
      'source.teacher': 'Sent by a colleague',
      'source.house_master': 'Sent by the ward or unit lead',
      'source.parent': 'Brought by family',
      'archive.graduated': 'Discharged',
      'notice.confidentiality': CLINIC_CONFIDENTIALITY,
      'notice.print_footer': 'CONFIDENTIAL: {person} health information. Handle in line with the Nigeria Data Protection Act 2023.',
    },
    features: {
      groups: true,
      subgroups: false,
      houses: false,
      boarding: false,
      admissionPeriod: false,
      staffRecords: true,
      promotion: false,
      notices: false,
      excuseSlips: false,
      contactLog: false,
      incidents: true,
      sickBay: true,
      pharmacy: true,
      laboratory: true,
      immunisation: true,
      referrals: true,
      emergency: true,
    },
  },
};

/** The default setup of a preset. Returns a copy. */
export function presetDefaults(preset: Preset): PresetDefinition {
  return structuredClone(PRESET_DEFINITIONS[preset]);
}

// ----------------------------------------------------------------------------------------------- what is stored

const text = (max: number) => z.string().trim().min(1, 'Cannot be empty.').max(max, `At most ${max} characters.`);
const nounSchema = z.object({ one: text(40), many: text(40) });
const nounShape = Object.fromEntries(NOUN_KEYS.map((k) => [k, nounSchema.optional()])) as Record<NounKey, z.ZodOptional<typeof nounSchema>>;
const phraseShape = Object.fromEntries(PHRASE_KEYS.map((k) => [k, text(600).optional()])) as Record<PhraseKey, z.ZodOptional<z.ZodString>>;
const featureShape = Object.fromEntries(FEATURE_KEYS.map((k) => [k, z.boolean().optional()])) as Record<FeatureKey, z.ZodOptional<z.ZodBoolean>>;

/** What is saved: the preset chosen and only what the administrator changed from it. */
export const storedVocabularySchema = z.object({
  preset: z.enum(PRESETS),
  nouns: z.object(nounShape).partial().default({}),
  phrases: z.object(phraseShape).partial().default({}),
  features: z.object(featureShape).partial().default({}),
});
export type StoredVocabulary = z.infer<typeof storedVocabularySchema>;

/** The words and switches in force: preset defaults with the administrator's changes on top. */
export interface Vocabulary {
  preset: Preset;
  nouns: Record<NounKey, Noun>;
  phrases: Record<PhraseKey, string>;
  features: Features;
}

export const DEFAULT_PRESET: Preset = 'school';

/** Reads stored JSON (or nothing) into a complete vocabulary. Bad or missing data falls back to the preset. */
export function resolveVocabulary(stored: unknown, fallbackPreset: Preset = DEFAULT_PRESET): Vocabulary {
  const parsed = storedVocabularySchema.safeParse(stored);
  const preset = parsed.success ? parsed.data.preset : fallbackPreset;
  const base = presetDefaults(preset);
  if (!parsed.success) return { preset, ...base };
  const { nouns, phrases, features } = parsed.data;
  for (const k of NOUN_KEYS) if (nouns[k]) base.nouns[k] = nouns[k]!;
  for (const k of PHRASE_KEYS) if (phrases[k]) base.phrases[k] = phrases[k]!;
  for (const k of FEATURE_KEYS) if (features[k] !== undefined) base.features[k] = features[k]!;
  return { preset, ...base };
}

/** Keeps only what differs from the preset, so changing the preset later does not leave stale copies behind. */
export function diffFromPreset(vocab: Vocabulary): StoredVocabulary {
  const base = presetDefaults(vocab.preset);
  const out: StoredVocabulary = { preset: vocab.preset, nouns: {}, phrases: {}, features: {} };
  for (const k of NOUN_KEYS) {
    if (vocab.nouns[k].one !== base.nouns[k].one || vocab.nouns[k].many !== base.nouns[k].many) out.nouns[k] = vocab.nouns[k];
  }
  for (const k of PHRASE_KEYS) if (vocab.phrases[k] !== base.phrases[k]) out.phrases[k] = vocab.phrases[k];
  for (const k of FEATURE_KEYS) if (vocab.features[k] !== base.features[k]) out.features[k] = vocab.features[k];
  return out;
}

// ----------------------------------------------------------------------------------------------- using the words

export const capitalise = (s: string): string => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

const isNounKey = (k: string): k is NounKey => (NOUN_KEYS as readonly string[]).includes(k);

/** Fills `{person}`, `{Person}`, `{persons}` and `{Patients}` in a piece of text. Unknown placeholders are left as written. */
export function fill(template: string, nouns: Record<NounKey, Noun>): string {
  return template.replace(/\{([A-Za-z]+)\}/g, (whole, raw: string) => {
    const lowerFirst = raw.charAt(0).toLowerCase() + raw.slice(1);
    const capital = raw.charAt(0) !== lowerFirst.charAt(0);
    let word: string | undefined;
    if (isNounKey(lowerFirst)) word = nouns[lowerFirst].one;
    else if (lowerFirst.endsWith('s') && isNounKey(lowerFirst.slice(0, -1))) word = nouns[lowerFirst.slice(0, -1) as NounKey].many;
    if (word === undefined) return whole;
    return capital ? capitalise(word) : word;
  });
}

/** Everything a page or component needs to speak in the place's own words. */
export interface Terms {
  vocab: Vocabulary;
  features: Features;
  /** Fills placeholders in a fixed piece of text: t('Sign in a {person}'). */
  t: (template: string) => string;
  one: (key: NounKey) => string;
  many: (key: NounKey) => string;
  /** A stored phrase with its own placeholders filled. */
  phrase: (key: PhraseKey) => string;
  /** The label for a patient's category code: 'student' is the main kind of person, 'staff' the second. */
  category: (code: string) => string;
}

/** Parts that only make sense when another is on: a smaller grouping, notices to a group or promotion need grouping. */
export const FEATURE_REQUIRES: Partial<Record<FeatureKey, FeatureKey>> = {
  subgroups: 'groups',
  notices: 'groups',
  promotion: 'groups',
};

/** The switches in force: a part that needs another one is off whenever that one is off. */
export function effectiveFeatures(features: Features): Features {
  const out = { ...features };
  for (const [key, needs] of Object.entries(FEATURE_REQUIRES) as [FeatureKey, FeatureKey][]) {
    if (!features[needs]) out[key] = false;
  }
  return out;
}

export function createTerms(vocab: Vocabulary): Terms {
  const t = (template: string) => fill(template, vocab.nouns);
  return {
    vocab,
    features: effectiveFeatures(vocab.features),
    t,
    one: (key) => capitalise(vocab.nouns[key].one),
    many: (key) => capitalise(vocab.nouns[key].many),
    phrase: (key) => t(vocab.phrases[key]),
    category: (code) => (code === 'staff' ? capitalise(vocab.nouns.staffMember.one) : capitalise(vocab.nouns.person.one)),
  };
}
