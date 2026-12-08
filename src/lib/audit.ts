import 'server-only';
import { headers } from 'next/headers';
import { db } from '@/lib/db';
import { auditLogs } from '@/lib/db/schema';

export type AuditEvent =
  | 'login'
  | 'login_failed'
  | 'logout'
  | 'view'
  | 'create'
  | 'update'
  | 'delete'
  | 'print'
  | 'export'
  | 'restore'
  | 'backup'
  | 'permission';

export interface AuditInput {
  event: AuditEvent;
  schoolId?: number | null;
  userId?: number | null;
  userName?: string | null;
  /** table or record kind, for example "patients" */
  type?: string | null;
  id?: number | null;
  patientId?: number | null;
  description?: string | null;
  old?: unknown;
  new?: unknown;
}

/** "Chrome on Windows" from a user-agent string. Best effort, for the audit trail only. */
export function describeAgent(ua: string | null | undefined): string | null {
  if (!ua) return null;
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const os = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'unknown system';
  return `${browser} on ${os}`;
}

/**
 * Writes one row of the audit trail (user, record, patient, address, computer). The table is append-only.
 * Never throws: a failure to record must not break the page, but it is reported to the server log.
 */
export async function recordAudit(input: AuditInput): Promise<void> {
  try {
    let ip: string | null = null;
    let agent: string | null = null;
    let url: string | null = null;
    try {
      const h = await headers();
      ip = h.get('x-forwarded-for')?.split(',')[0]?.trim() ?? h.get('x-real-ip');
      agent = h.get('user-agent');
      url = h.get('x-pathname');
    } catch {
      // outside a request (scripts, tests)
    }
    await db.insert(auditLogs).values({
      schoolId: input.schoolId ?? null,
      userId: input.userId ?? null,
      userName: input.userName ?? null,
      event: input.event,
      auditableType: input.type ?? null,
      auditableId: input.id ?? null,
      patientId: input.patientId ?? null,
      description: input.description ? input.description.slice(0, 500) : null,
      oldValues: input.old ?? null,
      newValues: input.new ?? null,
      ipAddress: ip?.slice(0, 45) ?? null,
      computer: describeAgent(agent),
      userAgent: agent?.slice(0, 500) ?? null,
      url: url?.slice(0, 500) ?? null,
    });
  } catch (error) {
    console.error('Audit trail write failed', error);
  }
}
