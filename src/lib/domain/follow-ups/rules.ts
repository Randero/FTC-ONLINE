/** Follow-ups: people asked to come back for review. */

export const FOLLOW_UP_FILTERS = { open: 'Open', overdue: 'Overdue', done: 'Done' } as const;
export type FollowUpFilter = keyof typeof FOLLOW_UP_FILTERS;

export const parseFollowUpFilter = (v: unknown): FollowUpFilter => (typeof v === 'string' && v in FOLLOW_UP_FILTERS ? (v as FollowUpFilter) : 'open');

export type FollowUpState = 'done' | 'overdue' | 'today' | 'upcoming';

const dayNumber = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 86_400_000;

/** Where a follow-up stands on a given day ("YYYY-MM-DD"). */
export function followUpState(dueDate: string, doneAt: string | null, today: string): FollowUpState {
  if (doneAt) return 'done';
  if (dueDate < today) return 'overdue';
  return dueDate === today ? 'today' : 'upcoming';
}

/** Whole days an open follow-up is late (0 when not late). */
export const daysLate = (dueDate: string, today: string): number => Math.max(0, Math.round(dayNumber(today) - dayNumber(dueDate)));
