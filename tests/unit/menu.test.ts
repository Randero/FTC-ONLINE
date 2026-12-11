import { describe, expect, it } from 'vitest';
import { DEFAULT_ROLES, PERMISSION_KEYS } from '@/lib/auth/permissions.generated';
import { createTerms, presetDefaults, resolveVocabulary } from '@/lib/domain/terminology';
import { MENU, menuFor } from '@/lib/menu';

const school = createTerms(resolveVocabulary({ preset: 'school' }));
const clinic = createTerms(resolveVocabulary({ preset: 'clinic' }));

const leaves = MENU.flatMap((e) => ('children' in e ? e.children : [e]));

describe('menu', () => {
  it('only references permissions that exist', () => {
    const known = new Set<string>(PERMISSION_KEYS);
    for (const leaf of leaves) for (const key of leaf.perm) expect(known.has(key), `${leaf.label}: ${key}`).toBe(true);
  });

  it('has no duplicate links', () => {
    const hrefs = leaves.map((l) => l.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it('shows nothing to a user with no permissions', () => {
    expect(menuFor(new Set(), school)).toEqual([]);
  });

  it('shows every link to a user holding every permission', () => {
    const all = menuFor(new Set(PERMISSION_KEYS), school);
    const shown = all.flatMap((e) => ('children' in e ? e.children : [e]));
    expect(shown.length).toBe(leaves.length);
  });

  it('drops a group whose children are all hidden, and keeps only permitted children', () => {
    const view = menuFor(new Set(['patients.view']), school);
    const patients = view.find((e) => e.label === 'Patients');
    expect(patients && 'children' in patients ? patients.children.map((c) => c.label) : []).toEqual(['All patients']);
    expect(view.find((e) => e.label === 'Pharmacy')).toBeUndefined();
  });
});

describe('menu wording', () => {
  const labels = (terms: typeof school) =>
    menuFor(new Set(PERMISSION_KEYS), terms).flatMap((e) => ('children' in e ? e.children.map((c) => c.label) : [e.label]));

  it('speaks of students and classes in a school clinic', () => {
    const l = labels(school);
    expect(l).toContain('Sign in a student');
    expect(l).toContain('Class promotion');
    expect(l).toContain('Class notices');
    expect(l).toContain('Parent or guardian contact log');
    expect(l).toContain('School settings');
  });

  it('speaks of patients and departments in a general clinic, and drops promotion', () => {
    const l = labels(clinic);
    expect(l).toContain('Sign in a patient');
    expect(l).toContain('Clinic settings');
    expect(l).not.toContain('Department promotion');
  });

  it('shows school-only parts in a school clinic and hides them in a general clinic', () => {
    const schoolOnly = ['Excuse slips', 'Class notices', 'Parent or guardian contact log', 'Class promotion'];
    for (const item of schoolOnly) expect(labels(school), item).toContain(item);
    const clinicLabels = labels(clinic);
    for (const item of ['Excuse slips', 'Department notices', 'Next of kin contact log', 'Department promotion']) expect(clinicLabels, item).not.toContain(item);
    // the clinical parts stay in both
    for (const item of ['Visit queue', 'Dispensing queue', 'Waiting and results', 'Hospital referrals', 'Injuries and incidents']) {
      expect(labels(school), item).toContain(item);
      expect(clinicLabels, item).toContain(item);
    }
  });

  it('calls the bed area a sick bay in a school and a ward in a clinic', () => {
    const top = (terms: typeof school) => menuFor(new Set(PERMISSION_KEYS), terms).map((e) => e.label);
    expect(top(school)).toContain('Sick bay');
    expect(top(clinic)).toContain('Ward');
    expect(labels(school)).toContain('Who is in the sick bay');
    expect(labels(clinic)).toContain('Who is in the ward');
    expect(labels(clinic)).toContain('Bed board');
  });

  it('removes a whole area from the menu when its switch is off, and brings it back when on', () => {
    const without = (feature: keyof ReturnType<typeof presetDefaults>['features']) =>
      createTerms({ ...presetDefaults('clinic'), preset: 'clinic', features: { ...presetDefaults('clinic').features, [feature]: false } });
    const top = (terms: typeof school) => menuFor(new Set(PERMISSION_KEYS), terms).map((e) => e.label);
    const pairs = [
      ['pharmacy', 'Pharmacy'],
      ['laboratory', 'Laboratory'],
      ['immunisation', 'Immunisation'],
      ['referrals', 'Referrals'],
      ['emergency', 'Emergency'],
      ['sickBay', 'Ward'],
    ] as const;
    for (const [feature, label] of pairs) {
      expect(top(clinic), label).toContain(label);
      expect(top(without(feature)), label).not.toContain(label);
    }
  });

  it('keeps notices, smaller groupings and promotion off whenever grouping is off', () => {
    const t = createTerms({ ...presetDefaults('school'), preset: 'school', features: { ...presetDefaults('school').features, groups: false } });
    expect(t.features).toMatchObject({ groups: false, notices: false, subgroups: false, promotion: false });
    expect(labels(t)).not.toContain('Class promotion');
  });

  it('hides an item whose switch is off, and leaves no placeholder behind', () => {
    const noGroups = createTerms({ ...presetDefaults('school'), preset: 'school', features: { ...presetDefaults('school').features, groups: false } });
    expect(labels(noGroups)).not.toContain('Class notices');
    for (const l of [...labels(school), ...labels(clinic)]) expect(l).not.toMatch(/[{}]/);
  });
});

describe('default roles', () => {
  it('grants only known permissions', () => {
    const known = new Set<string>(PERMISSION_KEYS);
    for (const role of DEFAULT_ROLES) for (const key of role.permissions ?? []) expect(known.has(key), `${role.slug}: ${key}`).toBe(true);
  });
  it('has the nine roles of the PHP system with unique slugs', () => {
    expect(DEFAULT_ROLES).toHaveLength(9);
    expect(new Set(DEFAULT_ROLES.map((r) => r.slug)).size).toBe(9);
  });
});

describe('pages that exist', () => {
  it('has a page for every link the sidebar shows', async () => {
    const { existsSync } = await import('node:fs');
    const { BUILT_HREFS } = await import('@/lib/menu');
    for (const href of BUILT_HREFS) expect(existsSync(`src/app/(app)${href}/page.tsx`), href).toBe(true);
  });

  it('hides links to pages that do not exist yet, and groups left empty', async () => {
    const { onlyBuilt } = await import('@/lib/menu');
    const shown = onlyBuilt(menuFor(new Set(PERMISSION_KEYS), school));
    const hrefs = shown.flatMap((e) => ('children' in e ? e.children.map((c) => c.href) : [e.href]));
    expect(hrefs).toContain('/patients');
    expect(hrefs).toContain('/pharmacy/stock');
    // a module that is not rebuilt yet shows no links and no empty group
    expect(hrefs).not.toContain('/pharmacy/requisitions');
    const none = onlyBuilt(menuFor(new Set(PERMISSION_KEYS), school), new Set(['/patients']));
    expect(none.map((e) => e.label)).toEqual(['Patients']);
  });
});
