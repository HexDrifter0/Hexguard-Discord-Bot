import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChannelType, Collection, PermissionsBitField } from 'discord.js';
import http, { type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createAntiNukeSettingsLoader } from '../src/antinuke-settings-loader.js';
import {
  DEFAULT_ANTINUKE_SETTINGS,
  weakenedAntiNukeProtections,
  type AntiNukeSettings,
} from '../src/antinuke.js';

const GUILD = '920000000000000001';
const OWNER = '920000000000000007';
const MANAGER = '920000000000000009';
const DELEGATE = '920000000000000010';
const LOG = '920000000000000002';
const LOG2 = '920000000000000004';
const ROLE = '920000000000000003';
const SECRET = 'local-test-secret-local-test-secret';

const active: AntiNukeSettings = {
  ...DEFAULT_ANTINUKE_SETTINGS,
  enabled: true,
  logChannelId: LOG,
  actionsEnabled: true,
  dryRun: false,
  responseAction: 'ban',
  rollbackMode: 'cleanup',
  timeoutMinutes: 60,
};

type Call = { method: string; table: string; body: any };
let calls: Call[] = [];
let tables: Record<string, unknown[]> = {};
let server: Server;
let cookieFor: (userId: string) => string;
let getAntiNukeSettings: typeof import('../src/dashboard-api.js')['getAntiNukeSettings'];
let onAntiNukeUnprotected: typeof import('../src/dashboard-api.js')['onAntiNukeUnprotected'];

const activeRow = {
  guild_id: GUILD,
  enabled: true,
  log_channel_id: LOG,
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

function send(userId: string, body: unknown) {
  const port = (server.address() as AddressInfo).port;
  const payload = JSON.stringify(body);
  return new Promise<{ status: number; body: any }>((resolve, reject) => {
    const request = http.request(
      {
        host: '127.0.0.1',
        port,
        method: 'PATCH',
        path: '/api/guilds/' + GUILD + '/antinuke',
        headers: {
          cookie: 'hexguard_session=' + cookieFor(userId),
          'x-csrf-token': 'c',
          origin: 'https://127.0.0.1:' + port,
          'content-type': 'application/json',
          'content-length': Buffer.byteLength(payload),
        },
      },
      (response) => {
        let text = '';
        response.on('data', (chunk) => (text += chunk));
        response.on('end', () =>
          resolve({ status: response.statusCode!, body: JSON.parse(text || 'null') }),
        );
      },
    );
    request.on('error', reject);
    request.end(payload);
  });
}

const writes = () => calls.filter((call) => call.method !== 'GET');

beforeAll(async () => {
  vi.stubEnv('SESSION_SECRET', SECRET);
  vi.stubEnv('SUPABASE_URL', 'https://db.test');
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'x');
  vi.stubGlobal('fetch', async (input: unknown, init: RequestInit = {}) => {
    const url = new URL(String(input));
    if (url.hostname === 'discord.com')
      return Response.json([{ id: GUILD, name: 'S', icon: null, permissions: '32' }]);
    const table = url.pathname.split('/').pop()!;
    const method = init.method ?? 'GET';
    calls.push({
      method,
      table,
      body: init.body ? JSON.parse(String(init.body)) : null,
    });
    return Response.json(method === 'GET' ? (tables[table] ?? []) : []);
  });
  const dashboardApi = await import('../src/dashboard-api.js');
  const { startDashboardServer } = dashboardApi;
  getAntiNukeSettings = dashboardApi.getAntiNukeSettings;
  onAntiNukeUnprotected = dashboardApi.onAntiNukeUnprotected;
  const { encryptDashboardSession } = await import('../src/dashboard-session.js');
  cookieFor = (id) =>
    encryptDashboardSession(
      {
        user: { id, username: 'u', avatar: null },
        accessToken: 't-' + id,
        csrf: 'c',
        expiresAt: Date.now() + 1e6,
      } as never,
      SECRET,
    );
  const channel = (id: string) => ({
    id,
    type: ChannelType.GuildText,
    isTextBased: () => true,
    permissionsFor: () => new PermissionsBitField(PermissionsBitField.All),
  });
  const guild = {
    id: GUILD,
    name: 'S',
    ownerId: OWNER,
    preferredLocale: 'en-US',
    members: {
      me: {
        permissions: new PermissionsBitField(PermissionsBitField.All),
        roles: { highest: { position: 50 } },
      },
      cache: new Collection(),
    },
    channels: {
      cache: new Collection([
        [LOG, channel(LOG)],
        [LOG2, channel(LOG2)],
      ]),
      fetch: async () => null,
    },
    roles: {
      cache: new Collection([
        [ROLE, { id: ROLE, managed: false }],
        [GUILD, { id: GUILD, managed: false }],
      ]),
    },
  };
  server = startDashboardServer(
    {
      isReady: () => true,
      guilds: { cache: new Collection([[GUILD, guild]]) },
      on() {},
      once() {},
    } as never,
    0,
  );
  await new Promise<void>((resolve) =>
    server.listening ? resolve() : server.once('listening', resolve),
  );
});

afterAll(() => {
  server.close();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

beforeEach(() => {
  calls = [];
  tables = {
    antinuke_settings: [activeRow],
    restore_delegates: [{ guild_id: GUILD, user_id: DELEGATE }],
    antinuke_trusted_users: [],
    antinuke_trusted_roles: [],
  };
});

const weakenings: Array<[string, Partial<AntiNukeSettings>]> = [
  ['enabled', { enabled: false, actionsEnabled: false, dryRun: true, responseAction: 'none' }],
  ['channelDeleteThreshold', { channelDeleteThreshold: 20 }],
  ['channelCreateThreshold', { channelCreateThreshold: 20 }],
  ['roleDeleteThreshold', { roleDeleteThreshold: 20 }],
  ['roleCreateThreshold', { roleCreateThreshold: 20 }],
  ['banKickThreshold', { banKickThreshold: 20 }],
  ['windowSeconds', { windowSeconds: 10 }],
  ['cooldownSeconds', { cooldownSeconds: 600 }],
  ['trustedUserIds', { trustedUserIds: [MANAGER] }],
  ['trustedRoleIds', { trustedRoleIds: [ROLE] }],
  ['actionsEnabled', { actionsEnabled: false }],
  ['dryRun', { dryRun: true }],
  ['responseAction', { responseAction: 'timeout' }],
  ['rollbackMode', { rollbackMode: 'cleanup_and_restore' }],
];

describe('who may change each Anti-nuke setting', () => {
  it.each(weakenings)('treats a weaker %s as owner-or-delegate only', (field, patch) => {
    expect(weakenedAntiNukeProtections(active, { ...active, ...patch }).length).toBeGreaterThan(0);
    expect(field).toBeTruthy();
  });

  it.each(weakenings)('refuses a Manage Server user who weakens %s', async (_field, patch) => {
    const response = await send(MANAGER, { ...active, ...patch });
    expect(response.status).toBe(403);
    expect(writes()).toEqual([]);
  });

  it.each(weakenings.filter(([field]) => field !== 'rollbackMode'))(
    'lets a trusted delegate weaken %s',
    async (_field, patch) => {
      const response = await send(DELEGATE, { ...active, ...patch });
      expect(response.status).toBe(200);
    },
  );

  it('lets the owner weaken every listed protection, including turning rollback off', async () => {
    for (const [, patch] of weakenings) {
      tables.antinuke_settings = [activeRow];
      expect((await send(OWNER, { ...active, ...patch })).status).toBe(200);
    }
    tables.antinuke_settings = [activeRow];
    expect((await send(OWNER, { ...active, rollbackMode: 'off' })).status).toBe(200);
  });

  it('lets a Manage Server user strengthen protection', async () => {
    const response = await send(MANAGER, {
      ...active,
      channelDeleteThreshold: 2,
      windowSeconds: 120,
      cooldownSeconds: 30,
      responseAction: 'ban',
    });
    expect(response.status).toBe(200);
  });

  it('records whether timeout, log channel and quarantine role changes are gated', async () => {
    const timeout = await send(MANAGER, { ...active, timeoutMinutes: 1 });
    const log = await send(MANAGER, { ...active, logChannelId: LOG2 });
    const quarantine = await send(MANAGER, { ...active, quarantineRoleId: ROLE });
    expect(timeout.status).toBe(200);
    expect(log.status).toBe(200);
    expect(quarantine.status).toBe(200);
    expect((await send(DELEGATE, { ...active, timeoutMinutes: 1 })).status).toBe(200);
    expect((await send(OWNER, { ...active, logChannelId: LOG2 })).status).toBe(200);
    expect(weakenedAntiNukeProtections(active, { ...active, timeoutMinutes: 1 })).toEqual([]);
    expect(weakenedAntiNukeProtections(active, { ...active, logChannelId: LOG2 })).toEqual([]);
    expect(weakenedAntiNukeProtections(active, { ...active, quarantineRoleId: ROLE })).toEqual([]);
  });

  it('lets a Manage Server user shorten the timeout while timeout is the response', async () => {
    tables.antinuke_settings = [{ ...activeRow, response_action: 'timeout' }];
    const response = await send(MANAGER, {
      ...active,
      responseAction: 'timeout',
      timeoutMinutes: 1,
    });
    expect(response.status).toBe(200);
  });

  it('lets only the owner turn rollback off, even for a trusted delegate', async () => {
    expect((await send(DELEGATE, { ...active, rollbackMode: 'off' })).status).toBe(403);
    expect((await send(MANAGER, { ...active, rollbackMode: 'off' })).status).toBe(403);
  });
});

describe('Anti-nuke settings availability', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    onAntiNukeUnprotected(() => undefined);
  });

  it('notifies that protection is unverified when Supabase is not configured', async () => {
    const onUnprotected = vi.fn();
    onAntiNukeUnprotected(onUnprotected);
    vi.stubEnv('SUPABASE_URL', '');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', '');

    await expect(getAntiNukeSettings(GUILD)).resolves.toMatchObject({ enabled: false });
    expect(onUnprotected).toHaveBeenCalledWith(GUILD);
  });

  it('notifies when the legacy settings fallback also fails without a last-known-good value', async () => {
    const onUnprotected = vi.fn();
    let currentTime = 0;
    const loader = createAntiNukeSettingsLoader({
      fallback: { enabled: false },
      cacheMs: 1,
      now: () => currentTime,
      isMissingSchemaError: (error: unknown) =>
        error instanceof Error && /PGRST204/.test(error.message),
      warn: vi.fn(),
      onUnprotected,
      load: async () => {
        throw new Error('Supabase request failed (PGRST204): column missing');
      },
      loadLegacy: async () => {
        throw new Error('Supabase request failed (503): unavailable');
      },
      retryDelaysMs: [],
      sleep: async () => undefined,
    });

    await expect(loader.get(GUILD)).resolves.toEqual({ enabled: false });
    currentTime = 2;
    await expect(loader.get(GUILD)).resolves.toEqual({ enabled: false });
    expect(onUnprotected).toHaveBeenCalledTimes(1);
    expect(onUnprotected).toHaveBeenCalledWith(GUILD);
  });
});
