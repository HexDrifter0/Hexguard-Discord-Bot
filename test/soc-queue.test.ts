import { describe, expect, it } from 'vitest';
import { isUnconfiguredAdministratorRole, isSocQueueChannelAllowed, isSocQueuePrincipalAllowed } from '../src/soc-queue.js';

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
  expect(isUnconfiguredAdministratorRole('admin-role', true, ['staff-role'])).toBe(true);
  expect(isUnconfiguredAdministratorRole('admin-role', true, ['admin-role'])).toBe(false);
  expect(isUnconfiguredAdministratorRole('member-role', false, ['staff-role'])).toBe(false);
});
