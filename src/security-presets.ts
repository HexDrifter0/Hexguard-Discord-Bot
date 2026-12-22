import { ChannelType, PermissionFlagsBits, type Guild } from 'discord.js';
import type { AntiNukeSettings } from './antinuke.js';
import type { RaidSettings } from './raid.js';

export type SecurityPresetName = 'watch' | 'protect' | 'bunker';
export type SecurityPresetSnapshot = {
  antiNuke: AntiNukeSettings;
  raid: RaidSettings;
};
export type SecurityPresetChange = {
  setting: string;
  before: string;
  after: string;
};
export function buildSecurityPresetSnapshot(
  current: SecurityPresetSnapshot,
  preset: SecurityPresetName,
  options: { logChannelId: string; quarantineRoleId?: string | null },
): SecurityPresetSnapshot {
  const antiNuke = {
    ...current.antiNuke,
    enabled: true,
    logChannelId: options.logChannelId,
  };
  const raid = {
    ...current.raid,
    enabled: true,
    minAccountAgeDays: 7,
    newAccountAction: 'alert_only' as const,
    logChannelId: options.logChannelId,
  };
  if (preset === 'watch') {
    antiNuke.actionsEnabled = false;
    antiNuke.dryRun = true;
    antiNuke.responseAction = 'none';
    raid.autoLockdown = false;
  } else if (preset === 'protect') {
    antiNuke.actionsEnabled = true;
    antiNuke.dryRun = false;
    antiNuke.responseAction = 'remove-roles';
    raid.autoLockdown = false;
  } else {
    antiNuke.actionsEnabled = true;
    antiNuke.dryRun = false;
    antiNuke.responseAction = 'quarantine';
    antiNuke.quarantineRoleId = options.quarantineRoleId ?? null;
    raid.autoLockdown = true;
  }
  return { antiNuke, raid };
}
function actionLabel(settings: AntiNukeSettings) {
  if (!settings.actionsEnabled || settings.responseAction === 'none') return 'Alert only';
  return (settings.dryRun ? 'Dry-run · ' : '') + settings.responseAction;
}
const SPANISH_CHANGE_LABELS: Record<string, string> = {
  'Anti-nuke monitoring': 'Supervisión anti-nuke',
  'Anti-nuke response': 'Respuesta anti-nuke',
  'Anti-nuke dry-run': 'Modo de prueba anti-nuke',
  'Quarantine role': 'Rol de cuarentena',
  'Raid monitoring': 'Supervisión anti-raid',
  'Minimum account age': 'Antigüedad mínima de la cuenta',
  'New-account response': 'Respuesta para cuentas nuevas',
  'Automatic lockdown': 'Bloqueo automático',
  'Alert log channel': 'Canal de registro de alertas',
};
const SPANISH_REQUIREMENT_ERRORS: Record<string, string> = {
  'Hexguard must be present in the server before setup can continue.':
    'Hexguard debe estar en el servidor para continuar con la configuración.',
  'Missing server permission: View Audit Log.':
    'Falta el permiso del servidor: Ver registro de auditoría.',
  'Choose one shared text log channel for Anti-nuke and Raid Mode.':
    'Elige un canal de texto compartido para los registros de Anti-nuke y Raid Mode.',
  'Choose an existing text or announcement channel for security logs.':
    'Elige un canal de texto o anuncios existente para los registros de seguridad.',
  'The security log channel must be a text or announcement channel.':
    'El canal de registro de seguridad debe ser de texto o anuncios.',
  'Missing channel permission: View Channel.': 'Falta el permiso del canal: Ver canal.',
  'Missing channel permission: Send Messages.': 'Falta el permiso del canal: Enviar mensajes.',
  'Missing channel permission: Embed Links.': 'Falta el permiso del canal: Insertar enlaces.',
  'Missing server permission: Manage Roles.': 'Falta el permiso del servidor: Gestionar roles.',
  'Bunker requires an existing, unmanaged quarantine role.':
    'Búnker requiere un rol de cuarentena existente y no gestionado.',
  'The quarantine role must be below Hexguard in the role hierarchy.':
    'El rol de cuarentena debe estar por debajo de Hexguard en la jerarquía.',
  'Missing server permission: Manage Channels.':
    'Falta el permiso del servidor: Gestionar canales.',
  'Missing server permission: Manage Server.': 'Falta el permiso del servidor: Gestionar servidor.',
};

function localizeChangeValue(value: string, spanish: boolean): string {
  if (!spanish) return value;
  const values: Record<string, string> = {
    true: 'Activado',
    false: 'Desactivado',
    'Not set': 'Sin configurar',
    'Alert only': 'Solo alertas',
    alert_only: 'Solo alertas',
    timeout: 'Aislamiento temporal',
    quarantine: 'Cuarentena',
    'remove-roles': 'Retirar roles',
    kick: 'Expulsar',
    ban: 'Banear',
  };
  if (Object.hasOwn(values, value)) return values[value]!;
  if (value.startsWith('Dry-run · '))
    return 'Prueba en seco · ' + localizeChangeValue(value.slice('Dry-run · '.length), true);
  const days = value.match(/^(\d+) days$/);
  return days ? days[1] + ' días' : value;
}

export function describeSecurityPresetChanges(
  before: SecurityPresetSnapshot,
  after: SecurityPresetSnapshot,
  spanish = false,
): SecurityPresetChange[] {
  const values: Array<[string, string, string]> = [
    ['Anti-nuke monitoring', String(before.antiNuke.enabled), String(after.antiNuke.enabled)],
    ['Anti-nuke response', actionLabel(before.antiNuke), actionLabel(after.antiNuke)],
    ['Anti-nuke dry-run', String(before.antiNuke.dryRun), String(after.antiNuke.dryRun)],
    [
      'Quarantine role',
      before.antiNuke.quarantineRoleId ?? 'Not set',
      after.antiNuke.quarantineRoleId ?? 'Not set',
    ],
    ['Raid monitoring', String(before.raid.enabled), String(after.raid.enabled)],
    [
      'Minimum account age',
      before.raid.minAccountAgeDays + ' days',
      after.raid.minAccountAgeDays + ' days',
    ],
    ['New-account response', before.raid.newAccountAction, after.raid.newAccountAction],
    ['Automatic lockdown', String(before.raid.autoLockdown), String(after.raid.autoLockdown)],
    [
      'Alert log channel',
      before.antiNuke.logChannelId ?? 'Not set',
      after.antiNuke.logChannelId ?? 'Not set',
    ],
  ];
  return values
    .filter(([, previous, next]) => previous !== next)
    .map(([setting, previous, next]) => ({
      setting: spanish ? (SPANISH_CHANGE_LABELS[setting] ?? setting) : setting,
      before:
        spanish && setting === 'Alert log channel' && previous !== 'Not set'
          ? '<#' + previous + '>'
          : localizeChangeValue(previous, spanish),
      after:
        spanish && setting === 'Alert log channel' && next !== 'Not set'
          ? '<#' + next + '>'
          : localizeChangeValue(next, spanish),
    }));
}

export function localizeSecurityPresetRequirementError(error: string, spanish: boolean): string {
  return spanish && Object.hasOwn(SPANISH_REQUIREMENT_ERRORS, error)
    ? SPANISH_REQUIREMENT_ERRORS[error]!
    : error;
}

export function getSecurityPresetRequirementErrors(
  guild: Guild,
  target: SecurityPresetSnapshot,
): string[] {
  const missing: string[] = [];
  const bot = guild.members.me;
  if (!bot) return ['Hexguard must be present in the server before setup can continue.'];
  if (!bot.permissions.has(PermissionFlagsBits.ViewAuditLog)) {
    missing.push('Missing server permission: View Audit Log.');
  }
  const logChannelId = target.antiNuke.logChannelId;
  if (!logChannelId || target.raid.logChannelId !== logChannelId) {
    missing.push('Choose one shared text log channel for Anti-nuke and Raid Mode.');
  }
  const channel = logChannelId ? guild.channels.cache.get(logChannelId) : null;
  if (!channel) {
    missing.push('Choose an existing text or announcement channel for security logs.');
  } else if (
    channel.type !== ChannelType.GuildText &&
    channel.type !== ChannelType.GuildAnnouncement
  ) {
    missing.push('The security log channel must be a text or announcement channel.');
  } else {
    const permissions = channel.permissionsFor(bot);
    if (!permissions?.has(PermissionFlagsBits.ViewChannel)) {
      missing.push('Missing channel permission: View Channel.');
    }
    if (!permissions?.has(PermissionFlagsBits.SendMessages)) {
      missing.push('Missing channel permission: Send Messages.');
    }
    if (!permissions?.has(PermissionFlagsBits.EmbedLinks)) {
      missing.push('Missing channel permission: Embed Links.');
    }
  }
  if (target.antiNuke.actionsEnabled && !bot.permissions.has(PermissionFlagsBits.ManageRoles)) {
    missing.push('Missing server permission: Manage Roles.');
  }
  if (target.antiNuke.responseAction === 'quarantine') {
    const roleId = target.antiNuke.quarantineRoleId;
    const role = roleId ? guild.roles.cache.get(roleId) : null;
    if (!role || role.id === guild.id || role.managed) {
      missing.push('Bunker requires an existing, unmanaged quarantine role.');
    } else if (bot.roles.highest.comparePositionTo(role) <= 0) {
      missing.push('The quarantine role must be below Hexguard in the role hierarchy.');
    }
  }
  if (target.raid.autoLockdown) {
    if (!bot.permissions.has(PermissionFlagsBits.ManageChannels)) {
      missing.push('Missing server permission: Manage Channels.');
    }
    if (!bot.permissions.has(PermissionFlagsBits.ManageGuild)) {
      missing.push('Missing server permission: Manage Server.');
    }
  }
  return missing;
}
