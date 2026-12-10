import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PREFERENCES,
  decideDelivery,
  inQuietHours,
  minutesNow,
  muteUntil,
  parseMessageForm,
  parsePreferencesForm,
  type Preferences,
} from '@/lib/domain/notifications/rules';

const TZ = 'Africa/Lagos'; // UTC+1, no daylight saving
const at = (hhmmLagos: string, day = '2026-12-10') => new Date(`${day}T${hhmmLagos}:00+01:00`);
const prefs = (over: Partial<Preferences> = {}): Preferences => ({ ...DEFAULT_PREFERENCES, ...over });

describe('clinic clock', () => {
  it('reads the time on the clinic clock, not the server clock', () => {
    expect(minutesNow(new Date('2026-12-10T22:30:00Z'), TZ)).toBe(23 * 60 + 30);
    expect(minutesNow(new Date('2026-12-10T23:30:00Z'), TZ)).toBe(30);
  });
});

describe('quiet hours', () => {
  const night = prefs({ quietEnabled: true, quietStart: '20:00', quietEnd: '07:00' });
  it('cover a window that crosses midnight', () => {
    expect(inQuietHours(night, at('21:00'), TZ)).toBe(true);
    expect(inQuietHours(night, at('03:15'), TZ)).toBe(true);
    expect(inQuietHours(night, at('07:00'), TZ)).toBe(false);
    expect(inQuietHours(night, at('12:00'), TZ)).toBe(false);
    expect(inQuietHours(night, at('19:59'), TZ)).toBe(false);
    expect(inQuietHours(night, at('20:00'), TZ)).toBe(true);
  });
  it('cover a same-day window', () => {
    const lunch = prefs({ quietEnabled: true, quietStart: '12:00', quietEnd: '14:00' });
    expect(inQuietHours(lunch, at('13:00'), TZ)).toBe(true);
    expect(inQuietHours(lunch, at('14:00'), TZ)).toBe(false);
  });
  it('do nothing when switched off, when start equals end, or when a time is bad', () => {
    expect(inQuietHours(prefs({ quietEnabled: false }), at('23:00'), TZ)).toBe(false);
    expect(inQuietHours(prefs({ quietEnabled: true, quietStart: '08:00', quietEnd: '08:00' }), at('08:00'), TZ)).toBe(false);
    expect(inQuietHours(prefs({ quietEnabled: true, quietStart: '25:00', quietEnd: '07:00' }), at('23:00'), TZ)).toBe(false);
  });
});

describe('who gets what', () => {
  const now = at('12:00');
  it('gives a person with no saved choices the bell and email', () => {
    expect(decideDelivery(null, 'message', 'normal', now, TZ)).toEqual({ inApp: true, email: true });
  });
  it('keeps the bell but holds email when email is off', () => {
    expect(decideDelivery(prefs({ emailEnabled: false }), 'message', 'normal', now, TZ)).toEqual({ inApp: true, email: false, emailHeldBecause: 'email_off' });
  });
  it('silences one kind in the bell or by email without touching the others', () => {
    const p = prefs({ mutedApp: ['patient_ready'], mutedEmail: ['lab_result'] });
    expect(decideDelivery(p, 'patient_ready', 'normal', now, TZ)).toMatchObject({ inApp: false, email: true });
    expect(decideDelivery(p, 'lab_result', 'normal', now, TZ)).toMatchObject({ inApp: true, email: false, emailHeldBecause: 'kind_muted' });
    expect(decideDelivery(p, 'message', 'normal', now, TZ)).toEqual({ inApp: true, email: true });
  });
  it('holds email while muted, and lets it through again once the mute has ended', () => {
    const muted = prefs({ mutedUntil: at('15:00').toISOString() });
    expect(decideDelivery(muted, 'message', 'normal', now, TZ)).toMatchObject({ inApp: true, email: false, emailHeldBecause: 'muted' });
    expect(decideDelivery(muted, 'message', 'normal', at('15:01'), TZ).email).toBe(true);
  });
  it('holds email in quiet hours', () => {
    const p = prefs({ quietEnabled: true });
    expect(decideDelivery(p, 'message', 'normal', at('23:00'), TZ)).toMatchObject({ email: false, emailHeldBecause: 'quiet_hours' });
  });
  it('lets an urgent alert through by email during a mute or quiet hours, unless the person turned that off', () => {
    const p = prefs({ quietEnabled: true, mutedUntil: at('23:59').toISOString() });
    expect(decideDelivery(p, 'emergency_visit', 'urgent', at('23:00'), TZ).email).toBe(true);
    expect(decideDelivery({ ...p, urgentBypass: false }, 'emergency_visit', 'urgent', at('23:00'), TZ).email).toBe(false);
  });
  it('never lets urgent override email being switched off or the kind being muted', () => {
    expect(decideDelivery(prefs({ emailEnabled: false }), 'emergency_visit', 'urgent', now, TZ).email).toBe(false);
    expect(decideDelivery(prefs({ mutedEmail: ['emergency_visit'] }), 'emergency_visit', 'urgent', now, TZ).email).toBe(false);
  });
});

describe('mute choices', () => {
  const now = at('10:00');
  it('count hours from now', () => {
    expect(muteUntil('1h', now, TZ)?.toISOString()).toBe(at('11:00').toISOString());
    expect(muteUntil('4h', now, TZ)?.toISOString()).toBe(at('14:00').toISOString());
    expect(muteUntil('8h', now, TZ)?.toISOString()).toBe(at('18:00').toISOString());
    expect(muteUntil('off', now, TZ)).toBeNull();
  });
  it('end at 07:00 the next morning, or later the same morning before 07:00', () => {
    expect(muteUntil('tomorrow', at('22:00'), TZ)?.toISOString()).toBe(at('07:00', '2026-12-11').toISOString());
    expect(muteUntil('tomorrow', at('10:00'), TZ)?.toISOString()).toBe(at('07:00', '2026-12-11').toISOString());
    expect(muteUntil('tomorrow', at('03:00'), TZ)?.toISOString()).toBe(at('07:00').toISOString());
  });
});

describe('preferences form', () => {
  const form = (entries: [string, string][]) => {
    const f = new FormData();
    for (const [k, v] of entries) f.append(k, v);
    return f;
  };
  it('turns the alerts a person left unticked into mutes', () => {
    const r = parsePreferencesForm(
      form([['emailEnabled', 'on'], ['quietStart', '20:00'], ['quietEnd', '07:00'], ['mute', 'off'], ['app', 'message'], ['app', 'emergency_visit'], ['email', 'emergency_visit']]),
    );
    expect(r.success).toBe(true);
    if (!r.success) return;
    expect(r.data.mutedApp).not.toContain('message');
    expect(r.data.mutedApp).toContain('lab_result');
    expect(r.data.mutedEmail).toEqual(expect.arrayContaining(['message', 'lab_result']));
    expect(r.data.mutedEmail).not.toContain('emergency_visit');
    expect(r.data.emailEnabled).toBe(true);
    expect(r.data.urgentBypass).toBe(false); // an unticked box is false
  });
  it('rejects a bad time', () => {
    expect(parsePreferencesForm(form([['quietStart', '8pm'], ['quietEnd', '07:00'], ['mute', 'off']])).success).toBe(false);
  });
  it('can keep a mute that is already running', () => {
    const r = parsePreferencesForm(form([['quietStart', '20:00'], ['quietEnd', '07:00'], ['mute', 'keep']]));
    expect(r.success && r.data.keepMute).toBe(true);
  });
});

describe('message form', () => {
  it('needs a recipient, a subject and a message', () => {
    const f = new FormData();
    f.append('subject', ' ');
    f.append('body', '');
    const r = parseMessageForm(f);
    expect(r.success).toBe(false);
  });
  it('accepts a good message', () => {
    const f = new FormData();
    f.append('recipients', '3');
    f.append('recipients', '4');
    f.append('subject', 'Bed 2');
    f.append('body', 'Please review the patient in bed 2.');
    f.append('urgent', 'on');
    const r = parseMessageForm(f);
    expect(r.success && r.data).toMatchObject({ recipients: [3, 4], urgent: true });
  });
});
