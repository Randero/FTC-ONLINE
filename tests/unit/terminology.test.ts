import { describe, expect, it } from 'vitest';
import {
  capitalise,
  createTerms,
  diffFromPreset,
  FEATURE_KEYS,
  fill,
  NOUN_KEYS,
  PHRASE_KEYS,
  presetDefaults,
  PRESETS,
  resolveVocabulary,
  storedVocabularySchema,
} from '@/lib/domain/terminology';
import { outcomeLabel, outcomeOptions, sentByLabel, sentByOptions } from '@/lib/domain/visits/rules';
import { archiveLabel } from '@/lib/domain/patients/rules';

const school = createTerms(resolveVocabulary({ preset: 'school' }));
const clinic = createTerms(resolveVocabulary({ preset: 'clinic' }));

describe('presets', () => {
  it('define every noun, phrase and switch', () => {
    for (const preset of PRESETS) {
      const d = presetDefaults(preset);
      for (const k of NOUN_KEYS) expect(d.nouns[k].one && d.nouns[k].many, `${preset} ${k}`).toBeTruthy();
      for (const k of PHRASE_KEYS) expect(d.phrases[k], `${preset} ${k}`).toBeTruthy();
      for (const k of FEATURE_KEYS) expect(typeof d.features[k]).toBe('boolean');
    }
  });

  it('leave no placeholder unresolved in any phrase', () => {
    for (const t of [school, clinic]) for (const k of PHRASE_KEYS) expect(t.phrase(k), k).not.toMatch(/[{}]/);
  });

  it('turn school-only parts off for a general clinic', () => {
    expect(clinic.features).toMatchObject({ boarding: false, houses: false, subgroups: false, promotion: false, admissionPeriod: false, groups: true });
    expect(school.features).toMatchObject({ boarding: true, houses: true, subgroups: true, promotion: true });
  });
});

describe('fill', () => {
  const nouns = presetDefaults('school').nouns;
  it('fills singular, capitalised and plural forms', () => {
    expect(fill('Sign in a {person}', nouns)).toBe('Sign in a student');
    expect(fill('{Person} list', nouns)).toBe('Student list');
    expect(fill('All {persons}', nouns)).toBe('All students');
    expect(fill('{Groups}', nouns)).toBe('Classes');
  });
  it('handles an irregular plural and a multi-word noun', () => {
    expect(fill('{idNumber}', nouns)).toBe('admission number');
    expect(fill('{IdNumbers}', nouns)).toBe('Admission numbers');
    expect(fill('{guardians}', nouns)).toBe('parents and guardians');
  });
  it('leaves unknown placeholders and plain braces alone', () => {
    expect(fill('{nothing} and {persona}', nouns)).toBe('{nothing} and {persona}');
    expect(fill('no placeholders', nouns)).toBe('no placeholders');
  });
  it('capitalises only the first letter', () => {
    expect(capitalise('next of kin')).toBe('Next of kin');
    expect(capitalise('')).toBe('');
  });
});

describe('resolveVocabulary', () => {
  it('falls back to the school preset when nothing is stored or the data is damaged', () => {
    expect(resolveVocabulary(null).preset).toBe('school');
    expect(resolveVocabulary({ preset: 'hotel' }).preset).toBe('school');
    expect(resolveVocabulary('garbage').nouns.person.one).toBe('student');
  });

  it('puts the administrator\'s changes on top of the preset', () => {
    const v = resolveVocabulary({ preset: 'clinic', nouns: { group: { one: 'ward', many: 'wards' } }, features: { subgroups: true }, phrases: { 'archive.graduated': 'Recovered' } });
    expect(v.nouns.group).toEqual({ one: 'ward', many: 'wards' });
    expect(v.nouns.person.one).toBe('patient');
    expect(v.features.subgroups).toBe(true);
    expect(v.features.boarding).toBe(false);
    expect(createTerms(v).phrase('archive.graduated')).toBe('Recovered');
  });

  it('stores only the differences, so a preset change later is not undone by old copies', () => {
    const v = resolveVocabulary({ preset: 'clinic', nouns: { group: { one: 'ward', many: 'wards' } } });
    expect(diffFromPreset(v)).toEqual({ preset: 'clinic', nouns: { group: { one: 'ward', many: 'wards' } }, phrases: {}, features: {} });
    expect(diffFromPreset(resolveVocabulary({ preset: 'school' }))).toEqual({ preset: 'school', nouns: {}, phrases: {}, features: {} });
  });

  it('round-trips through JSON', () => {
    const v = resolveVocabulary({ preset: 'school', features: { houses: false } });
    const again = resolveVocabulary(JSON.parse(JSON.stringify(diffFromPreset(v))));
    expect(again).toEqual(v);
  });

  it('rejects an empty or over-long word when saving', () => {
    expect(storedVocabularySchema.safeParse({ preset: 'school', nouns: { group: { one: '', many: 'x' } } }).success).toBe(false);
    expect(storedVocabularySchema.safeParse({ preset: 'school', nouns: { group: { one: 'x'.repeat(41), many: 'x' } } }).success).toBe(false);
    expect(storedVocabularySchema.safeParse({ preset: 'school', nouns: { group: { one: ' ward ', many: 'wards' } } }).data?.nouns.group?.one).toBe('ward');
  });
});

describe('words for the clinic screens', () => {
  it('labels the two kinds of person', () => {
    expect(school.category('student')).toBe('Student');
    expect(clinic.category('student')).toBe('Patient');
    expect(school.category('staff')).toBe('Staff');
  });

  it('offers visit outcomes in the place\'s words, without hostel rest where there is no boarding', () => {
    expect(outcomeOptions(school).map((o) => o.label)).toEqual(['Returned to class', 'Rest in hostel', 'Admitted to sick bay', 'Sent home', 'Referred to hospital']);
    expect(outcomeOptions(clinic).map((o) => o.label)).toEqual(['Treated and discharged', 'Admitted for observation', 'Sent home', 'Referred to hospital']);
    // an old visit that ended in a hostel still reads properly after boarding is switched off
    expect(outcomeLabel(clinic, 'rest_in_hostel')).toBe('Rest in ward');
    expect(outcomeLabel(school, null)).toBe('');
  });

  it('offers who-sent-them choices, hiding the house carer where there are no houses or boarding', () => {
    expect(sentByOptions(school).map((o) => o.value)).toEqual(['self', 'teacher', 'house_master', 'parent', 'other']);
    expect(sentByOptions(clinic).map((o) => o.value)).toEqual(['self', 'teacher', 'parent', 'other']);
    expect(sentByLabel(clinic, 'parent')).toBe('Brought by family');
    expect(sentByLabel(clinic, 'unknown_code')).toBe('unknown_code');
  });

  it('names why a record was archived', () => {
    expect(archiveLabel(school, 'graduated')).toBe('Graduated');
    expect(archiveLabel(clinic, 'graduated')).toBe('Discharged');
    expect(archiveLabel(clinic, 'transferred')).toBe('Transferred');
  });
});
