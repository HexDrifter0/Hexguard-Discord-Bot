import { AuditLogEvent } from 'discord.js';
import { describe, expect, it } from 'vitest';
import { planIncidentRollback, IncidentAuditJournal } from '../src/incident-rollback.js';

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
