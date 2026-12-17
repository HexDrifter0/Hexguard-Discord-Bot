import { Events, PermissionFlagsBits, type Client, type Message, type TextChannel, type ThreadChannel } from 'discord.js';
import { MessageFloodMonitor } from './message-flood.js';
import { getRaidSettings } from './raid-store.js';
import { getAntiNukeSettings } from './dashboard-api.js';
import { isAntiNukeMemberTrusted } from './antinuke-actions.js';
import { postRaidLog } from './raid-runtime.js';
const monitor = new MessageFloodMonitor();
const cooldowns = new Map<string, number>();
async function deleteBurstMessages(message: Message, ids: string[]) {
  const channel = message.channel as TextChannel | ThreadChannel;
  if (!('messages' in channel) || !('bulkDelete' in channel)) return 0;
  const fetched = await channel.messages.fetch({ limit: 100 }).catch(() => null);
  if (!fetched) return 0;
  const targets = fetched.filter((entry) => ids.includes(entry.id));
  if (!targets.size) return 0;
  try { await channel.bulkDelete(targets, true); return targets.size; }
  catch { let deleted = 0; for (const entry of targets.values()) { if (await entry.delete().then(() => true).catch(() => false)) deleted++; } return deleted; }
}
export function registerMessageFloodProtection(client: Client) {
  client.on(Events.MessageCreate, async (message: Message) => {
    const guild = message.guild;
    if (!guild || message.author.id === client.user?.id || (message.author.bot && !message.webhookId)) return;
    try {
      const settings = await getRaidSettings(guild.id);
      if (!settings.messageFloodEnabled) return;
      const webhook = Boolean(message.webhookId);
      const anti = await getAntiNukeSettings(guild.id).catch(() => null);
      if (!webhook && (message.author.id === guild.ownerId || anti?.trustedUserIds.includes(message.author.id))) return;
      const member = webhook ? null : message.member ?? await guild.members.fetch(message.author.id).catch(() => null);
      if (member && anti && isAntiNukeMemberTrusted(member, guild.ownerId, anti.trustedRoleIds, true)) return;
      const detection = monitor.record({ guildId: guild.id, authorId: message.webhookId ?? message.author.id, messageId: message.id, channelId: message.channelId, content: message.content, isWebhook: webhook, isBot: message.author.bot && !webhook, mentionEveryone: message.mentions.everyone }, settings);
      if (!detection) return;
      const key = guild.id + ':' + detection.authorId;
      if ((cooldowns.get(key) ?? 0) > Date.now()) return;
      cooldowns.set(key, Date.now() + 30_000);
      while (cooldowns.size > 2_000) cooldowns.delete(cooldowns.keys().next().value!);
      const deleted = webhook && settings.webhookSpamAction === 'alert_only' ? 0 : await deleteBurstMessages(message, detection.messageIds);
      let action = webhook ? 'alert_only' : 'messages_deleted';
      if (webhook && settings.webhookSpamAction === 'delete-webhook' && message.webhookId) {
        const hooks = await guild.fetchWebhooks();
        const hook = hooks.get(message.webhookId);
        if (hook) { await hook.delete('Hexguard detected webhook spam'); action = 'webhook_deleted'; }
      } else if (!webhook && settings.timeoutMinutes > 0 && member?.moderatable) {
        await member.timeout(settings.timeoutMinutes * 60_000, 'Hexguard message flood protection');
        action = 'timeout_' + settings.timeoutMinutes + 'm';
      }
      await postRaidLog(guild, 'Hexguard · ' + (webhook ? 'Webhook spam detected' : 'Message flood detected'), 'Author: ' + (webhook ? 'webhook ' : '<@') + detection.authorId + (webhook ? '' : '>') + '\nDetection: ' + detection.kind + '\nMessages detected: ' + detection.count + '\nMessages deleted: ' + deleted + '\nResponse: ' + action);
    } catch (error) { console.error('Message flood protection failed for ' + guild.id, error); }
  });
}
