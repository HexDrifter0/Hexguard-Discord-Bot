export const DEFAULT_RAID_SETTINGS = {
  enabled: false,
  joinThreshold: 8,
  windowSeconds: 10,
  minAccountAgeDays: 7,
  autoLockdown: false,
  newAccountAction: 'alert_only' as 'alert_only' | 'timeout',
  logChannelId: null as string | null,
};
export type RaidSettings = typeof DEFAULT_RAID_SETTINGS;
export class RaidJoinWindow {
  private readonly joins = new Map<string, number[]>();
  record(guildId: string, now: number, windowSeconds: number): number {
    const cutoff = now - windowSeconds * 1000;
    const recent = (this.joins.get(guildId) ?? []).filter((time) => time > cutoff);
    recent.push(now);
    this.joins.set(guildId, recent);
    return recent.length;
  }
  clear(guildId: string) {
    this.joins.delete(guildId);
  }
}
export function accountAgeDays(createdTimestamp: number, now = Date.now()): number {
  if (!Number.isFinite(createdTimestamp) || createdTimestamp < 0) return Number.POSITIVE_INFINITY;
  return Math.max(0, Math.floor((now - createdTimestamp) / 86_400_000));
}
export function isBelowMinimumAccountAge(
  createdTimestamp: number,
  minimumDays: number,
  now = Date.now(),
) {
  return minimumDays > 0 && accountAgeDays(createdTimestamp, now) < minimumDays;
}
export function isRaidThresholdReached(count: number, threshold: number) {
  return (
    Number.isInteger(count) && Number.isInteger(threshold) && threshold > 0 && count >= threshold
  );
}
export function isLockdownExpired(expiresAt: string, now = Date.now()) {
  const timestamp = Date.parse(expiresAt);
  return !Number.isFinite(timestamp) || timestamp <= now;
}
