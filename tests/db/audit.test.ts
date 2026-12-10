import { beforeAll, describe, expect, it } from 'vitest';
import { getAuditEntry, listAudit, staffActivity } from '@/lib/audit/queries';
import { db } from '@/lib/db';
import { auditLogs, schools, users } from '@/lib/db/schema';
import { parseAuditFilters } from '@/lib/domain/audit/rules';

const url = process.env.TEST_DATABASE_URL ? process.env.DATABASE_URL : undefined;
const suite = url ? describe : describe.skip;
const TZ = 'Africa/Lagos';
const f = (raw: Record<string, string> = {}) => parseAuditFilters(raw);

suite('audit trail queries', () => {
  let schoolId: number;
  let otherSchoolId: number;
  let anna: number;
  let ben: number;
  let ids: number[] = [];

  beforeAll(async () => {
    const [s] = await db.insert(schools).values({ name: 'Audit school' }).returning();
    schoolId = s!.id;
    const [o] = await db.insert(schools).values({ name: 'Other audit school' }).returning();
    otherSchoolId = o!.id;
    const staff = await db
      .insert(users)
      .values([
        { schoolId, name: 'Anna Audit', email: 'anna@audit.test', status: 'active' },
        { schoolId, name: 'Ben Audit', email: 'ben@audit.test', status: 'active' },
        { schoolId, name: 'Idle Audit', email: 'idle@audit.test', status: 'active' },
      ])
      .returning();
    anna = staff[0]!.id;
    ben = staff[1]!.id;
    const inserted = await db
      .insert(auditLogs)
      .values([
        { schoolId, userId: anna, userName: 'Anna Audit', event: 'login', description: 'Signed in', createdAt: '2026-12-01T08:00:00Z' },
        { schoolId, userId: anna, userName: 'Anna Audit', event: 'update', auditableType: 'patients', auditableId: 5, description: 'Changed the phone of Kemi 100% Real', oldValues: { phone: '1' }, newValues: { phone: '2' }, createdAt: '2026-12-02T09:00:00Z' },
        { schoolId, userId: ben, userName: 'Ben Audit', event: 'view', description: 'Opened record of Tunde', createdAt: '2026-12-03T10:00:00Z' },
        { schoolId: otherSchoolId, userId: null, userName: 'Stranger', event: 'login', description: 'Other school sign-in', createdAt: '2026-12-02T10:00:00Z' },
      ])
      .returning({ id: auditLogs.id });
    ids = inserted.map((r) => r.id);
  });

  it('shows an administrator every row of the school, newest first, and never another school', async () => {
    const { rows, total } = await listAudit({ schoolId }, f(), TZ);
    expect(total).toBe(3);
    expect(rows.map((r) => r.userName)).toEqual(['Ben Audit', 'Anna Audit', 'Anna Audit']);
    expect(rows.some((r) => r.description === 'Other school sign-in')).toBe(false);
  });

  it('shows a person only their own rows, even when the filters ask for someone else', async () => {
    const own = await listAudit({ schoolId, userId: ben }, f({ user: String(anna) }), TZ);
    expect(own.total).toBe(1);
    expect(own.rows[0]!.userName).toBe('Ben Audit');
  });

  it('refuses a detail entry that belongs to someone else or to another school', async () => {
    expect(await getAuditEntry({ schoolId, userId: ben }, ids[1]!)).toBeNull();
    expect(await getAuditEntry({ schoolId }, ids[3]!)).toBeNull();
    const entry = await getAuditEntry({ schoolId }, ids[1]!);
    expect(entry?.oldValues).toEqual({ phone: '1' });
  });

  it('filters by kind, dates and words, treating % as a plain character', async () => {
    expect((await listAudit({ schoolId }, f({ event: 'login' }), TZ)).total).toBe(1);
    expect((await listAudit({ schoolId }, f({ from: '2026-12-02', to: '2026-12-02' }), TZ)).total).toBe(1);
    expect((await listAudit({ schoolId }, f({ from: '2026-12-02' }), TZ)).total).toBe(2);
    expect((await listAudit({ schoolId }, f({ q: '100%' }), TZ)).total).toBe(1);
    expect((await listAudit({ schoolId }, f({ q: '%' }), TZ)).total).toBe(1);
    expect((await listAudit({ schoolId }, f({ q: 'ben' }), TZ)).total).toBe(1);
  });

  it('summarises each staff member, including those who did nothing', async () => {
    const people = await staffActivity(schoolId, f(), TZ);
    const by = Object.fromEntries(people.map((p) => [p.name, p]));
    expect(by['Anna Audit']).toMatchObject({ actions: 2, logins: 1, changes: 1 });
    expect(by['Ben Audit']).toMatchObject({ actions: 1, logins: 0, changes: 0 });
    expect(by['Idle Audit']).toMatchObject({ actions: 0, lastAt: null });
    expect(people[0]!.name).toBe('Anna Audit');
    const narrow = await staffActivity(schoolId, f({ from: '2026-12-03', to: '2026-12-03' }), TZ);
    expect(narrow.find((p) => p.name === 'Anna Audit')!.actions).toBe(0);
  });
});
