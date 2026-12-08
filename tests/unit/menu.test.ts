import { describe, expect, it } from 'vitest';
import { DEFAULT_ROLES, PERMISSION_KEYS } from '@/lib/auth/permissions.generated';
import { MENU, menuFor } from '@/lib/menu';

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
    expect(menuFor(new Set())).toEqual([]);
  });

  it('shows every link to a user holding every permission', () => {
    const all = menuFor(new Set(PERMISSION_KEYS));
    const shown = all.flatMap((e) => ('children' in e ? e.children : [e]));
    expect(shown.length).toBe(leaves.length);
  });

  it('drops a group whose children are all hidden, and keeps only permitted children', () => {
    const view = menuFor(new Set(['patients.view']));
    const patients = view.find((e) => e.label === 'Patients');
    expect(patients && 'children' in patients ? patients.children.map((c) => c.label) : []).toEqual(['All patients']);
    expect(view.find((e) => e.label === 'Pharmacy')).toBeUndefined();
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
