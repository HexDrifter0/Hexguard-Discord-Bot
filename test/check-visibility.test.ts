import { describe, expect, it } from 'vitest';
import { channelVisibilityNotice, humanizePermissionName } from '../src/check-visibility.js';

describe('/check permission readability and channel visibility', () => {
  it('humanizes unknown permission identifiers in English and Spanish', () => {
    expect(humanizePermissionName('UseEmbeddedActivities', false)).toBe('Use Embedded Activities');
    expect(humanizePermissionName('UseEmbeddedActivities', true)).toBe('Usar actividades integradas');
    expect(humanizePermissionName('ViewGuildInsights', false)).toBe('View Guild Insights');
  });

  it('explains private-channel visibility in both locales when @everyone is denied', () => {
    const overwrites = [{ targetId: 'guild-1', type: 'role', deny: ['ViewChannel'] }];
    expect(channelVisibilityNotice(overwrites, 'guild-1', false)).toContain(
      '@everyone cannot view it',
    );
    expect(channelVisibilityNotice(overwrites, 'guild-1', true)).toContain(
      '@everyone no puede verlo',
    );
  });

  it('does not label a channel private when @everyone can view it', () => {
    expect(
      channelVisibilityNotice(
        [{ targetId: 'guild-1', type: 'role', deny: [] }],
        'guild-1',
        false,
      ),
    ).toBeNull();
  });
});
