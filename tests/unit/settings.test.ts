import { describe, expect, it } from 'vitest';
import { mergeSettings } from '@/lib/settings';
import { DEFAULT_SETTINGS } from '@/lib/settings-defaults';

describe('mergeSettings', () => {
  it('returns the defaults when the school has saved nothing', () => {
    expect(mergeSettings([])).toEqual(DEFAULT_SETTINGS);
  });
  it('overrides a text setting', () => {
    expect(mergeSettings([{ key: 'system_name', value: 'FTC Clinic' }]).system_name).toBe('FTC Clinic');
  });
  it('keeps numbers as numbers', () => {
    expect(mergeSettings([{ key: 'idle_timeout_minutes', value: '45' }]).idle_timeout_minutes).toBe(45);
  });
  it('falls back to the default for a number that is not one', () => {
    expect(mergeSettings([{ key: 'idle_timeout_minutes', value: 'abc' }]).idle_timeout_minutes).toBe(DEFAULT_SETTINGS.idle_timeout_minutes);
    expect(mergeSettings([{ key: 'idle_timeout_minutes', value: '' }]).idle_timeout_minutes).toBe(DEFAULT_SETTINGS.idle_timeout_minutes);
  });
  it('ignores unknown keys and null values', () => {
    const merged = mergeSettings([{ key: 'not_a_setting', value: 'x' }, { key: 'system_name', value: null }]);
    expect(merged).toEqual(DEFAULT_SETTINGS);
  });
});
