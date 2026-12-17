import { describe, expect, it } from 'vitest';
import { isSocQueuePrincipalAllowed } from '../src/soc-queue.js';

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
