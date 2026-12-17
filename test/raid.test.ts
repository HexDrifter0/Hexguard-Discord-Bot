import { describe, expect, it } from 'vitest';
import { accountAgeDays, DEFAULT_RAID_SETTINGS, isBelowMinimumAccountAge, isLockdownExpired, isRaidThresholdReached, RaidJoinWindow } from '../src/raid.js';
describe('Raid Mode detection and safe defaults', () => {
  it('starts disabled with alert-only defaults', () => {
    expect(DEFAULT_RAID_SETTINGS).toMatchObject({ enabled: false, joinThreshold: 8, windowSeconds: 10, minAccountAgeDays: 7, autoLockdown: false, newAccountAction: 'alert_only' });
  });
  it('counts joins inside a rolling window', () => {
    const window = new RaidJoinWindow();
    for (let i = 0; i < 7; i++) expect(window.record('guild', 1000 + i * 500, 10)).toBe(i + 1);
    expect(window.record('guild', 4500, 10)).toBe(8);
  });
  it('expires old joins and isolates guild counters', () => {
    const window = new RaidJoinWindow();
    window.record('one', 1000, 10); window.record('two', 1000, 10);
    expect(window.record('one', 12001, 10)).toBe(1);
    expect(window.record('two', 2000, 10)).toBe(2);
  });
  it('flags only accounts younger than the configured age', () => {
    const now = 30 * 86_400_000;
    expect(accountAgeDays(now - 6 * 86_400_000, now)).toBe(6);
    expect(isBelowMinimumAccountAge(now - 6 * 86_400_000, 7, now)).toBe(true);
    expect(isBelowMinimumAccountAge(now - 7 * 86_400_000, 7, now)).toBe(false);
    expect(isBelowMinimumAccountAge(now, 0, now)).toBe(false);
  });
  it('detects the exact join threshold and lockdown expiry', () => {
    expect(isRaidThresholdReached(7, 8)).toBe(false);
    expect(isRaidThresholdReached(8, 8)).toBe(true);
    expect(isLockdownExpired('2026-12-16T21:00:00.000Z', Date.parse('2026-12-16T21:30:00.000Z'))).toBe(true);
    expect(isLockdownExpired('2026-12-16T22:00:00.000Z', Date.parse('2026-12-16T21:30:00.000Z'))).toBe(false);
  });
});
