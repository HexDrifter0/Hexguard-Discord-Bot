import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';

const GUILD = '910000000000000001';
const ENABLED_ROW = {
  guild_id: GUILD,
  enabled: true,
  log_channel_id: '910000000000000002',
  channel_delete_threshold: 3,
  channel_create_threshold: 5,
  role_delete_threshold: 3,
  role_create_threshold: 5,
  ban_kick_threshold: 5,
  window_seconds: 60,
  cooldown_seconds: 60,
  actions_enabled: true,
  dry_run: false,
  response_action: 'ban',
  quarantine_role_id: null,
  timeout_minutes: 60,
  rollback_mode: 'cleanup',
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('Supabase outages must not crash protection', () => {
  beforeEach(() => {
    vi.stubEnv('SUPABASE_URL', 'https://db.test');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'x');
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('keeps the last known-good Anti-nuke settings when Supabase later fails', async () => {
    let healthy = true;
    let now = Date.now();
    vi.spyOn(Date, 'now').mockImplementation(() => now);
    vi.stubGlobal('fetch', async (input: unknown) => {
      const url = String(input);
      if (!healthy) return new Response('down', { status: 503 });
      if (url.includes('antinuke_settings')) return jsonResponse([ENABLED_ROW]);
      return jsonResponse([]);
    });
    const { getAntiNukeSettings } = await import('../src/dashboard-api.js');
    const first = await getAntiNukeSettings(GUILD);
    expect(first).toMatchObject({ enabled: true, actionsEnabled: true, responseAction: 'ban' });

    healthy = false;
    now += 16_000;
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const kept = await getAntiNukeSettings(GUILD);
    expect(kept.enabled).toBe(true);
    expect(kept.responseAction).toBe('ban');
    await vi.waitFor(
      () => {
        expect(
          warn.mock.calls.some((call) =>
            String(call[0]).includes('preserving the last known-good configuration'),
          ),
        ).toBe(true);
      },
      { timeout: 2_000 },
    );
    expect((await getAntiNukeSettings(GUILD)).enabled).toBe(true);
  });

  it('keeps protecting when Supabase answers slowly', async () => {
    vi.stubGlobal('fetch', async (input: unknown) => {
      await new Promise((resolve) => setTimeout(resolve, 40));
      const url = String(input);
      if (url.includes('antinuke_settings'))
        return jsonResponse([{ ...ENABLED_ROW, guild_id: '910000000000000077' }]);
      return jsonResponse([]);
    });
    const { getAntiNukeSettings } = await import('../src/dashboard-api.js');
    await expect(getAntiNukeSettings('910000000000000077')).resolves.toMatchObject({
      enabled: true,
      actionsEnabled: true,
      responseAction: 'ban',
    });
    const source = readFileSync(new URL('../src/dashboard-api.ts', import.meta.url), 'utf8');
    expect(source).toContain('AbortSignal.timeout(10_000)');
  });

  it('does not throw when the first settings load fails, and logs the failure', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new Error('connect ETIMEDOUT');
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { getAntiNukeSettings, onAntiNukeUnprotected } = await import('../src/dashboard-api.js');
    const unprotected: string[] = [];
    onAntiNukeUnprotected((guildId) => unprotected.push(guildId));

    await expect(getAntiNukeSettings('910000000000000099')).resolves.toMatchObject({
      enabled: false,
      actionsEnabled: false,
    });
    expect(warn.mock.calls.some((call) => String(call[0]).includes('Full settings refresh failed'))).toBe(
      true,
    );
    expect(unprotected).toContain('910000000000000099');
  });

  it('returns disabled defaults when Supabase is not configured, without throwing', async () => {
    vi.stubEnv('SUPABASE_URL', '');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', '');
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const { getAntiNukeSettings } = await import('../src/dashboard-api.js');
    await expect(getAntiNukeSettings('910000000000000088')).resolves.toMatchObject({
      enabled: false,
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    const { onAntiNukeUnprotected } = await import('../src/dashboard-api.js');
    const unprotected: string[] = [];
    onAntiNukeUnprotected((guildId) => unprotected.push(guildId));
    await getAntiNukeSettings('910000000000000088');
    expect(unprotected).toEqual([]);
  });

  it('persists a case failure as null and logs it instead of throwing', async () => {
    vi.stubGlobal('fetch', async () => new Response('nope', { status: 500 }));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { createAntiNukeCase, updateAntiNukeCase } = await import('../src/dashboard-api.js');
    await expect(
      createAntiNukeCase({
        guildId: GUILD,
        executorId: '910000000000000003',
        targetId: null,
        eventKind: 'channel-delete',
        tactic: { id: 'x', name: 'x' } as never,
        eventCount: 3,
        threshold: 3,
        windowSeconds: 60,
        severity: 'S2',
        action: 'ban',
        actionStatus: 'applied',
        actionReason: 'banned',
        dryRun: false,
        undoData: null,
      }),
    ).resolves.toBeNull();
    expect(warn).toHaveBeenCalled();
    await expect(updateAntiNukeCase('case-1', { reminded_at: 'now' }, GUILD)).resolves.toBe(false);
  });

  it('contains before writing the case, and skips rollback if the case cannot be stored', () => {
    const source = readFileSync(new URL('../src/index.ts', import.meta.url), 'utf8');
    const handler = source.slice(
      source.indexOf('async function processAntiNukeAuditEntry'),
      source.indexOf('client.on(Events.GuildAuditLogEntryCreate'),
    );
    expect(handler.indexOf('executeAntiNukeAction')).toBeGreaterThan(-1);
    expect(handler.indexOf('executeAntiNukeAction')).toBeLessThan(handler.indexOf('createAntiNukeCase'));
    expect(handler).toContain('Case storage was unavailable, so automatic rollback was skipped.');
    expect(handler).toContain("console.error('Anti-nuke audit alert handler failed:'");
  });

  it('tells the server when settings cannot be loaded and protection is off', () => {
    const source = readFileSync(new URL('../src/index.ts', import.meta.url), 'utf8');
    expect(source).toContain('Anti-nuke is OFF for guild');
    expect(source).toContain('it is off until storage is back');
  });
});
