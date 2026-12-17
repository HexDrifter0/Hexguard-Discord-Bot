import { AuditLogEvent, PermissionFlagsBits, type Guild } from 'discord.js';

export type IncidentAuditChange = { key: string; old?: unknown; new?: unknown };
export type IncidentAuditRecord = {
  id: string;
  action: number;
  executorId: string | null;
  targetId: string | null;
  createdTimestamp: number;
  changes: IncidentAuditChange[];
};

export type IncidentCleanupTarget = {
  resource: 'channel' | 'role' | 'webhook' | 'invite' | 'emoji' | 'sticker';
  id: string;
};

export type IncidentRollbackPlan = {
  guildId: string;
  actorId: string;
  startAt: number;
  endAt: number;
  cleanup: IncidentCleanupTarget[];
  restore: IncidentAuditRecord[];
  memberRoleChanges: Array<{ memberId: string; addBack: string[]; remove: string[] }>;
};

const CREATE_ACTIONS = new Map<number, IncidentCleanupTarget['resource']>([
  [AuditLogEvent.ChannelCreate, 'channel'],
  [AuditLogEvent.RoleCreate, 'role'],
  [AuditLogEvent.WebhookCreate, 'webhook'],
  [AuditLogEvent.InviteCreate, 'invite'],
  [AuditLogEvent.EmojiCreate, 'emoji'],
  [AuditLogEvent.StickerCreate, 'sticker'],
]);

const RESTORE_ACTIONS = new Set<number>([
  AuditLogEvent.ChannelDelete,
  AuditLogEvent.RoleDelete,
  AuditLogEvent.ChannelUpdate,
  AuditLogEvent.RoleUpdate,
  AuditLogEvent.GuildUpdate,
  AuditLogEvent.MemberRoleUpdate,
]);

/** Pure planner: only audit records explicitly attributed to this actor and time window qualify. */
export function planIncidentRollback(input: {
  guildId: string;
  actorId: string;
  startAt: number;
  endAt: number;
  entries: IncidentAuditRecord[];
}): IncidentRollbackPlan {
  const cleanup: IncidentCleanupTarget[] = [];
  const restore: IncidentAuditRecord[] = [];
  const memberRoleChanges: IncidentRollbackPlan['memberRoleChanges'] = [];
  const seen = new Set<string>();

  for (const entry of input.entries) {
    if (
      entry.executorId !== input.actorId ||
      entry.createdTimestamp < input.startAt ||
      entry.createdTimestamp > input.endAt ||
      !entry.targetId
    ) continue;

    const resource = CREATE_ACTIONS.get(entry.action);
    if (resource) {
      const key = resource + ':' + entry.targetId;
      if (!seen.has(key)) {
        seen.add(key);
        cleanup.push({ resource, id: entry.targetId });
      }
    }

    if (RESTORE_ACTIONS.has(entry.action)) restore.push(entry);

    if (entry.action === AuditLogEvent.MemberRoleUpdate) {
      const added = entry.changes.find((change) => change.key === '$add')?.new;
      const removed = entry.changes.find((change) => change.key === '$remove')?.new;
      const addBack = Array.isArray(removed)
        ? removed.flatMap((role) => role && typeof role === 'object' && 'id' in role ? [String(role.id)] : [])
        : [];
      const remove = Array.isArray(added)
        ? added.flatMap((role) => role && typeof role === 'object' && 'id' in role ? [String(role.id)] : [])
        : [];
      if (addBack.length || remove.length) {
        memberRoleChanges.push({ memberId: entry.targetId, addBack, remove });
      }
    }
  }

  return {
    guildId: input.guildId,
    actorId: input.actorId,
    startAt: input.startAt,
    endAt: input.endAt,
    cleanup,
    restore,
    memberRoleChanges,
  };
}

const MAX_GUILDS = 100;
const MAX_ENTRIES_PER_ACTOR = 250;
const ENTRY_TTL_MS = 15 * 60_000;

/** Bounded in-memory audit journal. Persisted case data remains the durable incident record. */
export class IncidentAuditJournal {
  private readonly records = new Map<string, IncidentAuditRecord[]>();

  record(guildId: string, entry: IncidentAuditRecord, now = Date.now()) {
    if (!entry.executorId || !entry.targetId) return;
    const key = guildId + ':' + entry.executorId;
    const current = (this.records.get(key) ?? []).filter(
      (record) => now - record.createdTimestamp <= ENTRY_TTL_MS,
    );
    current.push({ ...entry, changes: entry.changes.slice(0, 50) });
    this.records.delete(key);
    this.records.set(key, current.slice(-MAX_ENTRIES_PER_ACTOR));
    while (this.records.size > MAX_GUILDS) {
      const oldest = this.records.keys().next().value;
      if (oldest) this.records.delete(oldest);
      else break;
    }
  }

  get(guildId: string, actorId: string, startAt: number, endAt = Date.now()) {
    return (this.records.get(guildId + ':' + actorId) ?? []).filter(
      (entry) => entry.createdTimestamp >= startAt && entry.createdTimestamp <= endAt,
    );
  }

  clear(guildId: string, actorId: string) {
    this.records.delete(guildId + ':' + actorId);
  }
}

export type IncidentCleanupReport = {
  channelsDeleted: number;
  rolesDeleted: number;
  webhooksDeleted: number;
  invitesDeleted: number;
  emojisDeleted: number;
  stickersDeleted: number;
  messagesDeleted: number;
  failures: string[];
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Executes only exact target IDs from the actor-attributed audit plan, sequentially. */
export async function cleanupIncidentResources(
  guild: Guild,
  plan: IncidentRollbackPlan,
  options: { delayMs?: number; now?: number } = {},
): Promise<IncidentCleanupReport> {
  const report: IncidentCleanupReport = {
    channelsDeleted: 0, rolesDeleted: 0, webhooksDeleted: 0, invitesDeleted: 0,
    emojisDeleted: 0, stickersDeleted: 0, messagesDeleted: 0, failures: [],
  };
  const delayMs = Math.max(150, options.delayMs ?? 350);
  const reason = 'Hexguard automatic post-incident rollback for actor ' + plan.actorId;
  const bot = guild.members.me;
  const canManageRoles = Boolean(bot?.permissions.has(PermissionFlagsBits.ManageRoles));
  const canManageChannels = Boolean(bot?.permissions.has(PermissionFlagsBits.ManageChannels));
  const canManageWebhooks = Boolean(bot?.permissions.has(PermissionFlagsBits.ManageWebhooks));
  const canManageGuildExpressions = Boolean(bot?.permissions.has(PermissionFlagsBits.ManageGuildExpressions));
  const canManageGuild = Boolean(bot?.permissions.has(PermissionFlagsBits.ManageGuild));

  for (const target of plan.cleanup) {
    try {
      if (target.resource === 'channel') {
        if (!canManageChannels) throw new Error('Missing Manage Channels');
        const channel = await guild.channels.fetch(target.id);
        if (channel && channel.deletable) {
          await channel.delete(reason);
          report.channelsDeleted++;
        }
      } else if (target.resource === 'role') {
        if (!canManageRoles) throw new Error('Missing Manage Roles');
        const role = await guild.roles.fetch(target.id);
        if (role && !role.managed && role.editable && role.id !== guild.id &&
          bot && bot.roles.highest.comparePositionTo(role) > 0) {
          await role.delete(reason);
          report.rolesDeleted++;
        } else if (role) throw new Error('Role is managed or above Hexguard');
      } else if (target.resource === 'webhook') {
        if (!canManageWebhooks) throw new Error('Missing Manage Webhooks');
        const hooks = await guild.fetchWebhooks();
        const hook = hooks.get(target.id);
        if (hook) { await hook.delete(reason); report.webhooksDeleted++; }
      } else if (target.resource === 'invite') {
        if (!canManageGuild) throw new Error('Missing Manage Server');
        const invites = await guild.invites.fetch();
        const invite = invites.get(target.id);
        if (invite) { await invite.delete(reason); report.invitesDeleted++; }
      } else if (target.resource === 'emoji') {
        if (!canManageGuildExpressions) throw new Error('Missing Manage Expressions');
        const emoji = await guild.emojis.fetch(target.id);
        if (emoji) { await emoji.delete(reason); report.emojisDeleted++; }
      } else if (target.resource === 'sticker') {
        if (!canManageGuildExpressions) throw new Error('Missing Manage Expressions');
        const sticker = await guild.stickers.fetch(target.id);
        if (sticker) { await sticker.delete(reason); report.stickersDeleted++; }
      }
    } catch (error) {
      report.failures.push(target.resource + ' ' + target.id + ': ' +
        (error instanceof Error ? error.message : 'Discord API error'));
    }
    await wait(delayMs);
  }

  const channels = [...guild.channels.cache.values()].filter(
    (channel) => channel.isTextBased() && 'messages' in channel,
  );
  for (const channel of channels) {
    try {
      const messages = await (channel as typeof channel & {
        messages: { fetch: (options: { limit: number }) => Promise<Map<string, { author: { id: string }; createdTimestamp: number }>> };
        bulkDelete: (messages: string[], filterOld?: boolean, reason?: string) => Promise<unknown>;
      }).messages.fetch({ limit: 100 });
      const now = options.now ?? Date.now();
      const ids = [...messages.entries()]
        .filter(([, message]) =>
          message.author.id === plan.actorId &&
          message.createdTimestamp >= plan.startAt &&
          message.createdTimestamp <= plan.endAt &&
          now - message.createdTimestamp < 14 * 24 * 60 * 60 * 1000,
        )
        .map(([id]) => id);
      if (ids.length) {
        await (channel as typeof channel & { bulkDelete: (messages: string[], filterOld?: boolean, reason?: string) => Promise<unknown> })
          .bulkDelete(ids, true, reason);
        report.messagesDeleted += ids.length;
      }
    } catch (error) {
      report.failures.push('messages in channel ' + channel.id + ': ' +
        (error instanceof Error ? error.message : 'Discord API error'));
    }
    await wait(delayMs);
  }
  return report;
}
