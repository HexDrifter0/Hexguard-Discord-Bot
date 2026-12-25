import { describe, expect, it } from 'vitest';
import { AntiNukeWindow, DEFAULT_ANTINUKE_SETTINGS } from '../src/antinuke.js';
import { withGuildRollbackLock } from '../src/incident-rollback-runner.js';

const settings = {
  ...DEFAULT_ANTINUKE_SETTINGS,
  enabled: true,
  channelDeleteThreshold: 3,
  windowSeconds: 60,
  cooldownSeconds: 60,
};

describe('simultaneous attacks', () => {
  it('counts two attackers in the same server separately, and still sees a guild burst', () => {
    const window = new AntiNukeWindow();
    const now = 5_000_000;
    expect(window.record('guild-a', 'attacker-1', 'channel-delete', settings, now)).toBeNull();
    expect(window.record('guild-a', 'attacker-1', 'channel-delete', settings, now + 1)).toBeNull();
    const first = window.record('guild-a', 'attacker-1', 'channel-delete', settings, now + 2);
    expect(first?.executorId).toBe('attacker-1');

    expect(window.record('guild-a', 'attacker-2', 'channel-delete', settings, now + 3)).toBeNull();
    expect(window.record('guild-a', 'attacker-2', 'channel-delete', settings, now + 4)).toBeNull();
    expect(
      window.record('guild-a', 'attacker-2', 'channel-delete', settings, now + 5)?.executorId,
    ).toBe('attacker-2');
    expect(window.claimAction('guild-a', 'attacker-1', 60, now + 2)).toBe(true);
    expect(window.claimAction('guild-a', 'attacker-2', 60, now + 5)).toBe(true);
  });

  it('does not trip the guild burst when only two actors stay under their own limits', () => {
    const window = new AntiNukeWindow();
    const now = 7_000_000;
    for (const [index, actor] of ['attacker-1', 'attacker-2', 'attacker-1', 'attacker-2'].entries()) {
      expect(window.record('guild-burst', actor, 'channel-delete', settings, now + index)).toBeNull();
    }
  });

  it('does not let an attack in one server consume another server window or cooldown', () => {
    const window = new AntiNukeWindow();
    const now = 6_000_000;
    window.record('guild-a', 'attacker', 'channel-delete', settings, now);
    window.record('guild-a', 'attacker', 'channel-delete', settings, now + 1);
    expect(window.record('guild-a', 'attacker', 'channel-delete', settings, now + 2)?.guildId).toBe(
      'guild-a',
    );
    expect(window.claimAction('guild-a', 'attacker', 60, now + 2)).toBe(true);

    expect(window.record('guild-b', 'attacker', 'channel-delete', settings, now + 3)).toBeNull();
    expect(window.record('guild-b', 'attacker', 'channel-delete', settings, now + 4)).toBeNull();
    expect(window.record('guild-b', 'attacker', 'channel-delete', settings, now + 5)?.guildId).toBe(
      'guild-b',
    );
    expect(window.claimAction('guild-b', 'attacker', 60, now + 5)).toBe(true);
  });

  it('serializes rollbacks in one server and lets another server roll back at the same time', async () => {
    const order: string[] = [];
    let releaseFirst: (() => void) | undefined;
    const first = withGuildRollbackLock('guild-a', async () => {
      order.push('a-start');
      await new Promise<void>((resolve) => {
        releaseFirst = resolve;
      });
      order.push('a-end');
    });
    const second = withGuildRollbackLock('guild-a', async () => {
      order.push('a-second');
    });
    const other = withGuildRollbackLock('guild-b', async () => {
      order.push('b');
    });
    await other;
    expect(order).toEqual(['a-start', 'b']);
    releaseFirst?.();
    await Promise.all([first, second]);
    expect(order).toEqual(['a-start', 'b', 'a-end', 'a-second']);
  });

  it('does not poison the guild lock when one rollback fails', async () => {
    await expect(
      withGuildRollbackLock('guild-c', async () => {
        throw new Error('rollback failed');
      }),
    ).rejects.toThrow('rollback failed');
    await expect(withGuildRollbackLock('guild-c', async () => 'ok')).resolves.toBe('ok');
  });
});
