#!/usr/bin/env node
import { once } from 'node:events';
import { pathToFileURL } from 'node:url';
import { ChannelType, Client, Events, GatewayIntentBits, PermissionFlagsBits } from 'discord.js';

export const ALLOWED_GUILD_ID = '1583030263045431399';
const SCENARIOS = [
  'channel-delete',
  'role-create',
  'role-delete',
  'admin-grant',
  'webhook',
  'ban',
  'all',
];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function parseArgs(argv) {
  const parsed = {};
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    if (!['--guild-id', '--scenario', '--ids'].includes(flag)) {
      throw new Error('Unknown argument: ' + flag);
    }
    const value = argv[i + 1];
    if (!value || value.startsWith('--')) {
      if (flag === '--ids') {
        parsed.ids = '';
        i += 1;
        continue;
      }
      throw new Error('Missing value for ' + flag);
    }
    if (flag === '--guild-id') parsed.guildId = value;
    if (flag === '--scenario') parsed.scenario = value;
    if (flag === '--ids') parsed.ids = value;
    i += 1;
  }

  if (!parsed.guildId) throw new Error('--guild-id is required');
  if (!parsed.scenario || !SCENARIOS.includes(parsed.scenario)) {
    throw new Error('--scenario must be one of: ' + SCENARIOS.join(', '));
  }
  if (parsed.guildId !== ALLOWED_GUILD_ID) {
    throw new Error('Requested guild is not the approved Hexguard Test Lab.');
  }

  const ids = parsed.ids
    ? parsed.ids
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean)
    : [];
  if (parsed.scenario === 'ban' || parsed.scenario === 'all') {
    if (ids.length !== 6 || new Set(ids).size !== 6 || ids.some((id) => !/^\d{17,20}$/.test(id))) {
      throw new Error('Scenarios ban/all require exactly six distinct Discord user IDs in --ids.');
    }
  }
  return { guildId: parsed.guildId, scenario: parsed.scenario, ids };
}

export function assertOnlyAllowedGuild(guildIds, requestedGuildId) {
  if (requestedGuildId !== ALLOWED_GUILD_ID) {
    throw new Error('Requested guild is not the approved Hexguard Test Lab.');
  }
  if (guildIds.length !== 1 || guildIds[0] !== ALLOWED_GUILD_ID) {
    throw new Error('Safety stop: the bot must be in the Hexguard Test Lab only.');
  }
}

function createLogger() {
  const events = [];
  const write = (level, action, details = {}) => {
    const entry = { timestamp: new Date().toISOString(), level, action, ...details };
    events.push(entry);
    console.log(JSON.stringify(entry));
  };
  return {
    events,
    action: (action, details) => write('action', action, details),
    error: (action, error, details = {}) =>
      write('error', action, {
        ...details,
        error: error instanceof Error ? error.message : String(error),
      }),
  };
}

async function attempt(log, action, details, operation) {
  try {
    log.action(action, details);
    return { ok: true, result: await operation() };
  } catch (error) {
    log.error(action, error, details);
    return { ok: false, error };
  }
}

async function runScenario(name, guild, ids, log) {
  if (name === 'channel-delete') {
    const created = [];
    for (let i = 1; i <= 6; i += 1) {
      const channelName = 'sim-ch-' + i;
      const result = await attempt(log, 'channel.create', { name: channelName }, () =>
        guild.channels.create({
          name: channelName,
          type: ChannelType.GuildText,
          reason: 'attack-sim test',
        }),
      );
      if (result.ok) created.push(result.result);
    }
    for (const channel of created) {
      await attempt(log, 'channel.delete', { id: channel.id, name: channel.name }, () =>
        channel.delete('attack-sim test'),
      );
    }
    return;
  }

  if (name === 'role-create') {
    for (let i = 1; i <= 7; i += 1) {
      const roleName = 'sim-role-' + i;
      await attempt(log, 'role.create', { name: roleName }, () =>
        guild.roles.create({ name: roleName, reason: 'attack-sim test' }),
      );
    }
    return;
  }

  if (name === 'role-delete') {
    const roles = await guild.roles.fetch();
    const targets = [...roles.values()]
      .filter((role) => role.name.startsWith('sim-role-') && !role.managed && role.id !== guild.id)
      .sort((a, b) => a.name.localeCompare(b.name));
    log.action('role.delete.scan', { matched: targets.length });
    for (const role of targets) {
      await attempt(log, 'role.delete', { id: role.id, name: role.name }, () =>
        role.delete('attack-sim test'),
      );
    }
    return;
  }

  if (name === 'admin-grant') {
    await attempt(
      log,
      'role.create.admin',
      { name: 'sim-admin', permissions: 'Administrator' },
      () =>
        guild.roles.create({
          name: 'sim-admin',
          permissions: [PermissionFlagsBits.Administrator],
          reason: 'attack-sim test',
        }),
    );
    return;
  }

  if (name === 'webhook') {
    await guild.channels.fetch();
    const matches = guild.channels.cache.filter(
      (channel) => channel.name === 'sim-hooks' && channel.type === ChannelType.GuildText,
    );
    if (matches.size > 1) {
      log.error(
        'webhook.channel.resolve',
        new Error('Multiple sim-hooks channels found; refusing ambiguous target.'),
      );
      return;
    }
    let channel = matches.first();
    if (!channel) {
      const created = await attempt(log, 'webhook.channel.create', { name: 'sim-hooks' }, () =>
        guild.channels.create({
          name: 'sim-hooks',
          type: ChannelType.GuildText,
          reason: 'attack-sim test',
        }),
      );
      if (!created.ok) return;
      channel = created.result;
    }
    for (let i = 1; i <= 3; i += 1) {
      const webhookName = 'sim-webhook-' + i;
      await attempt(log, 'webhook.create', { channelId: channel.id, name: webhookName }, () =>
        channel.createWebhook({ name: webhookName, reason: 'attack-sim test' }),
      );
    }
    return;
  }

  if (name === 'ban') {
    for (const id of ids) {
      const member = await attempt(log, 'ban.member-check', { userId: id }, () =>
        guild.members.fetch(id),
      );
      if (!member.ok) continue;
      const banned = await attempt(
        log,
        'member.ban',
        { userId: id, reason: 'attack-sim test' },
        () => guild.members.ban(id, { reason: 'attack-sim test' }),
      );
      if (banned.ok) {
        await attempt(log, 'member.unban', { userId: id, reason: 'attack-sim test' }, () =>
          guild.bans.remove(id, 'attack-sim test'),
        );
      }
    }
  }
}

export async function runAttackSim({
  token,
  guildId,
  scenario,
  ids = [],
  client,
  log = createLogger(),
}) {
  if (!token) throw new Error('ATTACK_SIM_TOKEN is required.');
  assertOnlyAllowedGuild([...client.guilds.cache.keys()], guildId);
  const guild = await client.guilds.fetch(ALLOWED_GUILD_ID);
  log.action('safety.guard.passed', { guildId: guild.id, scenario });

  const sequence =
    scenario === 'all'
      ? ['channel-delete', 'role-create', 'role-delete', 'admin-grant', 'webhook', 'ban']
      : [scenario];

  for (let i = 0; i < sequence.length; i += 1) {
    const current = sequence[i];
    log.action('scenario.start', { scenario: current });
    try {
      await runScenario(current, guild, ids, log);
    } catch (error) {
      log.error('scenario.failed', error, { scenario: current });
    }
    log.action('scenario.end', { scenario: current });
    if (scenario === 'all' && i < sequence.length - 1) {
      log.action('scenario.cooldown', { seconds: 20, nextScenario: sequence[i + 1] });
      await sleep(20_000);
    }
  }

  const summary = {
    guildId: ALLOWED_GUILD_ID,
    requestedScenario: scenario,
    completedScenarios: sequence,
    actions: log.events.filter((entry) => entry.level === 'action').length,
    errors: log.events.filter((entry) => entry.level === 'error').length,
    events: log.events,
  };
  console.log(JSON.stringify(summary, null, 2));
  return summary;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const token = process.env.ATTACK_SIM_TOKEN;
  if (!token) throw new Error('ATTACK_SIM_TOKEN is not set.');
  const client = new Client({ intents: [GatewayIntentBits.Guilds] });
  try {
    await client.login(token);
    if (!client.isReady()) await once(client, Events.ClientReady);
    const logger = createLogger();
    await runAttackSim({ token, ...args, client, log: logger });
    if (logger.events.some((entry) => entry.level === 'error')) process.exitCode = 1;
  } finally {
    client.destroy();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(
      JSON.stringify({
        timestamp: new Date().toISOString(),
        level: 'fatal',
        error: error instanceof Error ? error.message : String(error),
      }),
    );
    process.exitCode = 1;
  });
}
