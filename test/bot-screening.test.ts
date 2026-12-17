import { describe, expect, it, vi } from 'vitest';
import { getDangerousBotPermissions, getScreenableBotRoles } from '../src/bot-screening.js';
import { PermissionFlagsBits } from 'discord.js';

describe('Bot Screening permission classification', () => {
  it('detects each dangerous permission and ignores harmless permissions', () => {
    const member = {
      permissions: {
        has: (permission: bigint) => [
          PermissionFlagsBits.Administrator,
          PermissionFlagsBits.ManageGuild,
          PermissionFlagsBits.ManageRoles,
          PermissionFlagsBits.ManageChannels,
          PermissionFlagsBits.ManageWebhooks,
          PermissionFlagsBits.BanMembers,
          PermissionFlagsBits.KickMembers,
        ].includes(permission),
      },
    } as never;
    expect(getDangerousBotPermissions(member)).toEqual([
      'Administrator', 'ManageGuild', 'ManageRoles', 'ManageChannels',
      'ManageWebhooks', 'BanMembers', 'KickMembers',
    ]);
  });
  it('only selects unmanaged roles strictly below Hexguard', () => {
    const role = (id: string, managed = false) => ({ id, managed });
    const member = {
      guild: { members: { me: { roles: { highest: { comparePositionTo: (candidate: { id: string }) => candidate.id === 'lower' ? 1 : 0 } } } } },
      roles: { cache: { filter: (predicate: (role: { id: string; managed: boolean }) => boolean) => ({ toJSON: () => [role('lower'), role('higher'), role('managed', true)].filter(predicate) }) } },
    } as never;
    expect(getScreenableBotRoles(member).map((item) => item.id)).toEqual(['lower']);
  });
});
