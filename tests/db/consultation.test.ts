import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { db } from '@/lib/db';
import { auditLogs, clinicalNotes, diagnoses, patients, rapidTests, schools, treatments, users, visitDiagnoses, visits } from '@/lib/db/schema';
import { seedFoundation } from '@/lib/seed/foundation';
import { getConsultation, listDiagnosisChoices } from '@/lib/visits/consultation';

// the actions are exercised for real, with a faked signed-in staff member and a redirect that throws its target
const state = vi.hoisted(() => ({ session: null as unknown }));
vi.mock('@/lib/auth/session', () => ({
  requirePermission: async () => state.session,
}));
vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
}));
vi.mock('next/cache', () => ({ revalidatePath: () => {} }));

const url = process.env.TEST_DATABASE_URL ? process.env.DATABASE_URL : undefined;
const suite = url ? describe : describe.skip;

const redirectOf = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (e) {
    const m = /^REDIRECT:(.*)$/.exec((e as Error).message);
    if (m) return m[1]!;
    throw e;
  }
  return null;
};
const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

suite('consultation actions and data', () => {
  let schoolId: number;
  let nurse: { id: number; name: string };
  let doctor: { id: number; name: string };
  let visitId: number;
  let patientId: number;
  let actions: typeof import('@/lib/visits/consultation-actions');
  const as = (u: { id: number; name: string }, slug: string, restricted: string[] = []) => {
    state.session = { user: { id: u.id, name: u.name, schoolId, mustChangePassword: false }, role: { slug }, restrictedAccess: new Set(restricted), permissions: new Set(), isSuperAdmin: false };
  };

  beforeAll(async () => {
    actions = await import('@/lib/visits/consultation-actions');
    ({ schoolId } = await seedFoundation(db as never));
    const [n] = await db.insert(users).values({ schoolId, name: 'Nurse Ngozi', email: 'ngozi@consult.test', status: 'active' }).returning();
    const [d] = await db.insert(users).values({ schoolId, name: 'Dr Danjuma', email: 'danjuma@consult.test', status: 'active' }).returning();
    nurse = n!;
    doctor = d!;
    const [p] = await db.insert(patients).values({ schoolId, clinicNo: 'CS-1', firstName: 'Ife', lastName: 'Consult', gender: 'female', residence: 'day' }).returning();
    patientId = p!.id;
    const [v] = await db.insert(visits).values({ schoolId, visitNo: 'CS-V1', patientId, arrivedAt: new Date().toISOString(), complaint: 'Stomach ache', priority: 'routine', sentBy: 'self', status: 'waiting' }).returning();
    visitId = v!.id;
  });

  // the patient register is shared with other test files, so leave it as found
  afterAll(async () => {
    for (const t of [clinicalNotes, visitDiagnoses, rapidTests, treatments]) await db.delete(t).where(eq(t.visitId, visitId));
    await db.delete(visits).where(eq(visits.id, visitId));
    await db.delete(patients).where(eq(patients.id, patientId));
  });

  const visit = async () => (await db.select().from(visits).where(eq(visits.id, visitId)))[0]!;

  it('a first note takes the waiting patient to the clinician and records the nurse as attending', async () => {
    as(nurse, 'nurse');
    const to = await redirectOf(actions.saveNote(visitId, {}, form({ subjective: 'Pain since morning', plan: 'Rest and fluids' })));
    expect(to).toBe(`/clinic/visits/${visitId}?done=note#consultation`);
    const v = await visit();
    expect(v).toMatchObject({ status: 'with_clinician', attendedBy: nurse.id });
    expect(v.calledAt).not.toBeNull();
    const [note] = await db.select().from(clinicalNotes).where(eq(clinicalNotes.visitId, visitId));
    expect(note).toMatchObject({ kind: 'nurse', authorId: nurse.id, subjective: 'Pain since morning' });
  });

  it('refuses an empty note and says what is wrong', async () => {
    as(nurse, 'nurse');
    const result = await actions.saveNote(visitId, {}, form({ subjective: '  ' }));
    expect(result.errors?.subjective).toBe('Write something in at least one box.');
    expect((await db.select().from(clinicalNotes).where(eq(clinicalNotes.visitId, visitId))).length).toBe(1);
  });

  it('an amendment keeps the original, marks it replaced, and cannot be done twice', async () => {
    as(doctor, 'doctor');
    const [original] = await db.select().from(clinicalNotes).where(eq(clinicalNotes.visitId, visitId));
    expect(await redirectOf(actions.amendNote(original!.id, {}, form({ subjective: 'Pain since last night', amendmentReason: 'Wrong time' })))).toContain('done=amended');
    const all = await db.select().from(clinicalNotes).where(eq(clinicalNotes.visitId, visitId));
    expect(all).toHaveLength(2);
    const replaced = all.find((n) => n.id === original!.id)!;
    const current = all.find((n) => n.id !== original!.id)!;
    expect(replaced.supersededAt).not.toBeNull();
    expect(current).toMatchObject({ amendsNoteId: original!.id, amendmentReason: 'Wrong time', kind: 'doctor', supersededAt: null });
    const again = await actions.amendNote(original!.id, {}, form({ subjective: 'x', amendmentReason: 'y' }));
    expect(again.errors?.amendmentReason).toMatch(/already amended/);
    expect((await db.select().from(clinicalNotes).where(eq(clinicalNotes.visitId, visitId))).length).toBe(2);
    const missingReason = await actions.amendNote(current.id, {}, form({ subjective: 'z' }));
    expect(missingReason.errors?.amendmentReason).toBe('Say why the note is being changed.');
  });

  it('only a different person can countersign, and only once', async () => {
    const [current] = await db.select().from(clinicalNotes).where(and(eq(clinicalNotes.visitId, visitId), eq(clinicalNotes.authorId, doctor.id)));
    as(doctor, 'doctor');
    expect(await redirectOf(actions.reviewNote(current!.id, form({})))).toBe(`/clinic/visits/${visitId}#consultation`);
    expect((await db.select().from(clinicalNotes).where(eq(clinicalNotes.id, current!.id)))[0]!.reviewedAt).toBeNull();

    const [nurseNote] = await db.select().from(clinicalNotes).where(and(eq(clinicalNotes.visitId, visitId), eq(clinicalNotes.authorId, nurse.id)));
    // the nurse's note was replaced by the doctor's amendment; add a fresh nurse note to countersign
    as(nurse, 'nurse');
    await redirectOf(actions.saveNote(visitId, {}, form({ objective: 'Soft abdomen' })));
    const [fresh] = await db.select().from(clinicalNotes).where(and(eq(clinicalNotes.visitId, visitId), eq(clinicalNotes.objective, 'Soft abdomen')));
    as(doctor, 'doctor');
    expect(await redirectOf(actions.reviewNote(fresh!.id, form({ reviewComment: 'Agree' })))).toContain('done=reviewed');
    const reviewed = (await db.select().from(clinicalNotes).where(eq(clinicalNotes.id, fresh!.id)))[0]!;
    expect(reviewed).toMatchObject({ reviewedBy: doctor.id, reviewComment: 'Agree' });
    expect(nurseNote).toBeDefined();
  });

  it('adds diagnoses: first primary, next secondary, never twice, removable', async () => {
    as(doctor, 'doctor');
    const [a, b] = await db.select().from(diagnoses).where(eq(diagnoses.schoolId, schoolId)).limit(2);
    expect(await redirectOf(actions.addDiagnosis(visitId, {}, form({ diagnosisId: String(a!.id) })))).toContain('done=diagnosis');
    await redirectOf(actions.addDiagnosis(visitId, {}, form({ diagnosisId: String(b!.id) })));
    const dup = await actions.addDiagnosis(visitId, {}, form({ diagnosisId: String(a!.id) }));
    expect(dup.errors?.diagnosisId).toBe('That diagnosis is already on this visit.');
    const rows = await db.select().from(visitDiagnoses).where(eq(visitDiagnoses.visitId, visitId));
    expect(rows.map((r) => r.type).sort()).toEqual(['primary', 'secondary']);
    const detail = await getConsultation(schoolId, visitId);
    expect(detail.diagnoses[0]).toMatchObject({ type: 'primary', name: a!.name });
    await redirectOf(actions.removeDiagnosis(rows[0]!.id));
    expect((await db.select().from(visitDiagnoses).where(eq(visitDiagnoses.visitId, visitId))).length).toBe(1);
    const bad = await actions.addDiagnosis(visitId, {}, form({ diagnosisId: '999999999' }));
    expect(bad.errors?.diagnosisId).toBe('Choose a diagnosis from the list.');
  });

  it('records tests and treatment, and keeps pregnancy testing to named staff', async () => {
    as(nurse, 'nurse');
    expect(await redirectOf(actions.addTest(visitId, {}, form({ test: 'malaria_rdt', result: 'negative' })))).toContain('done=test');
    const blocked = await actions.addTest(visitId, {}, form({ test: 'pregnancy', result: 'negative' }));
    expect(blocked.errors?.test).toMatch(/restricted/);
    as(nurse, 'nurse', ['reproductive_health']);
    expect(await redirectOf(actions.addTest(visitId, {}, form({ test: 'pregnancy', result: 'negative' })))).toContain('done=test');
    await redirectOf(actions.addTreatment(visitId, {}, form({ type: 'observation', description: 'Observed 30 minutes' })));
    const detail = await getConsultation(schoolId, visitId);
    expect(detail.tests.map((t) => t.test).sort()).toEqual(['malaria_rdt', 'pregnancy']);
    expect(detail.treatments).toHaveLength(1);
    expect(detail.treatments[0]!.by).toBe('Nurse Ngozi');
  });

  it('completes the visit, then refuses more clinical work until it is reopened', async () => {
    as(doctor, 'doctor');
    const past = await actions.completeVisit(visitId, {}, form({ outcome: 'sent_home', followUpDate: '2000-01-01' }));
    expect(past.errors?.followUpDate).toBe('The follow-up date cannot be in the past.');
    expect(await redirectOf(actions.completeVisit(visitId, {}, form({ outcome: 'sent_home', outcomeNotes: 'Parent collected', followUpDate: '2999-01-01' })))).toContain('done=completed');
    expect(await visit()).toMatchObject({ status: 'completed', outcome: 'sent_home', followUpDate: '2999-01-01' });

    const closed = await actions.saveNote(visitId, {}, form({ plan: 'late note' }));
    expect(closed.errors?.subjective).toMatch(/already closed/);
    expect((await actions.addTreatment(visitId, {}, form({ type: 'other', description: 'x' }))).errors?.type).toMatch(/already closed/);
    expect((await actions.completeVisit(visitId, {}, form({ outcome: 'sent_home' }))).errors?.outcome).toMatch(/already closed/);

    await redirectOf(actions.reopenVisit(visitId));
    expect(await visit()).toMatchObject({ status: 'with_clinician', completedAt: null });
  });

  it('writes an audit entry for each change, naming the patient', async () => {
    const rows = await db.select().from(auditLogs).where(eq(auditLogs.patientId, patientId));
    const text = rows.map((r) => r.description).join(' | ');
    for (const part of ['Wrote a consultation note', 'Amended a consultation note', 'Reviewed and countersigned', 'Added diagnosis', 'Removed diagnosis', 'Completed visit', 'Reopened the visit']) {
      expect(text).toContain(part);
    }
  });

  it('turns away a visit of another school', async () => {
    const [other] = await db.insert(schools).values({ name: 'Consult other school' }).returning();
    as(nurse, 'nurse');
    state.session = { ...(state.session as object), user: { id: nurse.id, name: nurse.name, schoolId: other!.id } };
    expect(await redirectOf(actions.saveNote(visitId, {}, form({ plan: 'sneaky' })))).toBe('/clinic/queue');
    expect((await getConsultation(other!.id, visitId)).notes).toEqual([]);
  });

  it('turns away a restricted visit from staff who are not named', async () => {
    await db.update(visits).set({ restrictedCategory: 'counselling' }).where(eq(visits.id, visitId));
    as(nurse, 'nurse');
    expect(await redirectOf(actions.saveNote(visitId, {}, form({ plan: 'peek' })))).toBe('/forbidden');
    as(nurse, 'nurse', ['counselling']);
    expect(await redirectOf(actions.saveNote(visitId, {}, form({ plan: 'allowed' })))).toContain('done=note');
  });

  it('lists the choices with common diagnoses first', async () => {
    const choices = await listDiagnosisChoices(schoolId);
    expect(choices.length).toBeGreaterThan(50);
    expect(choices[0]!.isCommon).toBe(true);
  });
});
