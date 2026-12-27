import { PermissionFlagsBits } from 'discord.js';
import { describe, expect, it, vi } from 'vitest';
import { registerBotScreening, shouldQuarantineBot } from '../src/bot-screening.js';
import type { BotScreeningSettings } from '../src/bot-screening-store.js';

const settings: BotScreeningSettings = {
  enabled: true,
  autoQuarantine: true,
  ignoreOwnerAdded: true,
  logChannelId: null,
};

describe('Bot Screening when the audit log cannot be read', () => {
  it('does not treat an unknown adder as the owner', () => {
    expect(shouldQuarantineBot(settings, null, 'owner', true)).toBe(true);
    expect(shouldQuarantineBot(settings, 'owner', 'owner', true)).toBe(false);
  });

  it('quarantines a dangerous bot when Bot Add audit logs keep failing', async () => {
    vi.stubEnv('SUPABASE_URL', 'https://db.test');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'x');
    vi.stubGlobal('fetch', async (input: unknown, init: RequestInit = {}) => {
      const url = String(input);
      const method = init.method ?? 'GET';
      if (url.includes('bot_screening_settings'))
        return Response.json([
          {
            enabled: true,
            auto_quarantine: true,
            ignore_owner_added: true,
            log_channel_id: null,
          },
        ]);
      if (url.includes('bot_screening_cases') && method === 'POST')
        return Response.json([{ id: 'case-screen' }]);
      return Response.json([]);
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    let onJoin: ((member: unknown) => Promise<void>) | undefined;
    registerBotScreening({
      on: (_event: string, handler: (member: unknown) => Promise<void>) => {
        onJoin = handler;
      },
      user: { id: 'hexguard' },
    } as never);

    const remove = vi.fn(async () => undefined);
    const role = {
      id: 'role-danger',
      managed: false,
    };
    const member = {
      id: 'bot-1',
      user: { bot: true, tag: 'Evil#0001' },
      client: { user: { id: 'hexguard' } },
      permissions: { has: (permission: bigint) => permission === PermissionFlagsBits.Administrator },
      roles: {
        cache: {
          filter: (predicate: (role: { id: string; managed: boolean }) => boolean) => ({
            toJSON: () => [role].filter(predicate),
          }),
          map: (fn: (role: { id: string }) => string) => [role.id],
        },
        remove,
      },
      guild: {
        id: 'guild-screen',
        ownerId: 'owner',
        preferredLocale: 'en-US',
        members: {
          me: {
            permissions: { has: () => true },
            roles: { highest: { comparePositionTo: () => 1 } },
          },
        },
        fetchAuditLogs: vi.fn(async () => {
          throw Object.assign(new Error('Missing Permissions'), { status: 403 });
        }),
        fetchOwner: async () => ({ send: async () => undefined }),
        channels: { fetch: async () => null },
      },
      fetch: async () => member,
    };

    await onJoin?.(member);
    expect(member.guild.fetchAuditLogs).toHaveBeenCalled();
    expect(warn.mock.calls.some((call) => String(call[0]).includes('could not read the Bot Add audit log'))).toBe(
      true,
    );
    expect(remove).toHaveBeenCalled();
    warn.mockRestore();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  }, 10_000);

  it('skips quarantine when Bot Screening settings cannot be loaded', async () => {
    vi.stubEnv('SUPABASE_URL', 'https://db.test');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'x');
    vi.stubGlobal('fetch', async () => new Response('down', { status: 503 }));
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let onJoin: ((member: unknown) => Promise<void>) | undefined;
    registerBotScreening({
      on: (_event: string, handler: (member: unknown) => Promise<void>) => {
        onJoin = handler;
      },
      user: { id: 'hexguard' },
    } as never);
    const remove = vi.fn(async () => undefined);
    const member = {
      id: 'bot-2',
      user: { bot: true, tag: 'Evil#0002' },
      client: { user: { id: 'hexguard' } },
      permissions: { has: () => true },
      roles: { cache: { filter: () => ({ toJSON: () => [] }) }, remove },
      guild: {
        id: 'guild-screen-down',
        ownerId: 'owner',
        fetchAuditLogs: vi.fn(async () => ({ entries: { find: () => undefined } })),
      },
    };
    await expect(onJoin?.(member)).resolves.toBeUndefined();
    expect(remove).not.toHaveBeenCalled();
    expect(
      error.mock.calls.some((call) => String(call[0]).includes('Bot Screening join handler failed')),
    ).toBe(true);
    error.mockRestore();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
});
