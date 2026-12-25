import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChatInputCommandInteraction, Guild } from 'discord.js';
import {
  captureGuildStructure,
  formatSnapshotList,
  formatSnapshotTooLargeError,
  handleSnapshotCommand,
  snapshotByteSize,
  MAX_SNAPSHOT_BYTES,
  SnapshotTooLargeError,
} from '../src/snapshots.js';
import { snapshotExportBody } from '../src/snapshot-codec.js';

const {
  createGuildSnapshot,
  getGuildSnapshot,
  getGuildSnapshotSettings,
  listGuildSnapshots,
  setGuildSnapshotEnabled,
} = vi.hoisted(() => ({
  createGuildSnapshot: vi.fn(),
  getGuildSnapshot: vi.fn(),
  getGuildSnapshotSettings: vi.fn(),
  listGuildSnapshots: vi.fn(),
  setGuildSnapshotEnabled: vi.fn(),
}));

vi.mock('../src/dashboard-api.js', () => ({
  createGuildSnapshot,
  getGuildSnapshot,
  getGuildSnapshotSettings,
  listGuildSnapshots,
  setGuildSnapshotEnabled,
}));

function createGuild() {
  return {
    id: 'guild-1',
    name: '',
    roles: { fetch: vi.fn().mockResolvedValue(new Map()) },
    channels: { fetch: vi.fn().mockResolvedValue(new Map()) },
    verificationLevel: 0,
    defaultMessageNotifications: 0,
    explicitContentFilter: 0,
    mfaLevel: 0,
    preferredLocale: 'en-US',
    afkTimeout: 0,
    afkChannelId: null,
    systemChannelId: null,
    rulesChannelId: null,
    publicUpdatesChannelId: null,
    safetyAlertsChannelId: null,
    nsfwLevel: 0,
    premiumTier: 0,
    features: [],
  } as unknown as Guild;
}

function createInteraction(subcommand: 'enable' | 'now' | 'list', locale: string) {
  return {
    guild: createGuild(),
    locale,
    user: { id: 'user-1' },
    options: { getSubcommand: () => subcommand },
    editReply: vi.fn().mockResolvedValue(undefined),
  } as unknown as ChatInputCommandInteraction & { editReply: ReturnType<typeof vi.fn> };
}

describe('snapshot list wording', () => {
  it('says restore with no number uses the latest non-incident snapshot and marks incidents', () => {
    const snapshots = [
      { created_at: '2026-12-18T14:05:00Z', byte_size: 2048, origin: 'incident' },
      { created_at: '2026-12-18T03:00:00Z', byte_size: 1024, origin: 'daily' },
    ];
    const english = formatSnapshotList(snapshots, false);
    expect(english).toContain(
      'With no number, /snapshot restore uses the latest non-incident snapshot.',
    );
    expect(english).toContain('1. ');
    expect(english).toContain('INCIDENT CAPTURE (damaged post-attack state)');
    expect(english).toContain('2. ');
    expect(english.split('\n')[2]).not.toContain('incident');
    const spanish = formatSnapshotList(snapshots, true);
    expect(spanish).toContain(
      'Sin número, /snapshot restore usa el último snapshot que no sea de incidente.',
    );
    expect(spanish).toContain('CAPTURA DE INCIDENTE (estado dañado tras el ataque)');
  });

  it('displays the JSON export size rather than the compressed storage size', () => {
    const snapshot = {
      description: 'x'.repeat(98_300),
      roles: [{ id: 'role-1', name: 'moderators' }],
      channels: [{ id: 'channel-1', name: 'general', overwrites: [] }],
    };
    const exported = snapshotExportBody('guild-1', '2026-12-18T03:00:00Z', snapshot);
    const exportBytes = Buffer.byteLength(exported, 'utf8');
    const rendered = formatSnapshotList(
      [{ created_at: '2026-12-18T03:00:00Z', byte_size: exportBytes }],
      false,
    );

    expect(Math.ceil(exportBytes / 1000)).toBe(99);
    expect(rendered).toContain('99 KB');
  });
});

describe('snapshot command oversized error handling', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getGuildSnapshotSettings.mockResolvedValue(null);
    listGuildSnapshots.mockResolvedValue([]);
    getGuildSnapshot.mockResolvedValue(null);
  });

  it('lists the size of the exact JSON file that export sends', async () => {
    const snapshot = { description: 'x'.repeat(98_300), roles: [], channels: [] };
    const meta = {
      id: 'snapshot-id',
      created_at: '2026-12-18T03:00:00Z',
      byte_size: 8 * 1024,
      origin: 'daily',
    };
    listGuildSnapshots.mockResolvedValue([meta]);
    getGuildSnapshot.mockResolvedValue({ ...meta, snapshot });
    const interaction = createInteraction('list', 'en-US');
    const exportBytes = Buffer.byteLength(
      snapshotExportBody('guild-1', meta.created_at, snapshot),
      'utf8',
    );

    await handleSnapshotCommand(interaction);

    expect(interaction.editReply).toHaveBeenCalledWith(
      expect.stringContaining(Math.ceil(exportBytes / 1000) + ' KB'),
    );
    expect(interaction.editReply).not.toHaveBeenCalledWith(expect.stringContaining('8 KB'));
  });

  it('falls back to stored size for missing records without aborting the list', async () => {
    const missing = {
      id: 'missing',
      created_at: '2026-12-18T04:00:00Z',
      byte_size: 8_000,
      origin: 'daily',
    };
    const present = {
      id: 'present',
      created_at: '2026-12-18T03:00:00Z',
      byte_size: 8_000,
      origin: 'daily',
    };
    const snapshot = { description: 'x'.repeat(1_500), roles: [], channels: [] };
    listGuildSnapshots.mockResolvedValue([missing, present]);
    getGuildSnapshot.mockImplementation(async (_guildId, id) =>
      id === 'present' ? { ...present, snapshot } : null,
    );
    const interaction = createInteraction('list', 'en-US');
    const exportSize = Math.ceil(
      Buffer.byteLength(snapshotExportBody('guild-1', present.created_at, snapshot), 'utf8') / 1000,
    );

    await expect(handleSnapshotCommand(interaction)).resolves.toBeUndefined();

    const reply = interaction.editReply.mock.calls[0]?.[0] as string;
    expect(interaction.editReply).toHaveBeenCalledWith(
      expect.stringContaining(
        '1. <t:' + Math.floor(Date.parse(missing.created_at) / 1000) + ':f> · 8 KB',
      ),
    );
    expect(interaction.editReply).toHaveBeenCalledWith(
      expect.stringContaining(
        '2. <t:' +
          Math.floor(Date.parse(present.created_at) / 1000) +
          ':f> · ' +
          exportSize +
          ' KB',
      ),
    );
    expect(reply).toContain('1. ');
    expect(reply).toContain('2. ');
  });

  it('never renders undefined KB for a missing or malformed size', async () => {
    const meta = {
      id: 'unknown-size',
      created_at: '2026-12-18T04:00:00Z',
      byte_size: undefined,
      origin: 'daily',
    };
    listGuildSnapshots.mockResolvedValue([meta]);
    getGuildSnapshot.mockResolvedValue(null);
    const interaction = createInteraction('list', 'en-US');

    await handleSnapshotCommand(interaction);

    expect(interaction.editReply).toHaveBeenCalledWith(expect.stringContaining('unknown'));
    expect(interaction.editReply).not.toHaveBeenCalledWith(expect.stringContaining('undefined KB'));
  });

  it('does not save or change settings when snapshots are already enabled', async () => {
    getGuildSnapshotSettings.mockResolvedValue({ enabled: true });
    const interaction = createInteraction('enable', 'en-US');

    await handleSnapshotCommand(interaction);

    expect(interaction.editReply).toHaveBeenCalledWith(
      'Daily snapshots are already enabled; nothing changed.',
    );
    expect(setGuildSnapshotEnabled).not.toHaveBeenCalled();
    expect(createGuildSnapshot).not.toHaveBeenCalled();
  });

  it.each([
    ['enable', 'en-US'],
    ['enable', 'es-ES'],
    ['now', 'en-US'],
    ['now', 'es-ES'],
  ] as const)(
    'replies with the localized size error for /snapshot %s in %s',
    async (subcommand, locale) => {
      const interaction = createInteraction(subcommand, locale);
      const guild = interaction.guild as Guild;
      let seed = 0x12345678;
      guild.name = Array.from({ length: 400 * 1024 }, () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return String.fromCharCode(32 + (seed % 95));
      }).join('');
      const byteSize = snapshotByteSize(await captureGuildStructure(guild));
      expect(byteSize).toBeGreaterThan(MAX_SNAPSHOT_BYTES);
      const expected = formatSnapshotTooLargeError(
        new SnapshotTooLargeError(byteSize, MAX_SNAPSHOT_BYTES),
        locale,
      );

      await expect(handleSnapshotCommand(interaction)).resolves.toBeUndefined();

      expect(interaction.editReply).toHaveBeenCalledWith(expected);
      if (subcommand === 'enable') {
        expect(setGuildSnapshotEnabled).toHaveBeenNthCalledWith(1, 'guild-1', true, 'user-1');
        expect(setGuildSnapshotEnabled).toHaveBeenNthCalledWith(2, 'guild-1', false, 'user-1');
      } else {
        expect(setGuildSnapshotEnabled).not.toHaveBeenCalled();
      }
    },
  );
});
