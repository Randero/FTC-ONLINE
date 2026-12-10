import { describe, expect, it } from 'vitest';
import { auditEventLabel, auditQuery, auditSubject, auditTone, describeChanges, parseAuditFilters } from '@/lib/domain/audit/rules';

describe('audit filters', () => {
  it('reads valid filters and ignores rubbish', () => {
    const f = parseAuditFilters({ user: '12', event: 'update', from: '2026-12-01', to: '2026-12-09', q: '  Amaka ', page: '3' });
    expect(f).toEqual({ userId: 12, event: 'update', from: '2026-12-01', to: '2026-12-09', q: 'Amaka', page: 3 });
    const bad = parseAuditFilters({ user: 'abc', event: 'drop table', from: '2026-13-45', to: 'x', page: '-4' });
    expect(bad).toEqual({ userId: null, event: null, from: null, to: null, q: '', page: 1 });
  });
  it('swaps a reversed date range', () => {
    const f = parseAuditFilters({ from: '2026-12-09', to: '2026-12-01' });
    expect([f.from, f.to]).toEqual(['2026-12-01', '2026-12-09']);
  });
  it('limits the search text and the page number', () => {
    expect(parseAuditFilters({ q: 'x'.repeat(500) }).q).toHaveLength(80);
    expect(parseAuditFilters({ page: '999999' }).page).toBe(5000);
  });
  it('builds an address query leaving out empty values', () => {
    expect(auditQuery({ userId: null, event: null, from: null, to: null, q: '' })).toBe('');
    expect(auditQuery({ event: 'view', q: 'a b' }, { page: 2 })).toBe('?event=view&q=a+b&page=2');
  });
});

describe('audit wording', () => {
  it('labels events and tones, with a fallback for unknown ones', () => {
    expect(auditEventLabel('login_failed')).toBe('Sign-in refused');
    expect(auditEventLabel('something_new')).toBe('something_new');
    expect(auditTone('delete')).toBe('warn');
    expect(auditTone('unknown')).toBe('neutral');
  });
  it('names the subject of a record', () => {
    expect(auditSubject('master_classes')).toBe('Master classes');
    expect(auditSubject(null)).toBe('');
  });
});

describe('describing changes', () => {
  it('lists only fields that changed', () => {
    expect(describeChanges({ name: 'A', phone: '1' }, { name: 'B', phone: '1' })).toEqual([{ field: 'name', before: 'A', after: 'B' }]);
  });
  it('shows additions and removals', () => {
    expect(describeChanges(null, { name: 'New' })).toEqual([{ field: 'name', before: '–', after: 'New' }]);
    expect(describeChanges({ note: 'x' }, {})).toEqual([{ field: 'note', before: 'x', after: '–' }]);
  });
  it('hides secrets', () => {
    const c = describeChanges({ password: 'old' }, { password: 'new', apiToken: 't' });
    expect(c.every((x) => x.before === '••••' && x.after === '••••')).toBe(true);
    expect(JSON.stringify(c)).not.toContain('new');
  });
  it('copes with values that are not objects', () => {
    expect(describeChanges('x', 5)).toEqual([]);
  });
});
