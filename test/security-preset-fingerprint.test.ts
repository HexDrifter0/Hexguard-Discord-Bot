import { describe, expect, it } from 'vitest';
import { DEFAULT_ANTINUKE_SETTINGS } from '../src/antinuke.js';
import { DEFAULT_RAID_SETTINGS } from '../src/raid.js';
import type { SecurityPresetSnapshot } from '../src/security-presets.js';
import {
  securityFingerprint,
  securityPresetConflict,
  securityPresetChangedFields,
} from '../src/security-preset-fingerprint.js';

const snapshot: SecurityPresetSnapshot = {
  antiNuke: {
    ...DEFAULT_ANTINUKE_SETTINGS,
    enabled: true,
    logChannelId: 'channel-1',
    actionsEnabled: true,
    dryRun: false,
    responseAction: 'remove-roles',
    quarantineRoleId: null,
  },
  raid: {
    ...DEFAULT_RAID_SETTINGS,
    enabled: true,
    minAccountAgeDays: 7,
    newAccountAction: 'alert_only',
    autoLockdown: false,
    logChannelId: 'channel-1',
  },
};
const state = { activePreset: 'protect' as const };

describe('security preset preview/confirm fingerprint', () => {
  it('accepts preview then confirm when managed settings are unchanged', () => {
    const preview = structuredClone(snapshot);
    const confirm = structuredClone(snapshot);

    expect(securityFingerprint(preview, state)).toBe(securityFingerprint(confirm, state));
    expect(securityPresetConflict(preview, state, confirm, { ...state })).toBeNull();
  });

  it('ignores property insertion order and fields not managed by presets', () => {
    const reordered = {
      raid: {
        ...snapshot.raid,
        webhookSpamThreshold: 99,
        logChannelId: 'channel-1',
        autoLockdown: false,
        newAccountAction: 'alert_only' as const,
        minAccountAgeDays: 7,
        enabled: true,
      },
      antiNuke: {
        quarantineRoleId: null,
        responseAction: 'remove-roles' as const,
        dryRun: false,
        actionsEnabled: true,
        logChannelId: 'channel-1',
        enabled: true,
        ...DEFAULT_ANTINUKE_SETTINGS,
        enabled: true,
        logChannelId: 'channel-1',
        actionsEnabled: true,
        dryRun: false,
        responseAction: 'remove-roles' as const,
        quarantineRoleId: null,
      },
    } as SecurityPresetSnapshot;

    expect(securityFingerprint(snapshot, state)).toBe(
      securityFingerprint(reordered, state),
    );
    expect(securityPresetChangedFields(snapshot, state, reordered, state)).toEqual([]);
  });

  it('returns a 409 conflict with the exact changed managed field', () => {
    const changed = structuredClone(snapshot);
    changed.antiNuke.responseAction = 'kick';

    expect(securityPresetConflict(snapshot, state, changed, state)).toEqual({
      status: 409,
      changed: ['antiNuke.responseAction'],
    });
  });

  it('includes activePreset in the managed fingerprint', () => {
    expect(
      securityPresetConflict(snapshot, state, snapshot, { activePreset: 'watch' }),
    ).toEqual({ status: 409, changed: ['activePreset'] });
  });

  it('normalizes undefined and non-finite managed values consistently', () => {
    const malformed = structuredClone(snapshot) as unknown as {
      antiNuke: Record<string, unknown>;
      raid: Record<string, unknown>;
    };
    malformed.antiNuke.logChannelId = undefined;
    malformed.raid.minAccountAgeDays = Number.NaN;
    const normalized = structuredClone(snapshot) as unknown as {
      antiNuke: Record<string, unknown>;
      raid: Record<string, unknown>;
    };
    normalized.antiNuke.logChannelId = null;
    normalized.raid.minAccountAgeDays = null;

    expect(securityFingerprint(malformed as SecurityPresetSnapshot, state)).toBe(
      securityFingerprint(normalized as SecurityPresetSnapshot, state),
    );
  });
});
