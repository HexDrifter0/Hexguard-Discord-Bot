import type { Finding, Rule } from '../types.js';

const STAFF_PERMISSIONS = [
  'Administrator',
  'ManageGuild',
  'ManageRoles',
  'ManageChannels',
  'BanMembers',
  'KickMembers',
] as const;

const bilingual = (es: string, en: string) => es + ' / ' + en;

function makeFinding(
  titleEs: string,
  titleEn: string,
  detailEs: string,
  detailEn: string,
  fixEs: string,
  fixEn: string,
  roleId: string,
): Finding {
  return {
    rule: 'toxic-permission-combos',
    severity: 'info',
    weight: 0,
    category: 'roles',
    title: bilingual(titleEs, titleEn),
    detail: bilingual(detailEs, detailEn),
    fixHint: bilingual(fixEs, fixEn),
    roleId,
  };
}

export const toxicPermissionCombos: Rule = {
  id: 'toxic-permission-combos',
  name: bilingual('Combinaciones de permisos peligrosas', 'Dangerous permission combinations'),
  run(g) {
    const findings: Finding[] = [];
    const everyone = g.roles.find((role) => role.id === g.id);

    if (everyone?.permissions.includes('ManageWebhooks')) {
      findings.push(
        makeFinding(
          'Manage Webhooks está habilitado para @everyone',
          '@everyone has Manage Webhooks',
          'Cualquier miembro puede gestionar webhooks.',
          'Any member may manage webhooks.',
          'Retira Manage Webhooks de @everyone y concédelo solo a roles de confianza.',
          'Remove Manage Webhooks from @everyone and grant it only to trusted roles.',
          everyone.id,
        ),
      );
    }

    const humanRoleIds = new Set(
      g.members.filter((member) => !member.bot).flatMap((member) => member.roleIds),
    );
    const highestStaffPosition = Math.max(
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
        highestStaffPosition > 0 &&
        role.position >= highestStaffPosition
      ) {
        findings.push(
          makeFinding(
            'Manage Roles en un rol de jerarquía alta',
            'Manage Roles on a high-ranking role',
            `El rol ${role.name} está en la parte superior de la jerarquía y puede ` +
              'gestionar roles inferiores.',
            `Role ${role.name} is high in the hierarchy and can manage lower roles.`,
            'Comprueba que sus miembros sean de confianza y limita los roles que puede gestionar.',
            'Verify its members are trusted and limit which roles it can manage.',
            role.id,
          ),
        );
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
        findings.push(
          makeFinding(
            'Un bot puede asignar un rol con Administrator',
            'A bot can assign an Administrator role',
            `El bot ${bot.name} puede gestionar roles y está por encima de ${role.name}.`,
            `Bot ${bot.name} can manage roles and is ranked above ${role.name}.`,
            'Baja el rol del bot o retira permisos de gestión que no necesite.',
            'Move the bot role lower or remove unnecessary role-management permissions.',
            role.id,
          ),
        );
      }
    }

    return findings;
  },
};
