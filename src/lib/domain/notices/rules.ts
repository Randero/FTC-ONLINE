/** Class notices: what a class teacher or house master may see about students seen at the clinic. */

export const NOTICE_WINDOWS = { 1: 'Today', 3: 'Last 3 days', 7: 'Last 7 days', 14: 'Last 14 days' } as const;
export type NoticeWindow = keyof typeof NOTICE_WINDOWS;

export function parseWindow(raw: string | undefined): NoticeWindow {
  const n = Number(raw);
  return n in NOTICE_WINDOWS ? (n as NoticeWindow) : 1;
}

/** The first date (YYYY-MM-DD) a window covers, counting today as day one. */
export function windowStart(today: string, days: number): string {
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - (days - 1));
  return d.toISOString().slice(0, 10);
}

/** A teacher sees their own class, a house master their own house, and anyone with neither sees everybody. */
export function noticeScope(user: { assignedClassId: number | null; assignedHouseId: number | null }): { classId: number | null; houseId: number | null } {
  if (user.assignedClassId) return { classId: user.assignedClassId, houseId: null };
  if (user.assignedHouseId) return { classId: null, houseId: user.assignedHouseId };
  return { classId: null, houseId: null };
}

export const OUTCOME_TONES: Record<string, string> = {
  returned_to_class: 'bg-success-soft text-success',
  rest_in_hostel: 'bg-info-soft text-info',
  admitted: 'bg-surface-2 text-brand-text',
  sent_home: 'bg-warning-soft text-warning',
  referred: 'bg-danger-soft text-danger',
};
