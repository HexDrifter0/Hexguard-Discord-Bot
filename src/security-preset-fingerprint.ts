import type { SecurityPresetSnapshot } from './security-presets.js';

export type SecurityPresetFingerprintState = {
  activePreset: string | null;
};

type ManagedSecurityPresetValues = {
  antiNuke: {
    enabled: unknown;
    logChannelId: unknown;
    actionsEnabled: unknown;
    dryRun: unknown;
    responseAction: unknown;
    quarantineRoleId: unknown;
  };
  raid: {
    enabled: unknown;
    minAccountAgeDays: unknown;
    newAccountAction: unknown;
    autoLockdown: unknown;
    logChannelId: unknown;
  };
  activePreset: string | null;
};

const MANAGED_FIELDS = [
  'antiNuke.enabled',
  'antiNuke.logChannelId',
  'antiNuke.actionsEnabled',
  'antiNuke.dryRun',
  'antiNuke.responseAction',
  'antiNuke.quarantineRoleId',
  'raid.enabled',
  'raid.minAccountAgeDays',
  'raid.newAccountAction',
  'raid.autoLockdown',
  'raid.logChannelId',
  'activePreset',
] as const;

function normalizeValue(value: unknown): unknown {
  if (value === undefined || value === null) return null;
  if (typeof value === 'number' && !Number.isFinite(value)) return null;
  if (Array.isArray(value)) return value.map(normalizeValue);
  if (typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, entry]) => [key, normalizeValue(entry)]),
    );
  }
  return value;
}

function managedValues(
  snapshot: SecurityPresetSnapshot,
  state: SecurityPresetFingerprintState,
): ManagedSecurityPresetValues {
  return {
    antiNuke: {
      enabled: snapshot.antiNuke.enabled,
      logChannelId: snapshot.antiNuke.logChannelId,
      actionsEnabled: snapshot.antiNuke.actionsEnabled,
      dryRun: snapshot.antiNuke.dryRun,
      responseAction: snapshot.antiNuke.responseAction,
      quarantineRoleId: snapshot.antiNuke.quarantineRoleId,
    },
    raid: {
      enabled: snapshot.raid.enabled,
      minAccountAgeDays: snapshot.raid.minAccountAgeDays,
      newAccountAction: snapshot.raid.newAccountAction,
      autoLockdown: snapshot.raid.autoLockdown,
      logChannelId: snapshot.raid.logChannelId,
    },
    activePreset: state.activePreset,
  };
}

/** Stable fingerprint of only the settings a security preset owns. */
export function securityFingerprint(
  snapshot: SecurityPresetSnapshot,
  state: SecurityPresetFingerprintState,
): string {
  return JSON.stringify(normalizeValue(managedValues(snapshot, state)));
}

/** Paths of preset-managed values that differ between preview and confirmation. */
export function securityPresetChangedFields(
  before: SecurityPresetSnapshot,
  beforeState: SecurityPresetFingerprintState,
  latest: SecurityPresetSnapshot,
  latestState: SecurityPresetFingerprintState,
): string[] {
  const previous = managedValues(before, beforeState);
  const current = managedValues(latest, latestState);
  return MANAGED_FIELDS.filter((path) => {
    const [section, field] = path.split('.');
    const left =
      section === 'activePreset'
        ? previous.activePreset
        : (previous[section as 'antiNuke' | 'raid'][field as never] as unknown);
    const right =
      section === 'activePreset'
        ? current.activePreset
        : (current[section as 'antiNuke' | 'raid'][field as never] as unknown);
    return JSON.stringify(normalizeValue(left)) !== JSON.stringify(normalizeValue(right));
  });
}

/** Shared preview/confirm guard; null means the managed configuration is unchanged. */
export function securityPresetConflict(
  before: SecurityPresetSnapshot,
  beforeState: SecurityPresetFingerprintState,
  latest: SecurityPresetSnapshot,
  latestState: SecurityPresetFingerprintState,
): { status: 409; changed: string[] } | null {
  if (securityFingerprint(before, beforeState) === securityFingerprint(latest, latestState)) {
    return null;
  }
  return {
    status: 409,
    changed: securityPresetChangedFields(before, beforeState, latest, latestState),
  };
}
