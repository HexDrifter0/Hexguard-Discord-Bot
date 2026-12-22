import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DetectionStatePersistence,
  InMemoryDetectionStateStore,
  SupabaseDetectionStateStore,
  type DetectionGuildState,
  type DetectionStateStore,
} from '../src/detection-state-store.js';
import { AntiNukeWindow, DEFAULT_ANTINUKE_SETTINGS } from '../src/antinuke.js';
import { IncidentAuditJournal } from '../src/incident-rollback.js';
import { RaidJoinWindow } from '../src/raid.js';

const settings = { ...DEFAULT_ANTINUKE_SETTINGS, enabled: true };

function runtimeState() {
  const antiNuke = new AntiNukeWindow();
  const journal = new IncidentAuditJournal();
  const raid = new RaidJoinWindow();
  let raidAlertCooldownUntil = 0;
  let raidAnnounceModeUntil = 0;
  return {
    antiNuke,
    journal,
    raid,
    get raidAlertCooldownUntil() {
      return raidAlertCooldownUntil;
    },
    set raidAlertCooldownUntil(value: number) {
      raidAlertCooldownUntil = value;
    },
    get raidAnnounceModeUntil() {
      return raidAnnounceModeUntil;
    },
    set raidAnnounceModeUntil(value: number) {
      raidAnnounceModeUntil = value;
    },
    runtime: {
      capture(guildId: string): DetectionGuildState {
        return {
          antiNuke: antiNuke.snapshotGuild(guildId),
          incidentJournal: journal.snapshotGuild(guildId),
          raid: {
            joinTimestamps: raid.snapshot(guildId),
            alertCooldownUntil: raidAlertCooldownUntil,
            announceModeUntil: raidAnnounceModeUntil,
          },
        };
      },
      restore(guildId: string, state: DetectionGuildState) {
        if (state.antiNuke)
          antiNuke.restoreGuild(
            guildId,
            state.antiNuke as Parameters<AntiNukeWindow['restoreGuild']>[1],
          );
        if (state.incidentJournal)
          journal.restoreGuild(
            guildId,
            state.incidentJournal as Parameters<IncidentAuditJournal['restoreGuild']>[1],
          );
        if (state.raid) {
          raid.restore(guildId, state.raid.joinTimestamps, Date.now());
          raidAlertCooldownUntil = state.raid.alertCooldownUntil;
          raidAnnounceModeUntil = state.raid.announceModeUntil;
        }
      },
      clear(guildId: string) {
        antiNuke.clearGuild(guildId);
        journal.clearGuild(guildId);
        raid.clear(guildId);
      },
    },
  };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('restores active anti-nuke and raid cooldowns on restart', async () => {
  const store = new InMemoryDetectionStateStore();
  const before = runtimeState();
  const now = Date.now();
  before.antiNuke.claimAction('g', 'actor', 60, now);
  before.raidAlertCooldownUntil = now + 60_000;
  before.raidAnnounceModeUntil = now + 30 * 60_000;
  const persistence = new DetectionStatePersistence(store, before.runtime);
  await persistence.hydrateGuild('g');
  persistence.scheduleSave('g', true);
  await persistence.flushGuild('g');

  const after = runtimeState();
  const restarted = new DetectionStatePersistence(store, after.runtime);
  await restarted.hydrateGuild('g');
  expect(after.antiNuke.claimAction('g', 'actor', 60, now + 1_000)).toBe(false);
  expect(after.raidAlertCooldownUntil).toBe(now + 60_000);
  expect(after.raidAnnounceModeUntil).toBe(now + 30 * 60_000);
});

describe('DetectionStatePersistence', () => {
  it('continues an Anti-nuke burst after restarting from persisted state', async () => {
    const store = new InMemoryDetectionStateStore();
    const first = runtimeState();
    const now = Date.now();
    const beforeRestart = new DetectionStatePersistence(store, first.runtime);
    await beforeRestart.hydrateGuild('g');
    first.antiNuke.recordEvent('g', 'actor', 'channel-delete', settings, now - 2_000);
    first.antiNuke.recordEvent('g', 'actor', 'channel-delete', settings, now - 1_000);
    beforeRestart.scheduleSave('g', true);
    await beforeRestart.flushGuild('g');

    const restarted = runtimeState();
    const afterRestart = new DetectionStatePersistence(store, restarted.runtime);
    await afterRestart.hydrateGuild('g');
    expect(
      restarted.antiNuke.recordEvent('g', 'actor', 'channel-delete', settings, now).alert,
    ).not.toBeNull();
  });

  it('keeps processing in memory when Supabase load and save fail', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.stubEnv('SUPABASE_URL', 'https://supabase.example');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'service-role');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('storage unavailable', { status: 503 })),
    );
    const runtime = runtimeState();
    const persistence = new DetectionStatePersistence(
      new SupabaseDetectionStateStore(),
      runtime.runtime,
    );
    await expect(persistence.hydrateGuild('g')).resolves.toBeUndefined();
    runtime.antiNuke.recordEvent('g', 'actor', 'channel-delete', settings, Date.now());
    persistence.scheduleSave('g', true);
    expect(runtime.antiNuke.trackedKeys).toBeGreaterThan(0);
    persistence.forgetLocalGuild('g');

    const downStore: DetectionStateStore = {
      load: async () => null,
      save: async () => {
        throw new Error('Supabase unavailable');
      },
      deleteGuild: async () => {
        throw new Error('Supabase unavailable');
      },
      deleteExpired: async () => {
        throw new Error('Supabase unavailable');
      },
    };
    const fallbackRuntime = runtimeState();
    const fallbackPersistence = new DetectionStatePersistence(downStore, fallbackRuntime.runtime);
    await expect(fallbackPersistence.hydrateGuild('g')).resolves.toBeUndefined();
    fallbackRuntime.antiNuke.recordEvent('g', 'actor', 'channel-delete', settings, Date.now());
    fallbackPersistence.scheduleSave('g', true);
    await fallbackPersistence.flushGuild('g');
    expect(fallbackRuntime.antiNuke.trackedKeys).toBeGreaterThan(0);
    expect(warn).toHaveBeenCalled();
    fallbackPersistence.forgetLocalGuild('g');
  });

  it('drops expired rows during hydration and purges the guild on deletion', async () => {
    const store = new InMemoryDetectionStateStore();
    await store.save(
      'expired',
      { raid: { joinTimestamps: [1], alertCooldownUntil: 2, announceModeUntil: 3 } },
      Date.now() - 1,
    );
    const runtime = runtimeState();
    const persistence = new DetectionStatePersistence(store, runtime.runtime);
    await persistence.hydrateGuild('expired');
    expect(runtime.raid.snapshot('expired')).toEqual([]);

    await store.save(
      'leaving',
      { raid: { joinTimestamps: [Date.now()], alertCooldownUntil: 0, announceModeUntil: 0 } },
      Date.now() + 60_000,
    );
    await persistence.deleteGuild('leaving');
    expect(await store.load('leaving')).toBeNull();
    expect(runtime.raid.snapshot('leaving')).toEqual([]);
  });

  it('restores recent incident rollback snapshots and raid join history', async () => {
    const store = new InMemoryDetectionStateStore();
    const before = runtimeState();
    const prior = new DetectionStatePersistence(store, before.runtime);
    await prior.hydrateGuild('g');
    before.journal.record('g', {
      id: 'audit-1',
      action: 12,
      executorId: 'actor',
      targetId: 'channel',
      createdTimestamp: Date.now(),
      changes: [{ key: 'name', old: 'before', new: 'after' }],
    });
    before.raid.record('g', Date.now(), 10);
    prior.scheduleSave('g', true);
    await prior.flushGuild('g');

    const after = runtimeState();
    const restored = new DetectionStatePersistence(store, after.runtime);
    await restored.hydrateGuild('g');
    expect(after.journal.get('g', 'actor', 0)).toHaveLength(1);
    expect(after.raid.snapshot('g')).toHaveLength(1);
  });
});
