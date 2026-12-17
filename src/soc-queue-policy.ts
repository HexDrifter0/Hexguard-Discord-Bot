import { PermissionFlagsBits, type Role } from 'discord.js';

export function isSocQueuePrincipalAllowed(
  principalId: string,
  guildId: string,
  botId: string,
  staffRoleIds: readonly string[],
) {
  return (
    principalId !== guildId &&
    (principalId === botId || staffRoleIds.includes(principalId))
  );
}

export function isSocQueueChannelAllowed(
  channelId: string,
  publicPanelChannelIds: readonly string[],
) {
  return !publicPanelChannelIds.includes(channelId);
}

export function hasUnconfiguredAdministratorRole(
  roles: Iterable<Role>,
  staffRoleIds: readonly string[],
) {
  return [...roles].some(
    (role) =>
      role.permissions.has(PermissionFlagsBits.Administrator) &&
      !staffRoleIds.includes(role.id),
  );
}
