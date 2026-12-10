/** What on the dashboard needs a person's attention now. Pure rules: counts in, a short ordered list out. */

export interface AttentionInput {
  emergenciesOpen: number;
  /** people waiting longer than `longWaitMinutes` */
  longWaiting: number;
  longWaitMinutes: number;
  followUpsOverdue: number;
  urgentAlertsUnread: number;
  alertsUnread: number;
  /** open lab requests the person can act on; null when they have no access to the laboratory */
  labOpen: number | null;
  labUrgentOpen: number;
  /** pharmacy: medicines at or below their reorder level, and batches near expiry; null without pharmacy access */
  lowStock: number | null;
  expiringSoon: number | null;
  /** prescriptions waiting to be dispensed; null unless the person is a dispenser */
  rxWaiting: number | null;
}

export type AttentionTone = 'high' | 'medium' | 'info';
export interface AttentionItem {
  key: string;
  tone: AttentionTone;
  text: string;
  href: string;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Most important first. Nothing is listed for a count of zero. */
export function buildAttention(i: AttentionInput): AttentionItem[] {
  const out: AttentionItem[] = [];
  if (i.emergenciesOpen > 0) out.push({ key: 'emergency', tone: 'high', text: `${plural(i.emergenciesOpen, 'emergency is', 'emergencies are')} waiting to be seen`, href: '/clinic/queue' });
  if (i.urgentAlertsUnread > 0) out.push({ key: 'urgent-alerts', tone: 'high', text: `${plural(i.urgentAlertsUnread, 'urgent alert', 'urgent alerts')} unread`, href: '/notifications' });
  if (i.labUrgentOpen > 0) out.push({ key: 'lab-urgent', tone: 'high', text: `${plural(i.labUrgentOpen, 'urgent laboratory request', 'urgent laboratory requests')} open`, href: '/laboratory' });
  if (i.longWaiting > 0) out.push({ key: 'long-wait', tone: 'medium', text: `${plural(i.longWaiting, 'person has', 'people have')} waited over ${i.longWaitMinutes} minutes`, href: '/clinic/queue' });
  if (i.followUpsOverdue > 0) out.push({ key: 'follow-ups', tone: 'medium', text: `${plural(i.followUpsOverdue, 'follow-up is', 'follow-ups are')} overdue`, href: '/clinic/follow-ups?show=overdue' });
  if (i.rxWaiting) out.push({ key: 'rx-waiting', tone: 'medium', text: `${plural(i.rxWaiting, 'prescription is', 'prescriptions are')} waiting to be dispensed`, href: '/pharmacy/dispensing' });
  if (i.lowStock) out.push({ key: 'low-stock', tone: 'medium', text: `${plural(i.lowStock, 'medicine is', 'medicines are')} low on stock`, href: '/pharmacy/stock?show=low' });
  if (i.expiringSoon) out.push({ key: 'expiry', tone: 'medium', text: `${plural(i.expiringSoon, 'batch expires', 'batches expire')} within 90 days`, href: '/pharmacy/batches' });
  const labPlain = (i.labOpen ?? 0) - i.labUrgentOpen;
  if (labPlain > 0) out.push({ key: 'lab-open', tone: 'info', text: `${plural(labPlain, 'laboratory request', 'laboratory requests')} in progress`, href: '/laboratory' });
  const normalAlerts = i.alertsUnread - i.urgentAlertsUnread;
  if (normalAlerts > 0) out.push({ key: 'alerts', tone: 'info', text: `${plural(normalAlerts, 'unread alert', 'unread alerts')}`, href: '/notifications' });
  return out;
}
