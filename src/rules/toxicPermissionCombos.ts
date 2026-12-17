import type { Finding, Rule } from '../types.js';

export const toxicPermissionCombos: Rule = {
  id: 'toxic-permission-combos',
  name: 'Permisos combinados peligrosos / Dangerous permission combinations',
  run(g) {
    const findings: Finding[] = [];
    const everyone = g.roles.find((role) => role.id === g.id);

    if (everyone?.permissions.includes('ManageWebhooks')) {
      findings.push({
        rule: this.id,
        severity: 'info',
        weight: 0,
        category: 'roles',
        title: '@everyone tiene Manage Webhooks / @everyone has Manage Webhooks',
        detail: 'Todos pueden gestionar webhooks. / Everyone can manage webhooks.',
        fixHint: 'Retira el permiso de @everyone. / Remove the permission from @everyone.',
        roleId: everyone.id,
      });
    }

    const humanRoleIds = new Set(
      g.members.filter((member) => !member.bot).flatMap((member) => member.roleIds),
    );
    const highestHumanRolePosition = Math.max(
      0,
      ...g.roles.filter((role) => humanRoleIds.has(role.id)).map((role) => role.position),
    );

    for (const role of g.roles) {
      if (
        role.id !== g.id &&
        !role.managed &&
        role.permissions.includes('ManageRoles') &&
        highestHumanRolePosition > 0 &&
        role.position >= highestHumanRolePosition
      ) {
        findings.push({
          rule: this.id,
          severity: 'info',
          weight: 0,
          category: 'roles',
          title: 'Manage Roles en rol alto / Manage Roles on a high role',
          detail:
            `Rol ${role.name}: gestiona roles inferiores. / ` +
            `Role ${role.name}: manages lower roles.`,
          fixHint: 'Limita su alcance y miembros. / Limit its scope and members.',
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
          rule: this.id,
          severity: 'info',
          weight: 0,
          category: 'roles',
          title: 'Bot puede asignar Administrator / Bot can assign Administrator',
          detail:
            `Bot ${bot.name} está sobre ${role.name}. / ` +
            `Bot ${bot.name} is above ${role.name}.`,
          fixHint: 'Baja el rol del bot. / Move the bot role lower.',
          roleId: role.id,
        });
      }
    }

    return findings;
  },
};
