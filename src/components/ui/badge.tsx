import { PRIORITIES, VISIT_STATUSES } from '@/lib/domain/visits/rules';

const PRIORITY_STYLE: Record<string, string> = {
  emergency: 'bg-danger-soft text-danger',
  urgent: 'bg-warning-soft text-warning',
  routine: 'bg-surface-2 text-muted',
};
const STATUS_STYLE: Record<string, string> = {
  waiting: 'bg-warning-soft text-warning',
  in_triage: 'bg-info-soft text-info',
  with_clinician: 'bg-violet-soft text-violet',
  completed: 'bg-success-soft text-success',
  cancelled: 'bg-surface-2 text-muted',
};
const base = 'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold';

export function PriorityBadge({ priority }: { priority: string }) {
  return <span className={`${base} ${PRIORITY_STYLE[priority] ?? PRIORITY_STYLE.routine}`}>{PRIORITIES[priority as keyof typeof PRIORITIES] ?? priority}</span>;
}

export function StatusBadge({ status }: { status: string }) {
  return <span className={`${base} ${STATUS_STYLE[status] ?? ''}`}>{VISIT_STATUSES[status as keyof typeof VISIT_STATUSES] ?? status}</span>;
}
