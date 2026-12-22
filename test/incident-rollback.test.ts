import { AuditLogEvent } from 'discord.js';
import { describe, expect, it, vi } from 'vitest';
import {
  IncidentAuditJournal,
  fetchFilteredIncidentAuditEntries,
  incidentCreatedResourceIds,
  planIncidentRollback,
} from '../src/incident-rollback.js';

const entry = (overrides: Record<string, unknown> = {}) => ({
  id: 'entry',
  action: AuditLogEvent.ChannelCreate,
  executorId: 'actor',
  targetId: 'channel-1',
  createdTimestamp: 1_500,
  changes: [],
  ...overrides,
});

describe('planIncidentRollback', () => {
  it('selects only resources created by the exact actor inside the incident window', () => {
    const plan = planIncidentRollback({
      guildId: 'guild',
      actorId: 'actor',
      startAt: 1_000,
      endAt: 2_000,
      entries: [
        entry(),
        entry({ id: 'other-actor', executorId: 'someone-else', targetId: 'channel-2' }),
        entry({ id: 'before-window', createdTimestamp: 999, targetId: 'channel-3' }),
        entry({ id: 'after-window', createdTimestamp: 2_001, targetId: 'channel-4' }),
      ] as never,
    });
    expect(plan.cleanup).toEqual([{ resource: 'channel', id: 'channel-1' }]);
  });

  it('deduplicates created resources and plans restoration for actor deletions', () => {
    const plan = planIncidentRollback({
      guildId: 'guild',
      actorId: 'actor',
      startAt: 1_000,
      endAt: 2_000,
      entries: [
        entry(),
        entry({ id: 'duplicate' }),
        entry({ action: AuditLogEvent.RoleDelete, targetId: 'role-1' }),
      ] as never,
    });
    expect(plan.cleanup).toHaveLength(1);
    expect(plan.restore).toHaveLength(1);
    expect(plan.restore[0]?.targetId).toBe('role-1');
  });

  it('retains audit before/after values for targeted restoration', () => {
    const plan = planIncidentRollback({
      guildId: 'guild',
      actorId: 'actor',
      startAt: 1_000,
      endAt: 2_000,
      entries: [
        entry({
          action: AuditLogEvent.RoleUpdate,
          targetId: 'role-1',
          changes: [{ key: 'name', old: 'Before', new: 'After' }],
        }),
      ] as never,
    });
    expect(plan.restore[0]?.changes).toEqual([{ key: 'name', old: 'Before', new: 'After' }]);
  });

  it('reverses only role IDs present in the actor audit change set', () => {
    const plan = planIncidentRollback({
      guildId: 'guild',
      actorId: 'actor',
      startAt: 1_000,
      endAt: 2_000,
      entries: [
        entry({
          action: AuditLogEvent.MemberRoleUpdate,
          targetId: 'member',
          changes: [
            { key: '$add', new: [{ id: 'given-role' }] },
            { key: '$remove', new: [{ id: 'removed-role' }] },
          ],
        }),
      ] as never,
    });
    expect(plan.memberRoleChanges).toEqual([
      {
        memberId: 'member',
        addBack: ['removed-role'],
        remove: ['given-role'],
      },
    ]);
  });
});

describe('incident-created resource marking', () => {
  it('includes in-window bot/integration and null-executor creates present in the capture', () => {
    const created = incidentCreatedResourceIds(
      [
        {
          action: AuditLogEvent.BotAdd,
          executorId: 'incident-actor',
          targetId: 'added-bot',
          createdTimestamp: 1_400,
        },
        {
          action: AuditLogEvent.RoleCreate,
          executorId: 'incident-actor',
          targetId: 'actor-role',
          createdTimestamp: 1_500,
        },
        {
          action: AuditLogEvent.ChannelCreate,
          executorId: 'added-bot',
          executorIsBot: true,
          targetId: 'bot-channel',
          createdTimestamp: 1_600,
        },
        {
          action: AuditLogEvent.RoleCreate,
          executorId: null,
          targetId: 'unknown-role',
          createdTimestamp: 1_700,
        },
        {
          action: AuditLogEvent.ChannelCreate,
          executorId: 'trusted-bot',
          executorIsBot: true,
          targetId: 'outside-window',
          createdTimestamp: 999,
        },
        {
          action: AuditLogEvent.RoleCreate,
          executorId: 'added-bot',
          executorIsBot: true,
          targetId: 'not-in-capture',
          createdTimestamp: 1_800,
        },
      ],
      'incident-actor',
      1_000,
      2_000,
      {
        roles: [{ id: 'actor-role' }, { id: 'unknown-role' }],
        channels: [{ id: 'bot-channel' }, { id: 'outside-window' }],
      },
      { hexguardBotId: 'hexguard-bot' },
    );

    expect(created).toEqual({
      roles: ['actor-role', 'unknown-role'],
      channels: ['bot-channel'],
    });
  });

  it('excludes Hexguard and pre-existing trusted bots, and includes a bot added by the actor', () => {
    const created = incidentCreatedResourceIds(
      [
        {
          action: AuditLogEvent.BotAdd,
          executorId: 'incident-actor',
          targetId: 'actor-added-bot',
          createdTimestamp: 900,
        },
        {
          action: AuditLogEvent.ChannelCreate,
          executorId: 'actor-added-bot',
          executorIsBot: true,
          targetId: 'actor-bot-channel',
          createdTimestamp: 1_500,
        },
        {
          action: AuditLogEvent.ChannelCreate,
          executorId: 'hexguard-bot',
          executorIsBot: true,
          targetId: 'hexguard-channel',
          createdTimestamp: 1_600,
        },
        {
          action: AuditLogEvent.ChannelCreate,
          executorId: 'trusted-bot',
          executorIsBot: true,
          targetId: 'trusted-channel',
          createdTimestamp: 1_700,
        },
      ],
      'incident-actor',
      1_000,
      2_000,
      {
        roles: [],
        channels: [
          { id: 'actor-bot-channel' },
          { id: 'hexguard-channel' },
          { id: 'trusted-channel' },
        ],
      },
      { hexguardBotId: 'hexguard-bot' },
    );

    expect(created.channels).toEqual(['actor-bot-channel']);
  });
});

describe('filtered incident audit pagination', () => {
  it('filters by executor and fetches a second page within the incident window', async () => {
    const calls: Record<string, unknown>[] = [];
    const guild = {
      fetchAuditLogs: vi.fn(async (options: Record<string, unknown>) => {
        calls.push(options);
        const first = options.before === undefined;
        const entries = Array.from({ length: first ? 100 : 50 }, (_, index) => ({
          id: first ? 'first-' + index : 'second-' + index,
          action: AuditLogEvent.RoleUpdate,
          executorId: first || index === 0 ? 'actor' : 'someone-else',
          executor: { bot: false },
          targetId: 'role-' + index,
          createdTimestamp: first ? 1_900 - index : 1_500 - index,
          changes: [],
        }));
        return { entries: new Map(entries.map((item) => [item.id, item])) };
      }),
    };

    const found = await fetchFilteredIncidentAuditEntries(guild as never, 'actor', 1_000, 2_000);

    expect(calls).toHaveLength(2);
    expect(calls[0]).toMatchObject({ limit: 100, user: 'actor' });
    expect(calls[1]).toMatchObject({ limit: 100, user: 'actor', before: 'first-99' });
    expect(found.every((item) => item.executorId === 'actor')).toBe(true);
    expect(found.length).toBeGreaterThan(100);
  });
});

describe('IncidentAuditJournal', () => {
  it('bounds records per actor and returns only the requested window', () => {
    const journal = new IncidentAuditJournal();
    for (let n = 0; n < 300; n++)
      journal.record(
        'guild',
        entry({
          id: String(n),
          createdTimestamp: n,
          targetId: 'target-' + n,
        }) as never,
        10_000,
      );
    expect(journal.get('guild', 'actor', 250, 280)).toHaveLength(31);
  });
});

describe('incident rollback strict attribution guarantee', () => {
  const base = { guildId: 'g', actorId: 'actor', startAt: 1_000, endAt: 5_000 };

  it('never touches resources created or changed by other users in the same window', () => {
    const plan = planIncidentRollback({
      ...base,
      entries: [
        entry({ id: 'a', targetId: 'actor-channel' }),
        entry({ id: 'b', executorId: 'moderator', targetId: 'mod-channel' }),
        entry({
          id: 'c',
          executorId: 'moderator',
          action: AuditLogEvent.ChannelDelete,
          targetId: 'mod-deleted',
        }),
      ],
    });
    expect(plan.cleanup).toEqual([{ resource: 'channel', id: 'actor-channel' }]);
    expect(plan.restore).toEqual([]);
  });

  it('never deletes pre-existing resources the actor did not create', () => {
    const plan = planIncidentRollback({
      ...base,
      entries: [
        entry({ id: 'a', action: AuditLogEvent.ChannelUpdate, targetId: 'old-channel' }),
        entry({ id: 'b', targetId: 'before-window', createdTimestamp: 500 }),
      ],
    });
    expect(plan.cleanup).toEqual([]);
    expect(plan.restore.map((item) => item.targetId)).toEqual(['old-channel']);
  });

  it('skips anything someone else modified after the actor touched it', () => {
    const plan = planIncidentRollback({
      ...base,
      entries: [
        entry({ id: 'a', targetId: 'reused-channel', createdTimestamp: 1_500 }),
        entry({
          id: 'b',
          action: AuditLogEvent.RoleUpdate,
          targetId: 'role-fixed-by-admin',
          createdTimestamp: 1_600,
        }),
        entry({
          id: 'c',
          action: AuditLogEvent.MemberRoleUpdate,
          targetId: 'member-1',
          createdTimestamp: 1_700,
          changes: [{ key: '$remove', new: [{ id: 'r1' }] }],
        }),
        entry({ id: 'd', targetId: 'untouched-channel', createdTimestamp: 1_800 }),
      ],
      foreignTouches: [
        { targetId: 'reused-channel', executorId: 'moderator', createdTimestamp: 2_000 },
        { targetId: 'role-fixed-by-admin', executorId: 'admin', createdTimestamp: 2_100 },
        { targetId: 'member-1', executorId: 'admin', createdTimestamp: 2_200 },
        { targetId: 'untouched-channel', executorId: 'moderator', createdTimestamp: 1_000 },
      ],
    });
    expect(plan.cleanup).toEqual([{ resource: 'channel', id: 'untouched-channel' }]);
    expect(plan.restore).toEqual([]);
    expect(plan.memberRoleChanges).toEqual([]);
    expect(plan.skipped.map((item) => item.targetId)).toEqual([
      'reused-channel',
      'role-fixed-by-admin',
      'member-1',
    ]);
  });

  it('journal reports touches by other executors only', () => {
    const journal = new IncidentAuditJournal();
    journal.record('g', entry({ id: 'a', targetId: 't1', createdTimestamp: 1_500 }), 2_000);
    journal.record(
      'g',
      entry({ id: 'b', executorId: 'mod', targetId: 't1', createdTimestamp: 1_600 }),
      2_000,
    );
    expect(journal.touchesSince('g', 'actor', 1_000)).toEqual([
      { targetId: 't1', executorId: 'mod', createdTimestamp: 1_600 },
    ]);
  });
});
