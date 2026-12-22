import { describe, expect, it } from 'vitest';
import { ChannelType, OverwriteType } from 'discord.js';
import { readFileSync } from 'node:fs';
import {
  channelLabel,
  formatIncidentRestoreWarning,
  pickRestoreSnapshot,
  planIsEmpty,
  planRestore,
} from '../src/snapshot-restore.js';
import { discordTime } from '../src/snapshots.js';
import type { GuildStructureSnapshot } from '../src/snapshots.js';

const G = '100';
const snap = {
  schema_version: 1,
  captured_at: '2026-12-17T00:00:00Z',
  roles: [
    {
      id: G,
      name: '@everyone',
      color: 0,
      permissions: '1024',
      position: 0,
      hoist: false,
      mentionable: false,
    },
    {
      id: 'mod',
      name: 'Mod',
      color: 1,
      permissions: '8192',
      position: 2,
      hoist: true,
      mentionable: false,
    },
    {
      id: 'gone',
      name: 'Gone',
      color: 2,
      permissions: '0',
      position: 1,
      hoist: false,
      mentionable: false,
    },
  ],
  channels: [
    {
      id: 'cat',
      name: 'staff',
      type: ChannelType.GuildCategory,
      position: 0,
      parent_id: null,
      topic: null,
      slowmode: 0,
      nsfw: false,
      overwrites: [],
    },
    {
      id: 'txt',
      name: 'general',
      type: ChannelType.GuildText,
      position: 1,
      parent_id: 'cat',
      topic: 'hi',
      slowmode: 0,
      nsfw: false,
      overwrites: [{ id: G, type: OverwriteType.Role, allow: '0', deny: '2048' }],
    },
    {
      id: 'lost',
      name: 'logs',
      type: ChannelType.GuildText,
      position: 2,
      parent_id: 'gonecat',
      topic: null,
      slowmode: 5,
      nsfw: false,
      overwrites: [],
    },
    {
      id: 'gonecat',
      name: 'old',
      type: ChannelType.GuildCategory,
      position: 3,
      parent_id: null,
      topic: null,
      slowmode: 0,
      nsfw: false,
      overwrites: [],
    },
  ],
  settings: {} as GuildStructureSnapshot['settings'],
} as GuildStructureSnapshot;

describe('guided restore plan', () => {
  it('is empty when nothing changed', () => {
    const plan = planRestore(
      snap,
      G,
      snap.roles.map((r) => ({ id: r.id, permissions: r.permissions })),
      snap.channels.map((c) => ({ id: c.id, overwrites: c.overwrites })),
    );
    expect(planIsEmpty(plan)).toBe(true);
  });

  it('finds deleted roles/channels and changed permissions, categories first, never @everyone', () => {
    const plan = planRestore(
      snap,
      G,
      [
        { id: G, permissions: '1024' },
        { id: 'mod', permissions: '8200' },
        { id: 'bot', permissions: '8', managed: true },
      ],
      [
        { id: 'cat', overwrites: [] },
        { id: 'txt', overwrites: [] },
      ],
    );
    expect(plan.missingRoles.map((r) => r.id)).toEqual(['gone']);
    expect(plan.rolePermissionChanges.map((c) => c.role.id)).toEqual(['mod']);
    expect(plan.missingChannels.map((c) => c.id)).toEqual(['gonecat', 'lost']);
    expect(plan.overwriteChanges.map((c) => c.channel.id)).toEqual(['txt']);
  });
});

describe('retest fixes', () => {
  it('detects an @everyone overwrite added to a channel that had none (category-synced)', () => {
    const plan = planRestore(
      snap,
      G,
      snap.roles.map((r) => ({ id: r.id, permissions: r.permissions })),
      [
        { id: 'cat', overwrites: [{ id: G, type: OverwriteType.Role, allow: '0', deny: '64' }] },
        { id: 'txt', overwrites: snap.channels[1]!.overwrites },
        { id: 'lost', overwrites: [] },
        { id: 'gonecat', overwrites: [] },
      ],
    );
    expect(plan.overwriteChanges.map((c) => [c.channel.id, c.removeIds])).toEqual([['cat', [G]]]);
  });

  it('ignores overwrites for roles created after the snapshot', () => {
    const plan = planRestore(
      snap,
      G,
      snap.roles.map((r) => ({ id: r.id, permissions: r.permissions })),
      [
        {
          id: 'cat',
          overwrites: [{ id: 'newrole', type: OverwriteType.Role, allow: '0', deny: '64' }],
        },
        { id: 'txt', overwrites: snap.channels[1]!.overwrites },
        { id: 'lost', overwrites: [] },
        { id: 'gonecat', overwrites: [] },
      ],
    );
    expect(planIsEmpty(plan)).toBe(true);
  });

  it('labels categories without #', () => {
    expect(channelLabel({ name: 'TEST-CAT', type: ChannelType.GuildCategory })).toBe('📁 TEST-CAT');
    expect(channelLabel({ name: 'general', type: ChannelType.GuildText })).toBe('#general');
  });

  it('acknowledges the button before doing any work and catches failures', () => {
    const src = readFileSync(new URL('../src/snapshot-restore.ts', import.meta.url), 'utf8');
    const body = src.slice(src.indexOf('export async function handleSnapshotRestoreButton'));
    expect(body.indexOf('await i.deferUpdate()')).toBeLessThan(body.indexOf('getGuildSnapshot'));
    expect(body).toContain('Guided restore failed');
  });

  it('shows snapshot times as Discord timestamps (viewer timezone)', () => {
    expect(discordTime('2026-12-17T12:00:00Z')).toBe('<t:1797508800:f>');
  });
});

describe('retest D/E: idempotent matching and grantable reporting', () => {
  it('matches re-created roles/channels by name (new IDs) so a second restore is empty', () => {
    const plan = planRestore(
      snap,
      G,
      [
        { id: G, permissions: '1024', name: '@everyone' },
        { id: 'mod', permissions: '8192', name: 'Mod' },
        { id: 'gone2', permissions: '0', name: 'Gone' },
      ],
      [
        {
          id: 'cat',
          name: 'staff',
          type: ChannelType.GuildCategory,
          parent_id: null,
          overwrites: [],
        },
        {
          id: 'txt',
          name: 'general',
          type: ChannelType.GuildText,
          parent_id: 'cat',
          overwrites: snap.channels[1]!.overwrites,
        },
        {
          id: 'old2',
          name: 'old',
          type: ChannelType.GuildCategory,
          parent_id: null,
          overwrites: [],
        },
        {
          id: 'logs2',
          name: 'logs',
          type: ChannelType.GuildText,
          parent_id: 'old2',
          overwrites: [],
        },
      ],
    );
    expect(plan.roleMatch.get('gone')).toBe('gone2');
    expect(plan.channelMatch.get('gonecat')).toBe('old2');
    expect(plan.channelMatch.get('lost')).toBe('logs2');
    expect(planIsEmpty(plan)).toBe(true);
  });

  it('does not match a same-name channel under a different parent', () => {
    const plan = planRestore(
      snap,
      G,
      snap.roles.map((r) => ({ id: r.id, permissions: r.permissions, name: r.name })),
      [
        {
          id: 'cat',
          name: 'staff',
          type: ChannelType.GuildCategory,
          parent_id: null,
          overwrites: [],
        },
        {
          id: 'txt',
          name: 'general',
          type: ChannelType.GuildText,
          parent_id: 'cat',
          overwrites: snap.channels[1]!.overwrites,
        },
        {
          id: 'logsX',
          name: 'logs',
          type: ChannelType.GuildText,
          parent_id: 'cat',
          overwrites: [],
        },
      ],
    );
    expect(plan.missingChannels.map((c) => c.id)).toEqual(['gonecat', 'lost']);
  });

  it('reports permissions Hexguard cannot grant instead of silently dropping them', async () => {
    const { skippedGrants } = await import('../src/snapshot-restore.js');
    const plan = planRestore(
      snap,
      G,
      [
        { id: G, permissions: '1024' },
        { id: 'mod', permissions: '0' },
      ],
      [],
    );
    const skipped = skippedGrants(plan, snap, G, { any: 1024n, everyone: 0n });
    expect(skipped.some((s) => s.startsWith('Mod: ') && s.includes('ManageMessages'))).toBe(true);
  });

  it('removing a permission never depends on Hexguard holding it', () => {
    const src = readFileSync(new URL('../src/snapshot-restore.ts', import.meta.url), 'utf8');
    expect(src).toContain('(cur & want) | (want & ~cur & canAdd)');
  });
});

describe('retest F: ungrantable-only differences count as matching', () => {
  it('drops role changes whose only difference cannot be granted', async () => {
    const { actionablePlan } = await import('../src/snapshot-restore.js');
    const plan = planRestore(
      snap,
      G,
      snap.roles.map((r) => ({ id: r.id, permissions: r.id === 'mod' ? '0' : r.permissions })),
      snap.channels.map((c) => ({ id: c.id, overwrites: c.overwrites })),
    );
    expect(plan.rolePermissionChanges.length).toBe(1);
    expect(planIsEmpty(actionablePlan(plan, G, { any: 1024n, everyone: 0n }))).toBe(true);
    expect(planIsEmpty(actionablePlan(plan, G, { any: 8192n, everyone: 0n }))).toBe(false);
  });
});

describe('managed roles are never recreated', () => {
  const role = (id: string, name: string, managed?: boolean) => ({
    id,
    name,
    color: 0,
    permissions: '8',
    position: 1,
    hoist: false,
    mentionable: false,
    ...(managed === undefined ? {} : { managed }),
  });
  const base = { ...snap, channels: [] } as GuildStructureSnapshot;

  it('skips roles flagged managed in the snapshot', () => {
    const plan = planRestore({ ...base, roles: [role('old-bot', 'Attack Sim', true)] }, G, [], []);
    expect(plan.missingRoles).toEqual([]);
  });

  it('skips incident snapshots when restore is given no number', () => {
    const snapshots = [
      { id: 'incident', origin: 'incident' },
      { id: 'daily', origin: 'daily' },
    ];
    expect(pickRestoreSnapshot(snapshots, null)?.id).toBe('daily');
    expect(pickRestoreSnapshot(snapshots, 1)?.id).toBe('incident');
    expect(pickRestoreSnapshot(snapshots, 2)?.id).toBe('daily');
    expect(
      pickRestoreSnapshot([{ id: 'only-incident', origin: 'incident' }], null),
    ).toBeUndefined();
    const setup = readFileSync(new URL('../src/commands/setup.ts', import.meta.url), 'utf8');
    const restore = setup.slice(
      setup.indexOf(".setName('restore')"),
      setup.indexOf(".setName('export')"),
    );
    expect(restore).toContain(
      'From /snapshot list. Omit the number to restore the latest non-incident snapshot',
    );
    expect(restore).not.toContain('Snapshot number from /snapshot list (1 = latest)');
  });

  it('uses the same latest clean snapshot selection for exports and restores without a number', () => {
    const snapshots = [
      { id: 'incident', origin: 'incident' },
      { id: 'clean-latest', origin: 'daily' },
      { id: 'clean-older', origin: 'manual' },
    ];
    expect(pickRestoreSnapshot(snapshots, null)?.id).toBe('clean-latest');
  });

  it('warns explicitly before restoring an incident capture', () => {
    expect(formatIncidentRestoreWarning('flagged-actor', false)).toContain(
      'incident capture shows the damaged post-attack state',
    );
    expect(formatIncidentRestoreWarning('flagged-actor', false)).toContain('<@flagged-actor>');
    expect(formatIncidentRestoreWarning(undefined, true)).toContain(
      'estado dañado posterior al ataque',
    );
  });

  it('never proposes recreating resources created by the flagged actor', () => {
    const incidentSnapshot = {
      ...snap,
      incident_actor_id: 'flagged-actor',
      incident_created_role_ids: ['gone'],
      incident_created_channel_ids: ['lost'],
    };
    const plan = planRestore(incidentSnapshot, G, [], []);

    expect(plan.missingRoles.map((role) => role.id)).not.toContain('gone');
    expect(plan.missingChannels.map((channel) => channel.id)).not.toContain('lost');
  });

  it('does not match incident-created resources by ID or by fallback name', () => {
    const snapshot = {
      ...snap,
      roles: [
        {
          ...snap.roles[1]!,
          id: 'attacker-role',
          name: 'Staff',
          permissions: '8192',
        },
      ],
      channels: [
        {
          ...snap.channels[1]!,
          id: 'attacker-channel',
          name: 'general',
          parent_id: null,
          overwrites: [{ id: 'attacker-role', type: OverwriteType.Role, allow: '0', deny: '8' }],
        },
        {
          ...snap.channels[1]!,
          id: 'clean-channel',
          name: 'staff-room',
          parent_id: null,
          overwrites: [{ id: 'attacker-role', type: OverwriteType.Role, allow: '0', deny: '8' }],
        },
      ],
      incident_created_role_ids: ['attacker-role'],
      incident_created_channel_ids: ['attacker-channel'],
    } as GuildStructureSnapshot;
    const plan = planRestore(
      snapshot,
      G,
      [
        { id: 'attacker-role', name: 'Staff', permissions: '0' },
        { id: 'legit-role', name: 'Staff', permissions: '0' },
      ],
      [
        {
          id: 'attacker-channel',
          name: 'general',
          type: ChannelType.GuildText,
          parent_id: null,
          overwrites: [],
        },
        {
          id: 'legit-channel',
          name: 'general',
          type: ChannelType.GuildText,
          parent_id: null,
          overwrites: [],
        },
        {
          id: 'clean-channel',
          name: 'staff-room',
          type: ChannelType.GuildText,
          parent_id: null,
          overwrites: [],
        },
      ],
    );

    expect(plan.roleMatch.has('attacker-role')).toBe(false);
    expect(plan.channelMatch.has('attacker-channel')).toBe(false);
    expect(plan.rolePermissionChanges).toEqual([]);
    expect(plan.overwriteChanges).toEqual([]);
  });

  it('does not name-match a missing clean role or channel to an attacker-created ID', () => {
    const snapshot = {
      ...snap,
      roles: [
        {
          ...snap.roles[1]!,
          id: 'clean-role',
          name: 'Staff',
          permissions: '8192',
        },
      ],
      channels: [
        {
          ...snap.channels[1]!,
          id: 'clean-channel',
          name: 'general',
          parent_id: null,
          overwrites: [{ id: G, type: OverwriteType.Role, allow: '0', deny: '8' }],
        },
      ],
      incident_created_role_ids: ['attacker-role'],
      incident_created_channel_ids: ['attacker-channel'],
    } as GuildStructureSnapshot;
    const plan = planRestore(
      snapshot,
      G,
      [{ id: 'attacker-role', name: 'Staff', permissions: '0' }],
      [
        {
          id: 'attacker-channel',
          name: 'general',
          type: ChannelType.GuildText,
          parent_id: null,
          overwrites: [],
        },
      ],
    );

    expect(plan.roleMatch.has('clean-role')).toBe(false);
    expect(plan.channelMatch.has('clean-channel')).toBe(false);
  });

  it('does not name-match a deleted clean role to a role created by a bot the attacker added', () => {
    const botCreatedRoleId = 'added-bot-role';
    const snapshot = {
      ...snap,
      roles: [
        {
          ...snap.roles[1]!,
          id: 'clean-role-missing',
          name: 'Moderator',
          permissions: '8192',
        },
      ],
      channels: [],
      incident_created_role_ids: [botCreatedRoleId],
    } as GuildStructureSnapshot;
    const plan = planRestore(
      snapshot,
      G,
      [
        { id: botCreatedRoleId, name: 'Moderator', permissions: '0' },
        { id: 'legit-role', name: 'Staff', permissions: '8192' },
      ],
      [],
    );

    expect(plan.roleMatch.has('clean-role-missing')).toBe(false);
    expect(plan.rolePermissionChanges).toEqual([]);
  });

  it('runs guided restore under the same guild lock as incident rollback', () => {
    const source = readFileSync(new URL('../src/snapshot-restore.ts', import.meta.url), 'utf8');
    expect(source).toContain('withGuildRollbackLock(guild.id');
    expect(source).toContain('applyRestore(guild, record.snapshot, i.user.id)');
  });

  it('skips legacy snapshot roles whose name matches a current managed role', () => {
    const plan = planRestore(
      { ...base, roles: [role('old-bot', 'Hexguard Attack Sim'), role('gone', 'restore-role-1')] },
      G,
      [{ id: 'new-bot', permissions: '8', managed: true, name: 'Hexguard Attack Sim' }],
      [],
    );
    expect(plan.missingRoles.map((r) => r.name)).toEqual(['restore-role-1']);
  });
});
