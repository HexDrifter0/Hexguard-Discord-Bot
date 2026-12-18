import { describe, expect, it } from 'vitest';
import {
  buildBotListTargets,
  formatBotListResults,
  postBotListStats,
  type FetchLike,
} from '../src/bot-list-stats.js';

const stats = { guildCount: 12, userCount: 340, shardCount: 1 };

describe('bot directory stats', () => {
  it('skips every directory when no token is configured', () => {
    expect(buildBotListTargets('1', stats, {})).toEqual([]);
    expect(buildBotListTargets('1', stats, { TOPGG_TOKEN: '  ', DBL_TOKEN: '' })).toEqual([]);
  });

  it('builds the right endpoint and body for each configured directory', () => {
    const targets = buildBotListTargets('42', stats, {
      TOPGG_TOKEN: 'a',
      DBL_TOKEN: 'b',
      DBOTSGG_TOKEN: 'c',
    });
    expect(targets.map((t) => [t.name, t.url, t.body])).toEqual([
      ['top.gg', 'https://top.gg/api/bots/42/stats', { server_count: 12, shard_count: 1 }],
      [
        'discordbotlist',
        'https://discordbotlist.com/api/v1/bots/42/stats',
        { guilds: 12, users: 340 },
      ],
      [
        'discord.bots.gg',
        'https://discord.bots.gg/api/v1/bots/42/stats',
        { guildCount: 12, shardCount: 1 },
      ],
    ]);
  });

  it('posts with the token as Authorization and reports each result', async () => {
    const calls: { url: string; auth: string; body: string }[] = [];
    const fetchImpl: FetchLike = async (url, init) => {
      calls.push({ url, auth: init.headers.Authorization, body: init.body });
      return { ok: !url.includes('top.gg'), status: url.includes('top.gg') ? 401 : 200 };
    };
    const results = await postBotListStats('7', stats, {
      env: { TOPGG_TOKEN: 'tg', DBL_TOKEN: 'dbl' },
      fetchImpl,
    });
    expect(calls).toHaveLength(2);
    expect(calls[1]).toEqual({
      url: 'https://discordbotlist.com/api/v1/bots/7/stats',
      auth: 'dbl',
      body: JSON.stringify({ guilds: 12, users: 340 }),
    });
    expect(formatBotListResults(results)).toBe('top.gg: failed (401), discordbotlist: ok (200)');
  });

  it('never throws and never leaks the token in errors', async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error('boom secret-token boom');
    };
    const results = await postBotListStats('7', stats, {
      env: { DBL_TOKEN: 'secret-token' },
      fetchImpl,
    });
    expect(results).toEqual([{ name: 'discordbotlist', ok: false, error: 'boom *** boom' }]);
  });
});
