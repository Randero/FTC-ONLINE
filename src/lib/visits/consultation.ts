import 'server-only';
import { aliasedTable, and, asc, desc, eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { clinicalNotes, diagnoses, rapidTests, treatments, users, visitDiagnoses } from '@/lib/db/schema';
import { parseTimestamp } from '@/lib/time';

const iso = (s: string | null) => (s ? parseTimestamp(s).toISOString() : null);

export interface NoteRecord {
  id: number;
  kind: string;
  history: string | null;
  examination: string | null;
  subjective: string | null;
  objective: string | null;
  assessment: string | null;
  plan: string | null;
  authorId: number;
  author: string | null;
  amendsNoteId: number | null;
  amendmentReason: string | null;
  supersededAt: string | null;
  reviewedAt: string | null;
  reviewedBy: string | null;
  reviewComment: string | null;
  createdAt: string;
}

/** Everything clinical recorded during one visit. Every query is limited to the school. */
export async function getConsultation(schoolId: number, visitId: number) {
  const author = aliasedTable(users, 'author');
  const reviewer = aliasedTable(users, 'reviewer');
  const performer = aliasedTable(users, 'performer');
  const giver = aliasedTable(users, 'giver');

  const [noteRows, diagnosisRows, testRows, treatmentRows] = await Promise.all([
    db
      .select({ n: clinicalNotes, author: author.name, reviewer: reviewer.name })
      .from(clinicalNotes)
      .leftJoin(author, eq(author.id, clinicalNotes.authorId))
      .leftJoin(reviewer, eq(reviewer.id, clinicalNotes.reviewedBy))
      .where(and(eq(clinicalNotes.schoolId, schoolId), eq(clinicalNotes.visitId, visitId)))
      .orderBy(asc(clinicalNotes.createdAt), asc(clinicalNotes.id)),
    db
      .select({ id: visitDiagnoses.id, type: visitDiagnoses.type, notes: visitDiagnoses.notes, code: diagnoses.code, name: diagnoses.name })
      .from(visitDiagnoses)
      .innerJoin(diagnoses, eq(diagnoses.id, visitDiagnoses.diagnosisId))
      .where(and(eq(visitDiagnoses.visitId, visitId), eq(diagnoses.schoolId, schoolId)))
      .orderBy(asc(visitDiagnoses.type), asc(visitDiagnoses.id)),
    db
      .select({ t: rapidTests, by: performer.name })
      .from(rapidTests)
      .leftJoin(performer, eq(performer.id, rapidTests.performedBy))
      .where(and(eq(rapidTests.schoolId, schoolId), eq(rapidTests.visitId, visitId)))
      .orderBy(desc(rapidTests.performedAt)),
    db
      .select({ t: treatments, by: giver.name })
      .from(treatments)
      .leftJoin(giver, eq(giver.id, treatments.givenBy))
      .where(and(eq(treatments.schoolId, schoolId), eq(treatments.visitId, visitId)))
      .orderBy(asc(treatments.givenAt)),
  ]);

  return {
    notes: noteRows.map(({ n, author: a, reviewer: r }): NoteRecord => ({
      id: n.id,
      kind: n.kind,
      history: n.history,
      examination: n.examination,
      subjective: n.subjective,
      objective: n.objective,
      assessment: n.assessment,
      plan: n.plan,
      authorId: n.authorId,
      author: a,
      amendsNoteId: n.amendsNoteId,
      amendmentReason: n.amendmentReason,
      supersededAt: iso(n.supersededAt),
      reviewedAt: iso(n.reviewedAt),
      reviewedBy: r,
      reviewComment: n.reviewComment,
      createdAt: iso(n.createdAt)!,
    })),
    diagnoses: diagnosisRows,
    tests: testRows.map(({ t, by }) => ({ id: t.id, test: t.test, result: t.result, resultValue: t.resultValue, notes: t.notes, performedAt: iso(t.performedAt)!, by })),
    treatments: treatmentRows.map(({ t, by }) => ({ id: t.id, type: t.type, description: t.description, givenAt: iso(t.givenAt)!, by })),
  };
}

/** Active diagnoses to choose from, common ones first. */
export async function listDiagnosisChoices(schoolId: number) {
  return db
    .select({ id: diagnoses.id, code: diagnoses.code, name: diagnoses.name, isCommon: diagnoses.isCommon })
    .from(diagnoses)
    .where(and(eq(diagnoses.schoolId, schoolId), eq(diagnoses.isActive, true)))
    .orderBy(desc(diagnoses.isCommon), asc(diagnoses.name))
    .limit(2000);
}
