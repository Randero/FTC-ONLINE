import { beforeAll, describe, expect, it } from 'vitest';
import { db } from '@/lib/db';
import { excuseSlips, guardians, patients, schools, users, visits } from '@/lib/db/schema';
import { createTerms, resolveVocabulary } from '@/lib/domain/terminology';
import { getExcuseSlip, listExcuseSlips, slipsForVisit } from '@/lib/excuse-slips/queries';
import { nextSequence } from '@/lib/patients/sequence';
import { listFollowUps } from '@/lib/visits/follow-ups';

const url = process.env.TEST_DATABASE_URL ? process.env.DATABASE_URL : undefined;
const suite = url ? describe : describe.skip;
const terms = createTerms(resolveVocabulary({ preset: 'school' }));
const none = new Set<string>();
const TODAY = '2026-12-10';

suite('follow-ups and excuse slips data layer', () => {
  let schoolId: number;
  let otherSchoolId: number;
  let patientId: number;
  let visitIds: Record<string, number> = {};

  beforeAll(async () => {
    const [school] = await db.insert(schools).values({ name: 'Follow-up school' }).returning();
    schoolId = school!.id;
    const [other] = await db.insert(schools).values({ name: 'Other follow-up school' }).returning();
    otherSchoolId = other!.id;
    const [nurse] = await db.insert(users).values({ schoolId, name: 'Nurse Fu', email: 'fu@followups.test', status: 'active' }).returning();
    const [p] = await db.insert(patients).values({ schoolId, clinicNo: 'FU-1', firstName: 'Kemi', lastName: 'Bello', gender: 'female', residence: 'day', status: 'active' }).returning();
    patientId = p!.id;
    await db.insert(guardians).values([
      { patientId, name: 'Second contact', phone: '0802', isPreferred: false },
      { patientId, name: 'Preferred contact', phone: '0801', isPreferred: true },
    ]);
    const base = { schoolId, patientId, sentBy: 'self', status: 'completed', arrivedAt: '2026-12-01T09:00:00Z' };
    const rows = await db
      .insert(visits)
      .values([
        { ...base, visitNo: 'FU-V1', complaint: 'Overdue one', followUpDate: '2026-12-05', followUpNotes: 'Check wound' },
        { ...base, visitNo: 'FU-V2', complaint: 'Due today', followUpDate: TODAY },
        { ...base, visitNo: 'FU-V3', complaint: 'Next week', followUpDate: '2026-12-17' },
        { ...base, visitNo: 'FU-V4', complaint: 'Already done', followUpDate: '2026-12-03', followUpDoneAt: '2026-12-03T10:00:00Z' },
        { ...base, visitNo: 'FU-V5', complaint: 'Anxiety', followUpDate: '2026-12-06', restrictedCategory: 'counselling', followUpNotes: 'Private note' },
        { ...base, visitNo: 'FU-V6', complaint: 'Cancelled', status: 'cancelled', followUpDate: '2026-12-04' },
        { ...base, visitNo: 'FU-V7', complaint: 'No follow-up' },
        { schoolId: otherSchoolId, patientId, visitNo: 'FU-X1', complaint: 'Other school', sentBy: 'self', status: 'completed', arrivedAt: '2026-12-01T09:00:00Z', followUpDate: '2026-12-02' },
      ])
      .returning({ id: visits.id, visitNo: visits.visitNo });
    visitIds = Object.fromEntries(rows.map((r) => [r.visitNo, r.id]));

    await db.insert(excuseSlips).values([
      { schoolId, slipNo: 'EX-T-1', visitId: visitIds['FU-V1'], patientId, type: 'sports', fromDate: '2026-12-09', toDate: '2026-12-11', issuedBy: nurse!.id },
      { schoolId, slipNo: 'EX-T-2', visitId: visitIds['FU-V2'], patientId, type: 'class', fromDate: '2026-11-20', toDate: '2026-11-21' },
      { schoolId, slipNo: 'EX-T-3', patientId, type: 'prep', fromDate: '2026-12-01', toDate: '2026-12-02', deletedAt: '2026-12-02T00:00:00Z' },
      { schoolId: otherSchoolId, slipNo: 'EX-T-4', patientId, type: 'class', fromDate: '2026-12-10', toDate: '2026-12-10' },
    ]);
  });

  describe('follow-ups', () => {
    it('lists open follow-ups soonest first, leaving out done, cancelled, empty and other-school ones', async () => {
      const r = await listFollowUps(schoolId, 'open', 1, TODAY, none, terms);
      expect(r.rows.map((x) => x.dueDate)).toEqual(['2026-12-05', '2026-12-06', TODAY, '2026-12-17']);
      expect(r.total).toBe(4);
    });
    it('lists only the overdue ones', async () => {
      const r = await listFollowUps(schoolId, 'overdue', 1, TODAY, none, terms);
      expect(r.rows.map((x) => x.dueDate)).toEqual(['2026-12-05', '2026-12-06']);
    });
    it('lists done ones', async () => {
      const r = await listFollowUps(schoolId, 'done', 1, TODAY, none, terms);
      expect(r.rows).toHaveLength(1);
      expect(r.rows[0]?.doneAt).not.toBeNull();
    });
    it('hides the reason and notes of a restricted visit from someone not named for it', async () => {
      const hidden = (await listFollowUps(schoolId, 'overdue', 1, TODAY, none, terms)).rows.find((x) => x.dueDate === '2026-12-06');
      expect(hidden).toMatchObject({ hidden: true, complaint: 'Restricted visit', notes: null });
      const shown = (await listFollowUps(schoolId, 'overdue', 1, TODAY, new Set(['counselling']), terms)).rows.find((x) => x.dueDate === '2026-12-06');
      expect(shown).toMatchObject({ hidden: false, complaint: 'Anxiety', notes: 'Private note' });
    });
    it('shows the preferred contact', async () => {
      const r = await listFollowUps(schoolId, 'open', 1, TODAY, none, terms);
      expect(r.rows[0]).toMatchObject({ contactName: 'Preferred contact', contactPhone: '0801', patientName: 'Kemi Bello' });
    });
  });

  describe('excuse slips', () => {
    it('lists the slips in force today, and all non-withdrawn slips of this school', async () => {
      const now = await listExcuseSlips(schoolId, { current: true, q: '', page: 1, today: TODAY }, terms);
      expect(now.rows.map((r) => r.slipNo)).toEqual(['EX-T-1']);
      const all = await listExcuseSlips(schoolId, { current: false, q: '', page: 1, today: TODAY }, terms);
      expect(all.rows.map((r) => r.slipNo)).toEqual(['EX-T-1', 'EX-T-2']);
      expect(all.total).toBe(2);
    });
    it('searches by person and by slip number', async () => {
      expect((await listExcuseSlips(schoolId, { current: false, q: 'kemi bello', page: 1, today: TODAY }, terms)).total).toBe(2);
      expect((await listExcuseSlips(schoolId, { current: false, q: 'EX-T-2', page: 1, today: TODAY }, terms)).total).toBe(1);
      expect((await listExcuseSlips(schoolId, { current: false, q: 'nobody', page: 1, today: TODAY }, terms)).total).toBe(0);
    });
    it('will not open another school’s slip or a withdrawn one', async () => {
      const all = await listExcuseSlips(schoolId, { current: false, q: '', page: 1, today: TODAY }, terms);
      expect(await getExcuseSlip(schoolId, all.rows[0]!.id, terms)).toMatchObject({ slipNo: 'EX-T-1', issuer: 'Nurse Fu' });
      const [foreign] = await db.select().from(excuseSlips).where((await import('drizzle-orm')).eq(excuseSlips.slipNo, 'EX-T-4'));
      expect(await getExcuseSlip(schoolId, foreign!.id, terms)).toBeNull();
      const [withdrawn] = await db.select().from(excuseSlips).where((await import('drizzle-orm')).eq(excuseSlips.slipNo, 'EX-T-3'));
      expect(await getExcuseSlip(schoolId, withdrawn!.id, terms)).toBeNull();
    });
    it('finds the slips of one visit', async () => {
      expect((await slipsForVisit(schoolId, visitIds['FU-V1']!)).map((s) => s.slipNo)).toEqual(['EX-T-1']);
    });
    it('numbers slips one after another without gaps, even at the same moment', async () => {
      const numbers = await Promise.all(Array.from({ length: 5 }, () => db.transaction((tx) => nextSequence(tx, schoolId, 'slip_no', 'EX-26', 5))));
      expect(new Set(numbers).size).toBe(5);
      expect([...numbers].sort()).toEqual(['EX-26-00001', 'EX-26-00002', 'EX-26-00003', 'EX-26-00004', 'EX-26-00005']);
    });
  });
});
