/**
 * Posts Hexguard's public server count to bot directories (top.gg, discordbotlist.com,
 * discord.bots.gg) so their listings and rankings show real numbers.
 *
 * Each directory is opt-in through its own env var. A missing token simply skips that
 * directory, so the bot runs fine before a listing is approved. Tokens are never logged.
 */

export const BOT_LIST_STATS_INTERVAL_MS = 30 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 10_000;

export interface BotListStats {
  guildCount: number;
  userCount: number;
  shardCount: number;
}

export interface BotListTarget {
  name: string;
  url: string;
  token: string;
  body: Record<string, number>;
}

export type FetchLike = (
  url: string,
  init: { method: string; headers: Record<string, string>; body: string; signal?: AbortSignal },
) => Promise<{ ok: boolean; status: number }>;

export interface BotListPostResult {
  name: string;
  ok: boolean;
  status?: number;
  error?: string;
}

function cleanToken(value: string | undefined): string | undefined {
  const token = value?.trim();
  return token ? token : undefined;
}

/** Builds one request per directory that has a token configured. */
export function buildBotListTargets(
  botId: string,
  stats: BotListStats,
  env: Record<string, string | undefined> = process.env,
): BotListTarget[] {
  const guilds = Math.max(0, Math.floor(stats.guildCount));
  const users = Math.max(0, Math.floor(stats.userCount));
  const shards = Math.max(1, Math.floor(stats.shardCount));
  const targets: BotListTarget[] = [];

  const topgg = cleanToken(env.TOPGG_TOKEN);
  if (topgg) {
    targets.push({
      name: 'top.gg',
      url: `https://top.gg/api/bots/${botId}/stats`,
      token: topgg,
      body: { server_count: guilds, shard_count: shards },
    });
  }

  const dbl = cleanToken(env.DBL_TOKEN);
  if (dbl) {
    targets.push({
      name: 'discordbotlist',
      url: `https://discordbotlist.com/api/v1/bots/${botId}/stats`,
      token: dbl,
      body: { guilds, users },
    });
  }

  const dbgg = cleanToken(env.DBOTSGG_TOKEN);
  if (dbgg) {
    targets.push({
      name: 'discord.bots.gg',
      url: `https://discord.bots.gg/api/v1/bots/${botId}/stats`,
      token: dbgg,
      body: { guildCount: guilds, shardCount: shards },
    });
  }

  return targets;
}

/** Posts stats to every configured directory. Never throws; returns one result per target. */
export async function postBotListStats(
  botId: string,
  stats: BotListStats,
  options: { env?: Record<string, string | undefined>; fetchImpl?: FetchLike } = {},
): Promise<BotListPostResult[]> {
  const fetchImpl = options.fetchImpl ?? (fetch as unknown as FetchLike);
  const targets = buildBotListTargets(botId, stats, options.env ?? process.env);
  return Promise.all(
    targets.map(async (target): Promise<BotListPostResult> => {
      try {
        const response = await fetchImpl(target.url, {
          method: 'POST',
          headers: { Authorization: target.token, 'Content-Type': 'application/json' },
          body: JSON.stringify(target.body),
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
        return { name: target.name, ok: response.ok, status: response.status };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        // Make sure a token can never leak through an error message.
        return { name: target.name, ok: false, error: message.split(target.token).join('***') };
      }
    }),
  );
}

export function formatBotListResults(results: BotListPostResult[]): string {
  return results
    .map((r) => `${r.name}: ${r.ok ? 'ok' : 'failed'}${r.status ? ` (${r.status})` : ''}`)
    .join(', ');
}
