import { describe, expect, it } from 'vitest';
import {
  configurationCoverage,
  isTrustedWebhook,
} from '../src/rules/configurationCoverage.js';
import { localizeAuditFindings } from '../src/audit-localization.js';
import { messyGuild } from './fixtures.js';

describe('webhook trust', () => {
  it('trusts owner-created webhooks in hidden and writable channels', () => {
    const guild = messyGuild();
    const hidden = {
      name: 'Hidden owner webhook',
      creatorId: guild.ownerId,
      creatorName: 'owner',
      everyoneCanSend: false,
    };
    const writable = {
      name: 'Public owner webhook',
      creatorId: guild.ownerId,
      creatorName: 'owner',
      everyoneCanSend: true,
    };

    expect(isTrustedWebhook(guild, hidden)).toBe(true);
    expect(isTrustedWebhook(guild, writable)).toBe(true);
  });

  it('does not trust a member-created webhook in a hidden channel', () => {
    const guild = messyGuild();
    expect(
      isTrustedWebhook(guild, {
        name: 'Member webhook',
        creatorId: '2',
        creatorName: 'member',
        creatorIsBot: false,
        everyoneCanSend: false,
      }),
    ).toBe(false);
  });

  it('labels unknown creators and channels where @everyone can post', () => {
    const guild = messyGuild();
    guild.webhookCount = 2;
    guild.webhooks = [
      { name: 'Unknown webhook', everyoneCanSend: false },
      {
        name: 'Public member webhook',
        creatorId: '2',
        creatorName: 'member',
        creatorIsBot: false,
        everyoneCanSend: true,
      },
    ];

    const finding = configurationCoverage.run(guild).find((item) => item.rule === 'webhooks');
    const items = localizeAuditFindings(finding ? [finding] : [], 'en')[0]?.items ?? [];
    expect(items[0]).toContain('(unknown creator)');
    expect(items[1]).toContain('(member-made; @everyone can post here)');
  });

  it('does not count owner-created webhooks toward the untrusted critical threshold', () => {
    const guild = messyGuild();
    guild.webhookCount = 10;
    guild.webhooks = Array.from({ length: 10 }, (_, index) => ({
      name: 'Owner webhook ' + index,
      creatorId: guild.ownerId,
      creatorName: 'owner',
      everyoneCanSend: true,
    }));

    const finding = configurationCoverage.run(guild).find((item) => item.rule === 'webhooks');
    expect(finding?.severity).toBe('info');
    expect(localizeAuditFindings(finding ? [finding] : [], 'en')[0]?.items?.[0]).toContain(
      '(created by owner)',
    );
  });
});
