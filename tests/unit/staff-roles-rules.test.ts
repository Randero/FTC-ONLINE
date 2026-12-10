import { describe, expect, it } from 'vitest';
import { passwordProblem } from '@/lib/domain/auth/policy';
import { cleanPermissionKeys, roleEditProblem, type RoleEdit } from '@/lib/domain/roles/rules';
import { generateTemporaryPassword, isStaffLocked, staffChangeProblem, staffEditSchema, staffInputSchema, type StaffChange } from '@/lib/domain/staff/rules';

describe('staff input', () => {
  const ok = { name: 'Ada Obi', email: ' ADA@Clinic.Test ', roleId: '3' };
  it('reads a valid form, lower-casing the email and turning blanks into null', () => {
    const r = staffInputSchema.parse({ ...ok, phone: '', jobTitle: ' Nurse ', classId: '', houseId: '4' });
    expect(r).toMatchObject({ name: 'Ada Obi', email: 'ada@clinic.test', phone: null, jobTitle: 'Nurse', roleId: 3, classId: null, houseId: 4 });
  });
  it('refuses a bad name, email or role', () => {
    expect(staffInputSchema.safeParse({ ...ok, name: 'A' }).success).toBe(false);
    expect(staffInputSchema.safeParse({ ...ok, email: 'not-an-email' }).success).toBe(false);
    expect(staffInputSchema.safeParse({ ...ok, roleId: '' }).success).toBe(false);
    expect(staffInputSchema.safeParse({ ...ok, roleId: 'abc' }).success).toBe(false);
  });
  it('leaves the email out when editing', () => {
    expect(staffEditSchema.parse({ name: 'Ada Obi', roleId: '3', email: 'other@x.test' })).not.toHaveProperty('email');
  });
});

describe('temporary password', () => {
  const random = (n: number) => Math.floor(Math.random() * n);
  it('always passes the password policy and is long enough', () => {
    for (let i = 0; i < 200; i++) {
      const p = generateTemporaryPassword(random);
      expect(p).toHaveLength(14);
      expect(passwordProblem(p)).toBeNull();
      expect(p).not.toMatch(/[0OIl1]/);
    }
  });
  it('is different each time', () => {
    expect(new Set(Array.from({ length: 50 }, () => generateTemporaryPassword(random))).size).toBe(50);
  });
});

describe('who may change a staff account', () => {
  const base: StaffChange = { actorId: 1, actorIsSuperAdmin: true, targetId: 2, targetIsSuperAdmin: false, newRoleIsSuperAdmin: false, newStatus: 'active', activeSuperAdmins: 2 };
  it('allows an ordinary change', () => expect(staffChangeProblem(base)).toBeNull());
  it('stops anyone suspending or re-roling themselves', () => {
    expect(staffChangeProblem({ ...base, targetId: 1, newStatus: 'suspended' })).toMatch(/own account/);
    expect(staffChangeProblem({ ...base, targetId: 1, targetIsSuperAdmin: true, newRoleIsSuperAdmin: false })).toMatch(/own role/);
  });
  it('lets only a super admin touch a super admin', () => {
    expect(staffChangeProblem({ ...base, actorIsSuperAdmin: false, targetIsSuperAdmin: true, newRoleIsSuperAdmin: true })).toMatch(/Only a super admin/);
    expect(staffChangeProblem({ ...base, actorIsSuperAdmin: false, newRoleIsSuperAdmin: true })).toMatch(/Only a super admin/);
  });
  it('keeps at least one active super admin', () => {
    const last = { ...base, targetIsSuperAdmin: true, newRoleIsSuperAdmin: true, activeSuperAdmins: 1 };
    expect(staffChangeProblem({ ...last, newStatus: 'suspended' })).toMatch(/at least one/);
    expect(staffChangeProblem({ ...last, newRoleIsSuperAdmin: false })).toMatch(/at least one/);
    expect(staffChangeProblem({ ...last, activeSuperAdmins: 2, newStatus: 'suspended' })).toBeNull();
  });
});

describe('locked accounts', () => {
  const now = new Date('2026-12-10T10:00:00Z');
  it('is locked only until the lock time', () => {
    expect(isStaffLocked(null, now)).toBe(false);
    expect(isStaffLocked('2026-12-10T10:05:00Z', now)).toBe(true);
    expect(isStaffLocked('2026-12-10T09:55:00Z', now)).toBe(false);
  });
});

describe('role edits', () => {
  const edit: RoleEdit = { actorIsSuperAdmin: false, actorRoleId: 9, actorPermissions: new Set(['patients.view', 'visits.view', 'roles.manage']), roleId: 3, roleIsSuperAdmin: false, before: new Set(['patients.view']), after: ['patients.view', 'visits.view'] };
  it('cleans permission keys to known ones, once, in order', () => {
    expect(cleanPermissionKeys(['visits.view', 'bogus', 'patients.view', 'visits.view', new File([], 'x')])).toEqual(['patients.view', 'visits.view']);
  });
  it('allows giving permissions the editor holds', () => expect(roleEditProblem(edit)).toBeNull());
  it('refuses giving permissions the editor does not hold', () => {
    expect(roleEditProblem({ ...edit, after: ['patients.view', 'users.manage'] })).toMatch(/hold yourself/);
  });
  it('refuses taking away permissions the editor does not hold', () => {
    expect(roleEditProblem({ ...edit, before: new Set(['patients.view', 'audit.view']), after: ['patients.view'] })).toMatch(/do not hold/);
  });
  it('refuses editing your own role, but not for a super admin', () => {
    expect(roleEditProblem({ ...edit, roleId: 9 })).toMatch(/own role/);
    expect(roleEditProblem({ ...edit, roleId: 9, actorIsSuperAdmin: true })).toBeNull();
  });
  it('never allows changing the super admin role', () => {
    expect(roleEditProblem({ ...edit, actorIsSuperAdmin: true, roleIsSuperAdmin: true })).toMatch(/cannot be changed/);
  });
});
