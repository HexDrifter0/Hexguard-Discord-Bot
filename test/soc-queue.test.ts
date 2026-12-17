import { describe, expect, it } from 'vitest';
import { hasUnconfiguredAdministratorRole, isSocQueueChannelAllowed, isSocQueuePrincipalAllowed } from '../src/soc-queue-policy.js';

describe('private SOC queue access policy', () => {
  it('allows only Hexguard and configured staff roles, never @everyone or ordinary members', () => {
    const guildId = 'guild-everyone';
    const botId = 'hexguard-bot';
    const staffRoles = ['moderator-role', 'security-role'];

    expect(isSocQueuePrincipalAllowed(botId, guildId, botId, staffRoles)).toBe(true);
    expect(isSocQueuePrincipalAllowed('moderator-role', guildId, botId, staffRoles)).toBe(true);
    expect(isSocQueuePrincipalAllowed('security-role', guildId, botId, staffRoles)).toBe(true);
    expect(isSocQueuePrincipalAllowed(guildId, guildId, botId, staffRoles)).toBe(false);
    expect(isSocQueuePrincipalAllowed('ordinary-member', guildId, botId, staffRoles)).toBe(false);
  });
});

it('rejects public ticket-intake channels as SOC queue destinations', () => {
  expect(isSocQueueChannelAllowed('public-intake', ['public-intake'])).toBe(false);
  expect(isSocQueueChannelAllowed('private-soc', ['public-intake'])).toBe(true);
});

it('requires Administrator roles to be explicitly included in staff access', () => {
  const administrator = {
    id: 'admin-role',
    permissions: { has: () => true },
  } as unknown as import('discord.js').Role;
  const ordinary = {
    id: 'member-role',
    permissions: { has: () => false },
  } as unknown as import('discord.js').Role;

  expect(hasUnconfiguredAdministratorRole([administrator, ordinary], ['staff-role'])).toBe(true);
  expect(hasUnconfiguredAdministratorRole([administrator], ['admin-role'])).toBe(false);
});
