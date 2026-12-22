import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_RAID_SETTINGS } from '../src/raid.js';
import {
  forgetRaidSettings,
  getRaidSettings,
  invalidateRaidSettingsCache,
} from '../src/raid-store.js';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('Raid settings last-known-good fallback', () => {
  it('preserves the last successful configuration when storage becomes unavailable', async () => {
    const guildId = 'raid-lkg-test';
    vi.stubEnv('SUPABASE_URL', 'https://supabase.example');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-service-role-key');
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ enabled: true, join_threshold: 12 }]), { status: 200 }),
      )
      .mockResolvedValueOnce(new Response('temporary storage outage', { status: 503 }))
      .mockResolvedValueOnce(new Response('temporary storage outage', { status: 503 }));
    vi.stubGlobal('fetch', fetch);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    expect(await getRaidSettings(guildId)).toMatchObject({ enabled: true, joinThreshold: 12 });
    invalidateRaidSettingsCache(guildId);

    expect(await getRaidSettings(guildId)).toMatchObject({
      ...DEFAULT_RAID_SETTINGS,
      enabled: true,
      joinThreshold: 12,
    });

    vi.stubEnv('SUPABASE_URL', '');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', '');
    invalidateRaidSettingsCache(guildId);
    expect(await getRaidSettings(guildId)).toMatchObject({
      ...DEFAULT_RAID_SETTINGS,
      enabled: true,
      joinThreshold: 12,
    });

    forgetRaidSettings(guildId);
    expect(await getRaidSettings(guildId)).toMatchObject(DEFAULT_RAID_SETTINGS);
  });
});
