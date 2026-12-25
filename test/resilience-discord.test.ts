import { PermissionFlagsBits } from 'discord.js';
import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  executeAntiNukeAction,
  isTransientDiscordError,
  planAntiNukeAction,
} from '../src/antinuke-actions.js';
import { AntiNukeWindow, DEFAULT_ANTINUKE_SETTINGS } from '../src/antinuke.js';

function fixture(overrides: Record<string, unknown> = {}) {
  const member = {
    id: '222222222222222222',
    user: { bot: false },
    roles: {
      cache: new Map(),
      highest: { comparePositionTo: vi.fn(() => 1) },
      remove: vi.fn(async () => undefined),
      add: vi.fn(async () => undefined),
    },
    moderatable: true,
    kickable: true,
    bannable: true,
    communicationDisabledUntilTimestamp: null as number | null,
    timeout: vi.fn(async () => undefined),
    kick: vi.fn(async () => undefined),
    ban: vi.fn(async () => undefined),
    ...overrides,
  };
  const bot = {
    id: '999999999999999999',
    permissions: { has: vi.fn(() => true) },
    roles: { highest: { comparePositionTo: vi.fn(() => 1) } },
  };
  const guild = {
    id: '111111111111111111',
    ownerId: '111111111111111111',
    members: { me: bot, unban: vi.fn(async () => undefined) },
    roles: { cache: new Map([['333333333333333333', { id: '333333333333333333', managed: false }]]) },
  };
  const settings = {
    actionsEnabled: true,
    dryRun: false,
    responseAction: 'ban' as const,
    quarantineRoleId: null,
    timeoutMinutes: 60,
    trustedRoleIds: [] as string[],
  };
  return { member: member as never, rawMember: member, guild: guild as never, bot, settings };
}

describe('Discord rate limits and timeouts during containment', () => {
  it('treats 429, 5xx and network timeouts as retryable and does not throw', async () => {
    const { member, guild, rawMember, settings } = fixture();
    const rateLimited = Object.assign(new Error('rate limited'), { status: 429 });
    rawMember.ban.mockRejectedValueOnce(rateLimited);
    const limited = await executeAntiNukeAction(settings, member, guild, 'nuke');
    expect(limited).toMatchObject({ status: 'blocked', transient: true });

    const timedOut = Object.assign(new Error('aborted'), { code: 'ETIMEDOUT' });
    rawMember.ban.mockRejectedValueOnce(timedOut);
    const timeout = await executeAntiNukeAction(settings, member, guild, 'nuke');
    expect(timeout).toMatchObject({ status: 'blocked', transient: true });

    expect(isTransientDiscordError({ status: 503 })).toBe(true);
    expect(isTransientDiscordError({ status: 403 })).toBe(false);
  });

  it('lets the next event retry containment after a transient Discord failure', () => {
    const window = new AntiNukeWindow();
    expect(window.claimAction('g1', 'attacker', 60, 1_000)).toBe(true);
    expect(window.claimAction('g1', 'attacker', 60, 1_100)).toBe(false);
    window.releaseAction('g1', 'attacker');
    expect(window.claimAction('g1', 'attacker', 60, 1_200)).toBe(true);
  });

  it('releases the action claim when containment hits a transient Discord error', () => {
    const source = readFileSync(new URL('../src/index.ts', import.meta.url), 'utf8');
    expect(source).toContain('containResult.status === \'blocked\' && containResult.transient');
    expect(source).toContain('antiNukeWindow.releaseAction(guild.id, executorId)');
  });

  it('keeps rollback going from the in-memory audit journal if the audit-log fetch fails', () => {
    const source = readFileSync(new URL('../src/incident-rollback-runner.ts', import.meta.url), 'utf8');
    expect(source).toContain('Could not refresh executor audit entries:');
    expect(source).toContain('incidentAuditJournal.get(');
  });
});

describe('missing permissions and role hierarchy fail closed', () => {
  it('blocks a ban when Ban Members is missing', () => {
    const { member, guild, settings } = fixture({ bannable: false });
    expect(planAntiNukeAction(settings, member, guild)).toMatchObject({
      status: 'blocked',
      reason: 'Hexguard cannot ban this member.',
    });
  });

  it('blocks role removal when Manage Roles is missing', () => {
    const { member, guild, bot, settings } = fixture();
    bot.permissions.has.mockImplementation(
      (permission: bigint) => permission !== PermissionFlagsBits.ManageRoles,
    );
    expect(
      planAntiNukeAction({ ...settings, responseAction: 'remove-roles' }, member, guild),
    ).toMatchObject({
      status: 'blocked',
      reason: 'Hexguard needs Manage Roles.',
    });
  });

  it('blocks containment when Hexguard is not above the attacker', () => {
    const { member, guild, settings } = fixture();
    const lowBot = {
      ...guild,
      members: {
        me: { ...guild.members.me, roles: { highest: { comparePositionTo: () => 0 } } },
      },
    } as never;
    expect(planAntiNukeAction(settings, member, lowBot).status).toBe('blocked');
    expect(planAntiNukeAction(settings, member, lowBot).reason).toContain('role hierarchy');
  });

  it('does not crash the audit handler when Discord rejects a moderation call', async () => {
    const { member, guild, rawMember, settings } = fixture();
    rawMember.ban.mockRejectedValueOnce(Object.assign(new Error('Missing Permissions'), { status: 403 }));
    await expect(executeAntiNukeAction(settings, member, guild, 'nuke')).resolves.toMatchObject({
      status: 'blocked',
    });
  });

  it('refuses to enable Anti-nuke from the dashboard without View Audit Log', () => {
    const source = readFileSync(new URL('../src/dashboard-api.ts', import.meta.url), 'utf8');
    expect(source).toContain('PermissionFlagsBits.ViewAuditLog');
    expect(source).toContain('Hexguard needs the View Audit Log permission to detect these events.');
  });

  it('still depends on Discord delivering audit-log events; the live handler does not re-check View Audit Log', () => {
    const source = readFileSync(new URL('../src/index.ts', import.meta.url), 'utf8');
    const handler = source.slice(
      source.indexOf('async function processAntiNukeAuditEntry'),
      source.indexOf('client.on(Events.GuildAuditLogEntryCreate'),
    );
    expect(handler.length).toBeGreaterThan(0);
    expect(handler).not.toContain('ViewAuditLog');
    expect(DEFAULT_ANTINUKE_SETTINGS.enabled).toBe(false);
  });
});
