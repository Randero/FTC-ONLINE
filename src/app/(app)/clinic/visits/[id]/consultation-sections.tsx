import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { inputClass } from '@/components/ui/field';
import { acceptsClinicalWork, canAmend, canReview, currentNotes, NOTE_FIELDS, RAPID_TESTS, TEST_RESULTS, TREATMENT_TYPES, type NoteField } from '@/lib/domain/consultation/rules';
import type { Terms } from '@/lib/domain/terminology';
import { outcomeLabel } from '@/lib/domain/visits/rules';
import { formatDateTime } from '@/lib/time';
import type { getConsultation } from '@/lib/visits/consultation';
import type { listDiagnosisChoices } from '@/lib/visits/consultation';
import { addDiagnosis, addTest, addTreatment, amendNote, completeVisit, removeDiagnosis, reopenVisit, reviewNote, saveNote } from '@/lib/visits/consultation-actions';
import { DiagnosisForm, NoteForm, OutcomeForm, TestForm, TreatmentForm } from './consultation-forms';

type Consultation = Awaited<ReturnType<typeof getConsultation>>;

interface Props {
  visit: { id: number; status: string; outcome: string | null; outcomeNotes: string | null; completedAt: string | null; followUpDate: string | null; followUpNotes: string | null; followUpDoneAt: string | null };
  data: Consultation;
  choices: Awaited<ReturnType<typeof listDiagnosisChoices>>;
  userId: number;
  timeZone: string;
  terms: Terms;
  can: { consult: boolean; review: boolean; outcome: boolean; pregnancyTest: boolean };
}

const Card = ({ id, title, children }: { id: string; title: string; children: React.ReactNode }) => (
  <section id={id} aria-labelledby={`${id}-title`} className="rounded-card bg-surface p-5 shadow-card">
    <h2 id={`${id}-title`} className="mb-4 font-display text-base font-semibold">{title}</h2>
    {children}
  </section>
);

const Badge = ({ tone, children }: { tone: string; children: React.ReactNode }) => <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone}`}>{children}</span>;

export function ConsultationSections({ visit, data, choices, userId, timeZone, terms, can }: Props) {
  const open = acceptsClinicalWork(visit.status);
  const current = currentNotes(data.notes);
  const history = data.notes.filter((n) => n.supersededAt);
  const showNote = (n: (typeof data.notes)[number]) =>
    (Object.keys(NOTE_FIELDS) as NoteField[]).filter((f) => n[f]).map((f) => (
      <div key={f}>
        <dt className="text-xs font-semibold uppercase tracking-wide text-muted">{NOTE_FIELDS[f]}</dt>
        <dd className="mt-0.5 whitespace-pre-line text-sm">{n[f]}</dd>
      </div>
    ));

  return (
    <>
      <Card id="consultation" title="Consultation notes">
        {current.length === 0 ? <p className="mb-4 text-sm text-muted">No notes yet.</p> : null}
        <ul className="space-y-4">
          {current.map((n) => (
            <li key={n.id} className="rounded-xl border border-line p-4">
              <p className="mb-3 flex flex-wrap items-center gap-2 text-xs text-muted">
                <Badge tone={n.kind === 'doctor' ? 'bg-violet-soft text-violet' : 'bg-info-soft text-info'}>{n.kind === 'doctor' ? 'Doctor' : 'Nurse'}</Badge>
                <span>{n.author ?? 'Unknown'} · {formatDateTime(n.createdAt, timeZone)}</span>
                {n.amendsNoteId ? <Badge tone="bg-warning-soft text-warning">Amendment</Badge> : null}
                {n.reviewedAt ? <Badge tone="bg-success-soft text-success">Reviewed by {n.reviewedBy ?? 'a doctor'}</Badge> : null}
              </p>
              {n.amendmentReason ? <p className="mb-3 rounded-lg bg-warning-soft px-3 py-2 text-xs text-warning"><b>Reason for amendment:</b> {n.amendmentReason}</p> : null}
              <dl className="space-y-2.5">{showNote(n)}</dl>
              {n.reviewComment ? <p className="mt-3 text-xs text-muted">Reviewer: {n.reviewComment}</p> : null}
              <div className="mt-3 flex flex-wrap items-start gap-4">
                {can.consult && open && canAmend(n) ? (
                  <details className="w-full">
                    <summary className="cursor-pointer text-sm font-semibold text-brand-text">Amend this note</summary>
                    <div className="mt-3">
                      <NoteForm action={amendNote.bind(null, n.id)} amending initial={Object.fromEntries((Object.keys(NOTE_FIELDS) as NoteField[]).map((f) => [f, n[f] ?? '']))} />
                    </div>
                  </details>
                ) : null}
                {can.review && canReview(n, userId) ? (
                  <form action={reviewNote.bind(null, n.id)} className="flex items-end gap-2">
                    <label className="text-sm"><span className="mb-1 block font-medium">Comment (optional)</span><input name="reviewComment" maxLength={255} className={`${inputClass} h-10 w-56`} /></label>
                    <Button type="submit" variant="secondary">Countersign</Button>
                  </form>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
        {history.length ? (
          <details className="mt-4">
            <summary className="cursor-pointer text-sm text-muted">Earlier versions ({history.length})</summary>
            <ul className="mt-3 space-y-3">
              {history.map((n) => (
                <li key={n.id} className="rounded-xl bg-surface-2 p-3 text-xs text-muted">
                  <p className="mb-1">{n.author ?? 'Unknown'} · {formatDateTime(n.createdAt, timeZone)} · replaced</p>
                  <dl className="space-y-1">{showNote(n)}</dl>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
        {can.consult && open ? (
          <div className="mt-5 border-t border-line pt-5">
            <h3 className="mb-3 text-sm font-semibold">Write a note</h3>
            <NoteForm action={saveNote.bind(null, visit.id)} />
          </div>
        ) : null}
      </Card>

      <Card id="diagnosis" title="Diagnosis">
        {data.diagnoses.length === 0 ? <p className="mb-4 text-sm text-muted">No diagnosis yet.</p> : (
          <ul className="mb-4 divide-y divide-line">
            {data.diagnoses.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm first:pt-0 last:pb-0">
                <span>
                  {d.code ? <span className="mr-2 font-mono text-xs text-muted">{d.code}</span> : null}
                  <span className="font-medium">{d.name}</span>
                  <Badge tone={d.type === 'primary' ? 'ml-2 bg-brand-100 text-brand-text' : 'ml-2 bg-surface-2 text-muted'}>{d.type === 'primary' ? 'Primary' : 'Secondary'}</Badge>
                  {d.notes ? <span className="ml-2 text-muted">{d.notes}</span> : null}
                </span>
                {can.consult && open ? (
                  <form action={removeDiagnosis.bind(null, d.id)}>
                    <button type="submit" aria-label={`Remove ${d.name}`} title="Remove (kept in the audit trail)" className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-danger-soft hover:text-danger"><Trash2 className="h-4 w-4" aria-hidden="true" /></button>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {can.consult && open ? <DiagnosisForm action={addDiagnosis.bind(null, visit.id)} choices={choices} /> : null}
      </Card>

      <Card id="tests" title="Rapid tests">
        {data.tests.length === 0 ? <p className="mb-4 text-sm text-muted">No tests recorded.</p> : (
          <ul className="mb-4 divide-y divide-line">
            {data.tests.map((t) => (
              <li key={t.id} className="py-2.5 text-sm first:pt-0 last:pb-0">
                <span className="font-medium">{RAPID_TESTS[t.test as keyof typeof RAPID_TESTS] ?? t.test}</span>
                <span className={`ml-2 font-semibold ${t.result === 'positive' ? 'text-danger' : ''}`}>{t.result === 'value' ? t.resultValue : TEST_RESULTS[t.result as keyof typeof TEST_RESULTS] ?? t.result}</span>
                <span className="block text-xs text-muted">{formatDateTime(t.performedAt, timeZone)} · {t.by ?? 'Unknown'}{t.notes ? ` · ${t.notes}` : ''}</span>
              </li>
            ))}
          </ul>
        )}
        {can.consult && open ? <TestForm action={addTest.bind(null, visit.id)} allowPregnancy={can.pregnancyTest} /> : null}
      </Card>

      <Card id="treatment" title="Treatment given">
        {data.treatments.length === 0 ? <p className="mb-4 text-sm text-muted">Nothing recorded.</p> : (
          <ul className="mb-4 divide-y divide-line">
            {data.treatments.map((t) => (
              <li key={t.id} className="py-2.5 text-sm first:pt-0 last:pb-0">
                <span className="font-medium">{TREATMENT_TYPES[t.type as keyof typeof TREATMENT_TYPES] ?? t.type}</span> · {t.description}
                <span className="block text-xs text-muted">{formatDateTime(t.givenAt, timeZone)} · {t.by ?? 'Unknown'}</span>
              </li>
            ))}
          </ul>
        )}
        {can.consult && open ? <TreatmentForm action={addTreatment.bind(null, visit.id)} /> : null}
      </Card>

      <Card id="outcome" title="Outcome">
        {visit.status === 'completed' ? (
          <div className="space-y-2 text-sm">
            <p><span className="font-semibold">{outcomeLabel(terms, visit.outcome)}</span>{visit.completedAt ? <span className="text-muted"> · completed {formatDateTime(visit.completedAt, timeZone)}</span> : null}</p>
            {visit.outcomeNotes ? <p className="whitespace-pre-line text-muted">{visit.outcomeNotes}</p> : null}
            {visit.followUpDate ? <p>Review on <b>{visit.followUpDate}</b>{visit.followUpNotes ? ` · ${visit.followUpNotes}` : ''}{visit.followUpDoneAt ? <Badge tone="ml-2 bg-success-soft text-success">Done</Badge> : null}</p> : null}
            {can.consult ? (
              <form action={reopenVisit.bind(null, visit.id)} className="pt-2"><Button type="submit" variant="secondary">Reopen visit</Button></form>
            ) : null}
          </div>
        ) : visit.status === 'cancelled' ? (
          <p className="text-sm text-muted">This visit was cancelled.</p>
        ) : can.outcome ? (
          <OutcomeForm action={completeVisit.bind(null, visit.id)} />
        ) : (
          <p className="text-sm text-muted">The visit has not been completed yet.</p>
        )}
      </Card>
    </>
  );
}
