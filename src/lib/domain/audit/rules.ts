/** Rules for reading the audit trail: what each event is called, how filters are read from the address, how a change is shown. */

export const AUDIT_EVENTS = ['login', 'login_failed', 'logout', 'view', 'create', 'update', 'delete', 'print', 'export', 'restore', 'backup', 'permission'] as const;
export type AuditEvent = (typeof AUDIT_EVENTS)[number];

export const AUDIT_EVENT_LABELS: Record<AuditEvent, string> = {
  login: 'Signed in',
  login_failed: 'Sign-in refused',
  logout: 'Signed out',
  view: 'Opened a record',
  create: 'Added',
  update: 'Changed',
  delete: 'Removed',
  print: 'Printed',
  export: 'Exported',
  restore: 'Restored',
  backup: 'Backup',
  permission: 'Access changed',
};

export type AuditTone = 'neutral' | 'good' | 'change' | 'warn';
const TONES: Record<AuditEvent, AuditTone> = {
  login: 'good', login_failed: 'warn', logout: 'neutral', view: 'neutral', create: 'good', update: 'change', delete: 'warn', print: 'neutral', export: 'change', restore: 'good', backup: 'change', permission: 'change',
};
export const auditTone = (event: string): AuditTone => (TONES as Record<string, AuditTone>)[event] ?? 'neutral';
export const auditEventLabel = (event: string): string => (AUDIT_EVENT_LABELS as Record<string, string>)[event] ?? event;

export const AUDIT_PAGE_SIZE = 40;

export interface AuditFilters {
  userId: number | null;
  event: AuditEvent | null;
  /** "YYYY-MM-DD", clinic time, inclusive */
  from: string | null;
  to: string | null;
  q: string;
  page: number;
}

const isDate = (v: string | undefined): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));

/** Reads filters from the page address. Anything unreadable is ignored rather than an error. */
export function parseAuditFilters(raw: Record<string, string | undefined>): AuditFilters {
  const userId = Number.parseInt(raw.user ?? '', 10);
  const page = Number.parseInt(raw.page ?? '', 10);
  let from = isDate(raw.from) ? raw.from : null;
  let to = isDate(raw.to) ? raw.to : null;
  if (from && to && from > to) [from, to] = [to, from];
  return {
    userId: Number.isInteger(userId) && userId > 0 ? userId : null,
    event: (AUDIT_EVENTS as readonly string[]).includes(raw.event ?? '') ? (raw.event as AuditEvent) : null,
    from,
    to,
    q: (raw.q ?? '').trim().slice(0, 80),
    page: Number.isInteger(page) && page > 0 ? Math.min(page, 5000) : 1,
  };
}

/** The filters as an address query string, leaving out what is empty. */
export function auditQuery(f: Partial<AuditFilters>, extra: Record<string, string | number | null | undefined> = {}): string {
  const p = new URLSearchParams();
  if (f.userId) p.set('user', String(f.userId));
  if (f.event) p.set('event', f.event);
  if (f.from) p.set('from', f.from);
  if (f.to) p.set('to', f.to);
  if (f.q) p.set('q', f.q);
  for (const [k, v] of Object.entries(extra)) if (v !== null && v !== undefined && v !== '') p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : '';
}

const SECRET_KEY = /pass(word)?|token|secret|authorization|api[_-]?key/i;
export interface FieldChange { field: string; before: string; after: string }

const show = (v: unknown): string => {
  if (v === null || v === undefined || v === '') return '–';
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
};

/** Before-and-after of each field that changed. Anything that looks like a password or token is hidden. */
export function describeChanges(oldValues: unknown, newValues: unknown): FieldChange[] {
  const a = oldValues && typeof oldValues === 'object' ? (oldValues as Record<string, unknown>) : {};
  const b = newValues && typeof newValues === 'object' ? (newValues as Record<string, unknown>) : {};
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])];
  return keys
    .filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]))
    .map((field) => (SECRET_KEY.test(field) ? { field, before: '••••', after: '••••' } : { field, before: show(a[field]), after: show(b[field]) }));
}

/** "patients" → "Patients", "master_classes" → "Master classes". */
export function auditSubject(type: string | null): string {
  if (!type) return '';
  const t = type.replace(/_/g, ' ');
  return t.charAt(0).toUpperCase() + t.slice(1);
}
