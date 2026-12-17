import type { Finding, Rule } from '../types.js';

const STAFF_PERMISSIONS = [
  'Administrator',
  'ManageGuild',
  'ManageRoles',
  'ManageChannels',
  'BanMembers',
  'KickMembers',
] as const;

const bilingual = (spanish: string, english: string) => spanish + ' / ' + english;

export const toxicPermissionCombos: Rule = {
  id: 'toxic-permission-combos',
  name: bilingual(
    'Combinaciones de permisos peligrosas',
    'Dangerous permission combinations',
  ),
  run(g) {
    const findings: Finding[] = [];
    const everyone = g.roles.find((role) => role.id === g.id);

    if (everyone?.permissions.includes('ManageWebhooks')) {
      findings.push({
        rule: 'toxic-permission-combos',
        severity: 'info',
        weight: 0,
        category: 'roles',
        title: bilingual(
          'Manage Webhooks está habilitado para @everyone',
          '@everyone has Manage Webhooks',
        ),
        detail: bilingual(
          'Cualquier miembro puede gestionar webhooks con los permisos efectivos correspondientes.',
          'Any member may manage webhooks when the effective channel permissions allow it.',
        ),
        fixHint: bilingual(
          'Retira Manage Webhooks de @everyone y concédelo solo a roles de confianza.',
          'Remove Manage Webhooks from @everyone and grant it only to trusted roles.',
        ),
        roleId: everyone.id,
      });
    }

    const humanRoleIds = new Set(
      g.members.filter((member) => !member.bot).flatMap((member) => member.roleIds),
    );
    const highestHumanStaffPosition = Math.max(
      0,
      ...g.roles
        .filter(
          (role) =>
            humanRoleIds.has(role.id) &&
            STAFF_PERMISSIONS.some((permission) => role.permissions.includes(permission)),
        )
        .map((role) => role.position),
    );

    for (const role of g.roles) {
      if (
        role.id !== g.id &&
        !role.managed &&
        role.permissions.includes('ManageRoles') &&
        role.position >= highestHumanStaffPosition &&
        highestHumanStaffPosition > 0
      ) {
        findings.push({
          rule: 'toxic-permission-combos',
          severity: 'info',
          weight: 0,
          category: 'roles',
          title: bilingual(
            'Manage Roles en un rol de jerarquía alta',
            'Manage Roles on a high-ranking role',
          ),
          detail: bilingual(
            `El rol ${role.name} está en la parte superior de la jerarquía del equipo y puede gestionar roles inferiores.`,
            `Role ${role.name} sits at the top of the staff hierarchy and can manage lower roles.`,
          ),
          fixHint: bilingual(
            'Comprueba que sus miembros sean de confianza y que no pueda administrar roles sensibles innecesarios.',
            'Verify its members are trusted and that it cannot manage unnecessary sensitive roles.',
          ),
          roleId: role.id,
        });
      }
    }

    const managingBots = g.members.filter(
      (member) =>
        member.bot &&
        member.id !== g.auditBotId &&
        member.roleIds.some((roleId) => {
          const role = g.roles.find((candidate) => candidate.id === roleId);
          return (
            role?.permissions.includes('ManageRoles') ||
            role?.permissions.includes('Administrator')
          );
        }),
    );

    for (const bot of managingBots) {
      const highestBotPosition = Math.max(
        0,
        ...bot.roleIds.map((roleId) => g.roles.find((role) => role.id === roleId)?.position ?? 0),
      );
      const assignableAdminRoles = g.roles.filter(
        (role) =>
          role.id !== g.id &&
          !role.managed &&
          role.permissions.includes('Administrator') &&
          role.position < highestBotPosition,
      );

      for (const role of assignableAdminRoles) {
        findings.push({
          rule: 'toxic-permission-combos',
          severity: 'info',
          weight: 0,
          category: 'roles',
          title: bilingual(
            'Un bot puede asignar un rol con Administrator',
            'A bot can assign an Administrator role',
          ),
          detail: bilingual(
            `El bot ${bot.name} tiene Manage Roles o Administrator y su jerarquía está por encima del rol ${role.name}.`,
            `Bot ${bot.name} has Manage Roles or Administrator and its role hierarchy is above ${role.name}.`,
          ),
          fixHint: bilingual(
            'Baja el rol del bot por debajo de los roles administrativos o retira permisos de gestión que no necesite.',
            'Move the bot role below administrative roles or remove unnecessary role-management permissions.',
          ),
          roleId: role.id,
        });
      }
    }

    return findings;
  },
};
