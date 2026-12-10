import { describe, expect, it } from 'vitest';
import { buildAttention, type AttentionInput } from '@/lib/domain/dashboard/attention';

const none: AttentionInput = { emergenciesOpen: 0, longWaiting: 0, longWaitMinutes: 30, followUpsOverdue: 0, urgentAlertsUnread: 0, alertsUnread: 0, labOpen: null, labUrgentOpen: 0, lowStock: null, expiringSoon: null, rxWaiting: null };

describe('dashboard attention', () => {
  it('lists nothing when all is calm', () => expect(buildAttention(none)).toEqual([]));
  it('puts emergencies and urgent items first, then medium, then information', () => {
    const items = buildAttention({ ...none, emergenciesOpen: 2, longWaiting: 1, alertsUnread: 4, urgentAlertsUnread: 1, labOpen: 3, labUrgentOpen: 1, followUpsOverdue: 5 });
    expect(items.map((i) => i.tone)).toEqual(['high', 'high', 'high', 'medium', 'medium', 'info', 'info']);
    expect(items[0]!.text).toBe('2 emergencies are waiting to be seen');
  });
  it('uses singular and plural wording', () => {
    expect(buildAttention({ ...none, followUpsOverdue: 1 })[0]!.text).toBe('1 follow-up is overdue');
    expect(buildAttention({ ...none, longWaiting: 1 })[0]!.text).toBe('1 person has waited over 30 minutes');
    expect(buildAttention({ ...none, longWaiting: 3 })[0]!.text).toBe('3 people have waited over 30 minutes');
  });
  it('does not count urgent alerts twice', () => {
    const items = buildAttention({ ...none, alertsUnread: 3, urgentAlertsUnread: 3 });
    expect(items.map((i) => i.key)).toEqual(['urgent-alerts']);
  });
  it('shows laboratory and pharmacy items only to people with access', () => {
    expect(buildAttention({ ...none, labOpen: null, lowStock: null }).length).toBe(0);
    expect(buildAttention({ ...none, lowStock: 2, expiringSoon: 1 }).map((i) => i.key)).toEqual(['low-stock', 'expiry']);
    expect(buildAttention({ ...none, rxWaiting: 3, lowStock: 1 }).map((i) => [i.key, i.text])[0]).toEqual(['rx-waiting', '3 prescriptions are waiting to be dispensed']);
  });
});
