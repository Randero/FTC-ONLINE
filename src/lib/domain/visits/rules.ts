/**
 * Visit rules ported from the PHP system (Visit model, VisitController). Pure functions: no I/O.
 */
import { z } from 'zod';

export const PRIORITIES = { emergency: 'Emergency', urgent: 'Urgent', routine: 'Routine' } as const;
export const SENT_BY = {
  self: 'Came by self',
  teacher: 'Sent by teacher',
  house_master: 'Sent by house master / matron',
  parent: 'Brought by parent',
  other: 'Other',
} as const;
export const VISIT_STATUSES = { waiting: 'Waiting', in_triage: 'In triage', with_clinician: 'With clinician', completed: 'Completed', cancelled: 'Cancelled' } as const;
export const OUTCOMES = {
  returned_to_class: 'Returned to class',
  rest_in_hostel: 'Rest in hostel',
  admitted: 'Admitted to sick bay',
  sent_home: 'Sent home',
  referred: 'Referred to hospital',
} as const;
/** Visit categories that only named staff may open. */
export const RESTRICTED_CATEGORIES = { counselling: 'Counselling', reproductive_health: 'Sexual and reproductive health' } as const;

export type Priority = keyof typeof PRIORITIES;
export type VisitStatus = keyof typeof VISIT_STATUSES;
export type RestrictedCategory = keyof typeof RESTRICTED_CATEGORIES;

/** A visit is "open" until it is completed or cancelled. A patient may have only one open visit. */
export const OPEN_STATUSES: readonly VisitStatus[] = ['waiting', 'in_triage', 'with_clinician'];

export const isOpen = (status: string): boolean => (OPEN_STATUSES as readonly string[]).includes(status);

const PRIORITY_RANK: Record<string, number> = { emergency: 1, urgent: 2, routine: 3 };

/** Emergencies first, then urgent, then routine; the longest waiting first within a level. */
export function compareQueue(a: { priority: string; arrivedAt: Date }, b: { priority: string; arrivedAt: Date }): number {
  const byPriority = (PRIORITY_RANK[a.priority] ?? 3) - (PRIORITY_RANK[b.priority] ?? 3);
  return byPriority !== 0 ? byPriority : a.arrivedAt.getTime() - b.arrivedAt.getTime();
}

/** Whole minutes from arrival until the patient was called, the visit ended, or now. */
export function waitingMinutes(arrivedAt: Date, calledAt: Date | null, completedAt: Date | null, now: Date): number {
  const end = calledAt ?? completedAt ?? now;
  return Math.max(0, Math.floor((end.getTime() - arrivedAt.getTime()) / 60_000));
}

/** "12 min", "1 h 05 min". */
export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min`;
}

/** True once a patient has had `threshold` or more visits this term. */
export const isFrequentVisitor = (visitsThisTerm: number, threshold: number): boolean => threshold > 0 && visitsThisTerm >= threshold;

/** Staff see a restricted visit only when they are named for its category. */
export function canViewRestricted(category: string | null | undefined, named: ReadonlySet<string>): boolean {
  return !category || named.has(category);
}

/** Calling a waiting patient moves them to triage; any other status is left alone. */
export function statusAfterCall(status: string): VisitStatus | null {
  return status === 'waiting' ? 'in_triage' : null;
}

/** The sign-in form. `now` is injected so the "not in the future" rule is testable. */
export function visitInputSchema(now: Date) {
  const empty = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? undefined : v);
  return z.object({
    patientId: z.coerce.number({ error: 'Choose the patient.' }).int().positive('Choose the patient.'),
    complaint: z.string().trim().min(1, 'Say why the patient came.').max(255),
    complaintDetails: z.preprocess(empty, z.string().trim().max(2000).optional()),
    sentBy: z.enum(Object.keys(SENT_BY) as [keyof typeof SENT_BY], { error: 'Choose who sent the patient.' }),
    sentByName: z.preprocess(empty, z.string().trim().max(150).optional()),
    priority: z.enum(Object.keys(PRIORITIES) as [Priority], { error: 'Choose the priority.' }),
    arrivedAt: z.preprocess(
      empty,
      z
        .string()
        .refine((s) => !Number.isNaN(Date.parse(s)), 'Enter a valid arrival time.')
        .refine((s) => Date.parse(s) <= now.getTime(), 'Arrival time cannot be in the future.')
        .optional(),
    ),
    restrictedCategory: z.preprocess(empty, z.enum(Object.keys(RESTRICTED_CATEGORIES) as [RestrictedCategory]).optional()),
  });
}

export const priorityInputSchema = z.object({ priority: z.enum(Object.keys(PRIORITIES) as [Priority], { error: 'Choose the priority.' }) });

/** What a visit shows to someone not named for its restricted category. */
export function maskRestricted<T extends { restrictedCategory: string | null; complaint: string | null }>(visit: T, named: ReadonlySet<string>): T & { hidden: boolean } {
  if (canViewRestricted(visit.restrictedCategory, named)) return { ...visit, hidden: false };
  return { ...visit, complaint: 'Restricted visit', hidden: true };
}
