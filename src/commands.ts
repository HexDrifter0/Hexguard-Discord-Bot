import {
  ChannelType,
  InteractionContextType,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from 'discord.js';
const manage = PermissionFlagsBits.ManageGuild;
const names = (es: string) => ({ 'es-ES': es });
const descriptions = (en: string, es: string) => ({ 'en-US': en, 'es-ES': es });
export const auditCommand = new SlashCommandBuilder()
  .setName('audit')
  .setNameLocalizations(names('auditoria'))
  .setDescription('Audit server security configuration')
  .setDescriptionLocalizations(
    descriptions(
      'Audit server security configuration',
      'Audita la configuración de seguridad del servidor',
    ),
  )
  .setDefaultMemberPermissions(manage)
  .setContexts(InteractionContextType.Guild)
  .addSubcommand((s) =>
    s
      .setName('full')
      .setNameLocalizations(names('completa'))
      .setDescription('Run the full server audit')
      .setDescriptionLocalizations(
        descriptions('Run the full server audit', 'Ejecuta la auditoría completa del servidor'),
      ),
  )
  .addSubcommand((s) =>
    s
      .setName('roles')
      .setNameLocalizations(names('roles'))
      .setDescription('Audit roles and permissions')
      .setDescriptionLocalizations(
        descriptions('Audit roles and permissions', 'Audita roles y permisos'),
      ),
  )
  .addSubcommand((s) =>
    s
      .setName('channels')
      .setNameLocalizations(names('canales'))
      .setDescription('Audit channels and permission overwrites')
      .setDescriptionLocalizations(
        descriptions(
          'Audit channels and permission overwrites',
          'Audita canales y sobrescrituras de permisos',
        ),
      ),
  )
  .addSubcommand((s) =>
    s
      .setName('bots')
      .setNameLocalizations(names('bots'))
      .setDescription('List bots, integrations and permissions')
      .setDescriptionLocalizations(
        descriptions(
          'List bots, integrations and permissions',
          'Lista bots, integraciones y permisos',
        ),
      ),
  )
  .addSubcommand((s) =>
    s
      .setName('webhooks')
      .setNameLocalizations(names('webhooks'))
      .setDescription('Audit server webhooks')
      .setDescriptionLocalizations(
        descriptions('Audit server webhooks', 'Audita los webhooks del servidor'),
      ),
  )
  .addSubcommand((s) =>
    s
      .setName('settings')
      .setNameLocalizations(names('ajustes'))
      .setDescription('Audit server security settings')
      .setDescriptionLocalizations(
        descriptions(
          'Audit server security settings',
          'Audita los ajustes de seguridad del servidor',
        ),
      ),
  );
export const checkCommand = new SlashCommandBuilder()
  .setName('check')
  .setNameLocalizations(names('comprobar'))
  .setDescription('Inspect one specific role or channel')
  .setDescriptionLocalizations(
    descriptions('Inspect one specific role or channel', 'Inspecciona un rol o canal concreto'),
  )
  .setDefaultMemberPermissions(manage)
  .setContexts(InteractionContextType.Guild)
  .addSubcommand((s) =>
    s
      .setName('role')
      .setNameLocalizations(names('rol'))
      .setDescription("Review a role's permissions")
      .setDescriptionLocalizations(
        descriptions("Review a role's permissions", 'Revisa los permisos de un rol'),
      )
      .addRoleOption((o) =>
        o
          .setName('role')
          .setNameLocalizations(names('rol'))
          .setDescription('Role to inspect')
          .setDescriptionLocalizations(descriptions('Role to inspect', 'Rol que quieres revisar'))
          .setRequired(true),
      ),
  )
  .addSubcommand((s) =>
    s
      .setName('channel')
      .setNameLocalizations(names('canal'))
      .setDescription("Review a channel's visibility and overwrites")
      .setDescriptionLocalizations(
        descriptions(
          "Review a channel's visibility and overwrites",
          'Revisa la visibilidad y los permisos de un canal',
        ),
      )
      .addChannelOption((o) =>
        o
          .setName('channel')
          .setNameLocalizations(names('canal'))
          .setDescription('Channel to inspect')
          .setDescriptionLocalizations(
            descriptions('Channel to inspect', 'Canal que quieres revisar'),
          )
          .addChannelTypes(
            ChannelType.GuildText,
            ChannelType.GuildAnnouncement,
            ChannelType.GuildForum,
            ChannelType.GuildVoice,
          )
          .setRequired(true),
      ),
  );
export const scoreCommand = new SlashCommandBuilder()
  .setName('score')
  .setNameLocalizations(names('puntuacion'))
  .setDescription('Show the server security configuration score')
  .setDescriptionLocalizations(
    descriptions(
      'Show the server security configuration score',
      'Muestra la puntuación de seguridad del servidor',
    ),
  )
  .setDefaultMemberPermissions(manage)
  .setContexts(InteractionContextType.Guild);
export const reportCommand = new SlashCommandBuilder()
  .setName('report')
  .setNameLocalizations(names('informe'))
  .setDescription('Export the server audit report')
  .setDescriptionLocalizations(
    descriptions('Export the server audit report', 'Exporta el informe de auditoría del servidor'),
  )
  .setDefaultMemberPermissions(manage)
  .setContexts(InteractionContextType.Guild)
  .addSubcommand((s) =>
    s
      .setName('export')
      .setNameLocalizations(names('exportar'))
      .setDescription('Export the complete report as JSON')
      .setDescriptionLocalizations(
        descriptions('Export the complete report as JSON', 'Exporta el informe completo en JSON'),
      ),
  );
export const fixCommand = new SlashCommandBuilder()
  .setName('fix')
  .setNameLocalizations(names('arreglar'))
  .setDescription('Preview and confirm reversible security fixes')
  .setDescriptionLocalizations(
    descriptions(
      'Preview and confirm reversible security fixes',
      'Previsualiza y confirma arreglos de seguridad reversibles',
    ),
  )
  .setDefaultMemberPermissions(manage)
  .setContexts(InteractionContextType.Guild)
  .addChannelOption((o) =>
    o
      .setName('log_channel')
      .setNameLocalizations(names('canal_registro'))
      .setDescription('Channel for logging confirmed changes')
      .setDescriptionLocalizations(
        descriptions(
          'Channel for logging confirmed changes',
          'Canal donde registrar los cambios confirmados',
        ),
      )
      .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
      .setRequired(true),
  );
export const settingsCommand = new SlashCommandBuilder()
  .setName('settings')
  .setNameLocalizations(names('ajustes'))
  .setDescription('Show relevant server configuration settings')
  .setDescriptionLocalizations(
    descriptions(
      'Show relevant server configuration settings',
      'Muestra los ajustes relevantes del servidor',
    ),
  )
  .setDefaultMemberPermissions(manage)
  .setContexts(InteractionContextType.Guild);
export const helpCommand = new SlashCommandBuilder()
  .setName('help')
  .setNameLocalizations(names('ayuda'))
  .setDescription('Show the Hexguard command overview')
  .setDescriptionLocalizations(
    descriptions('Show the Hexguard command overview', 'Muestra los comandos de Hexguard'),
  )
  .setDefaultMemberPermissions(manage)
  .setContexts(InteractionContextType.Guild);

export const ticketsCommand = new SlashCommandBuilder()
  .setName('tickets')
  .setNameLocalizations(names('tickets'))
  .setDescription('Set up private security support tickets')
  .setDescriptionLocalizations(
    descriptions(
      'Set up private security support tickets',
      'Configura los tickets privados de seguridad',
    ),
  )
  .setDefaultMemberPermissions(manage)
  .setContexts(InteractionContextType.Guild)
  .addSubcommand((s) =>
    s
      .setName('setup')
      .setNameLocalizations(names('configurar'))
      .setDescription('Create the department panels')
      .setDescriptionLocalizations(
        descriptions('Create the department panels', 'Crea los paneles por departamento'),
      )
      .addChannelOption((o) =>
        o
          .setName('appeals')
          .setNameLocalizations(names('apelaciones'))
          .setDescription('Read-only channel for ban appeals')
          .setDescriptionLocalizations(
            descriptions(
              'Read-only channel for ban appeals',
              'Canal de solo lectura para apelaciones',
            ),
          )
          .addChannelTypes(ChannelType.GuildText)
          .setRequired(true),
      )
      .addChannelOption((o) =>
        o
          .setName('reports')
          .setNameLocalizations(names('informes'))
          .setDescription('Read-only channel for security reports')
          .setDescriptionLocalizations(
            descriptions(
              'Read-only channel for security reports',
              'Canal de solo lectura para informes',
            ),
          )
          .addChannelTypes(ChannelType.GuildText)
          .setRequired(true),
      )
      .addChannelOption((o) =>
        o
          .setName('support')
          .setNameLocalizations(names('soporte'))
          .setDescription('Read-only channel for support')
          .setDescriptionLocalizations(
            descriptions('Read-only channel for support', 'Canal de solo lectura para soporte'),
          )
          .addChannelTypes(ChannelType.GuildText)
          .setRequired(true),
      )
      .addChannelOption((o) =>
        o
          .setName('decisions_channel')
          .setNameLocalizations(names('canal_decisiones'))
          .setDescription('Optional public channel for ticket decisions')
          .setDescriptionLocalizations(
            descriptions(
              'Optional public channel for ticket decisions',
              'Canal público opcional para decisiones',
            ),
          )
          .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
          .setRequired(false),
      )
      .addRoleOption((o) =>
        o
          .setName('staff_role_1')
          .setNameLocalizations(names('rol_staff_1'))
          .setDescription('Ticket staff role')
          .setDescriptionLocalizations(
            descriptions('Ticket staff role', 'Rol del equipo de soporte'),
          )
          .setRequired(false),
      )
      .addRoleOption((o) =>
        o
          .setName('staff_role_2')
          .setNameLocalizations(names('rol_staff_2'))
          .setDescription('Additional staff role')
          .setDescriptionLocalizations(
            descriptions('Additional staff role', 'Rol adicional del equipo'),
          )
          .setRequired(false),
      )
      .addRoleOption((o) =>
        o
          .setName('staff_role_3')
          .setNameLocalizations(names('rol_staff_3'))
          .setDescription('Additional staff role')
          .setDescriptionLocalizations(
            descriptions('Additional staff role', 'Rol adicional del equipo'),
          )
          .setRequired(false),
      )
      .addRoleOption((o) =>
        o
          .setName('staff_role_4')
          .setNameLocalizations(names('rol_staff_4'))
          .setDescription('Additional staff role')
          .setDescriptionLocalizations(
            descriptions('Additional staff role', 'Rol adicional del equipo'),
          )
          .setRequired(false),
      )
      .addRoleOption((o) =>
        o
          .setName('staff_role_5')
          .setNameLocalizations(names('rol_staff_5'))
          .setDescription('Additional staff role')
          .setDescriptionLocalizations(
            descriptions('Additional staff role', 'Rol adicional del equipo'),
          )
          .setRequired(false),
      ),
  )
  .addSubcommand((s) =>
    s
      .setName('status')
      .setNameLocalizations(names('estado'))
      .setDescription('Set a department status and update its status embed')
      .setDescriptionLocalizations(
        descriptions(
          'Set a department status and update its status embed',
          'Cambia el estado de un departamento y actualiza su embed',
        ),
      )
      .addStringOption((o) =>
        o
          .setName('department')
          .setNameLocalizations(names('departamento'))
          .setDescription('Ticket department')
          .setDescriptionLocalizations(descriptions('Ticket department', 'Departamento de tickets'))
          .setRequired(true)
          .addChoices(
            { name: 'Ban appeal', value: 'appeal' },
            { name: 'Security report', value: 'report' },
            { name: 'Support', value: 'support' },
          ),
      )
      .addStringOption((o) =>
        o
          .setName('status')
          .setNameLocalizations(names('estado'))
          .setDescription('Department availability')
          .setDescriptionLocalizations(
            descriptions('Department availability', 'Disponibilidad del departamento'),
          )
          .setRequired(true)
          .addChoices({ name: 'Open', value: 'open' }, { name: 'Paused', value: 'paused' }),
      ),
  );

export const raidCommand = new SlashCommandBuilder()
  .setName('raid')
  .setNameLocalizations(names('raid'))
  .setDescription('Configure Raid Mode monitoring')
  .setDescriptionLocalizations(
    descriptions('Configure Raid Mode monitoring', 'Configura la vigilancia anti-raid'),
  )
  .setDefaultMemberPermissions(manage)
  .setContexts(InteractionContextType.Guild)
  .addSubcommand((s) =>
    s
      .setName('on')
      .setNameLocalizations(names('activar'))
      .setDescription('Enable Raid Mode')
      .setDescriptionLocalizations(descriptions('Enable Raid Mode', 'Activa Raid Mode'))
      .addIntegerOption((o) =>
        o
          .setName('join_threshold')
          .setDescription('Joins needed to detect a burst (default 8)')
          .setMinValue(2)
          .setMaxValue(50),
      )
      .addIntegerOption((o) =>
        o
          .setName('window_seconds')
          .setDescription('Join window in seconds (default 10)')
          .setMinValue(5)
          .setMaxValue(60),
      )
      .addIntegerOption((o) =>
        o
          .setName('min_account_age_days')
          .setDescription('Minimum account age in days (default 7)')
          .setMinValue(0)
          .setMaxValue(365),
      )
      .addChannelOption((o) =>
        o
          .setName('log_channel')
          .setDescription('Channel for Raid Mode alerts')
          .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement),
      )
      .addBooleanOption((o) =>
        o
          .setName('auto_lockdown')
          .setDescription('Automatically lock on a detected join burst (default off)'),
      )
      .addStringOption((o) =>
        o
          .setName('new_account_action')
          .setDescription('Response to accounts below the age limit')
          .addChoices(
            { name: 'Alerts only', value: 'alert_only' },
            { name: '10-minute timeout', value: 'timeout' },
          ),
      ),
  )
  .addSubcommand((s) =>
    s
      .setName('off')
      .setNameLocalizations(names('desactivar'))
      .setDescription('Disable Raid Mode')
      .setDescriptionLocalizations(descriptions('Disable Raid Mode', 'Desactiva Raid Mode')),
  )
  .addSubcommand((s) =>
    s
      .setName('status')
      .setNameLocalizations(names('estado'))
      .setDescription('Show Raid Mode status')
      .setDescriptionLocalizations(
        descriptions('Show Raid Mode status', 'Muestra el estado de Raid Mode'),
      ),
  );
export const lockdownCommand = new SlashCommandBuilder()
  .setName('lockdown')
  .setNameLocalizations(names('bloqueo'))
  .setDescription('Apply or undo a temporary server lockdown')
  .setDescriptionLocalizations(
    descriptions(
      'Apply or undo a temporary server lockdown',
      'Activa o deshace un bloqueo temporal',
    ),
  )
  .setDefaultMemberPermissions(manage)
  .setContexts(InteractionContextType.Guild)
  .addSubcommand((s) =>
    s
      .setName('on')
      .setNameLocalizations(names('activar'))
      .setDescription('Block writing and pause invites for 30 minutes')
      .setDescriptionLocalizations(
        descriptions(
          'Block writing and pause invites for 30 minutes',
          'Bloquea escritura y pausa invitaciones durante 30 minutos',
        ),
      ),
  )
  .addSubcommand((s) =>
    s
      .setName('off')
      .setNameLocalizations(names('desactivar'))
      .setDescription('Undo the active lockdown and restore previous settings')
      .setDescriptionLocalizations(
        descriptions(
          'Undo the active lockdown and restore previous settings',
          'Deshace el bloqueo y restaura los ajustes anteriores',
        ),
      ),
  );

export const botScreeningCommand = new SlashCommandBuilder()
  .setName('botscreening')
  .setNameLocalizations(names('revisionbots'))
  .setDescription('Configure screening for newly added bots')
  .setDescriptionLocalizations(
    descriptions(
      'Configure screening for newly added bots',
      'Configura la vigilancia de nuevos bots',
    ),
  )
  .setDefaultMemberPermissions(manage)
  .setContexts(InteractionContextType.Guild)
  .addSubcommand((s) =>
    s
      .setName('on')
      .setNameLocalizations(names('activar'))
      .setDescription('Enable Bot Screening (alerts only by default)')
      .setDescriptionLocalizations(
        descriptions(
          'Enable Bot Screening (alerts only by default)',
          'Activa Bot Screening (solo alertas por defecto)',
        ),
      )
      .addBooleanOption((o) =>
        o
          .setName('auto_quarantine')
          .setDescription(
            'Remove manageable roles when dangerous permissions are detected (opt-in)',
          )
          .setDescriptionLocalizations(
            descriptions(
              'Remove manageable roles when dangerous permissions are detected (opt-in)',
              'Retira los roles gestionables si se detectan permisos peligrosos (opcional)',
            ),
          ),
      )
      .addBooleanOption((o) =>
        o
          .setName('ignore_owner_added')
          .setDescription(
            'Never automatically act on bots added by the server owner (default true)',
          )
          .setDescriptionLocalizations(
            descriptions(
              'Never automatically act on bots added by the server owner (default true)',
              'No actuar automáticamente sobre bots añadidos por el propietario (activado por defecto)',
            ),
          ),
      )
      .addChannelOption((o) =>
        o
          .setName('log_channel')
          .setDescription('Optional channel for screening alerts')
          .setDescriptionLocalizations(
            descriptions(
              'Optional channel for screening alerts',
              'Canal opcional para alertas de vigilancia',
            ),
          )
          .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement),
      ),
  )
  .addSubcommand((s) =>
    s
      .setName('off')
      .setNameLocalizations(names('desactivar'))
      .setDescription('Disable Bot Screening and automatic quarantine')
      .setDescriptionLocalizations(
        descriptions(
          'Disable Bot Screening and automatic quarantine',
          'Desactiva Bot Screening y la cuarentena automática',
        ),
      ),
  )
  .addSubcommand((s) =>
    s
      .setName('status')
      .setNameLocalizations(names('estado'))
      .setDescription('Show Bot Screening configuration')
      .setDescriptionLocalizations(
        descriptions(
          'Show Bot Screening configuration',
          'Muestra la configuración de Bot Screening',
        ),
      ),
  );

export const setupCommand = new SlashCommandBuilder()
  .setName('setup')
  .setNameLocalizations(names('configurar'))
  .setDescription('Start the guided server security setup')
  .setDescriptionLocalizations(
    descriptions(
      'Start the guided server security setup',
      'Inicia el asistente guiado de configuración de seguridad',
    ),
  )
  .setDefaultMemberPermissions(manage)
  .setContexts(InteractionContextType.Guild);

export const ghostPingsCommand = new SlashCommandBuilder()
  .setName('ghost-pings')
  .setNameLocalizations(names('ghost-pings'))
  .setDescription('Opt in to short-lived Ghost Ping detection')
  .setDescriptionLocalizations(
    descriptions(
      'Opt in to short-lived Ghost Ping detection',
      'Activa la detección temporal de ghost pings',
    ),
  )
  .setDefaultMemberPermissions(manage)
  .setContexts(InteractionContextType.Guild)
  .addSubcommand((s) =>
    s
      .setName('on')
      .setNameLocalizations(names('activar'))
      .setDescription('Enable detection and choose its alert channel')
      .setDescriptionLocalizations(
        descriptions(
          'Enable detection and choose its alert channel',
          'Activa la detección y elige el canal de alertas',
        ),
      )
      .addChannelOption((o) =>
        o
          .setName('log_channel')
          .setNameLocalizations(names('canal_registro'))
          .setDescription('Channel for Ghost Ping alerts')
          .setDescriptionLocalizations(
            descriptions('Channel for Ghost Ping alerts', 'Canal para alertas de ghost pings'),
          )
          .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
          .setRequired(true),
      ),
  )
  .addSubcommand((s) =>
    s
      .setName('off')
      .setNameLocalizations(names('desactivar'))
      .setDescription('Disable Ghost Ping detection')
      .setDescriptionLocalizations(
        descriptions('Disable Ghost Ping detection', 'Desactiva la detección de ghost pings'),
      ),
  )
  .addSubcommand((s) =>
    s
      .setName('status')
      .setNameLocalizations(names('estado'))
      .setDescription('Show Ghost Ping detection status')
      .setDescriptionLocalizations(
        descriptions(
          'Show Ghost Ping detection status',
          'Muestra el estado de la detección de ghost pings',
        ),
      ),
  );

export const playbookCommand = new SlashCommandBuilder()
  .setName('playbook')
  .setNameLocalizations(names('playbook'))
  .setDescription('Preview and confirm a reversible security playbook')
  .setDescriptionLocalizations(
    descriptions(
      'Preview and confirm a reversible security playbook',
      'Previsualiza y confirma un playbook de seguridad reversible',
    ),
  )
  .setDefaultMemberPermissions(manage)
  .setContexts(InteractionContextType.Guild)
  .addSubcommand((s) =>
    s
      .setName('preview')
      .setNameLocalizations(names('previsualizar'))
      .setDescription('Preview a named playbook')
      .setDescriptionLocalizations(
        descriptions('Preview a named playbook', 'Previsualiza un playbook'),
      )
      .addStringOption((o) =>
        o
          .setName('name')
          .setNameLocalizations(names('nombre'))
          .setDescription('Playbook to preview')
          .setDescriptionLocalizations(
            descriptions('Playbook to preview', 'Playbook que quieres previsualizar'),
          )
          .addChoices(
            { name: 'Contener nuke', value: 'contain-nuke' },
            { name: 'Contener raid', value: 'contain-raid' },
            { name: 'Bot sospechoso', value: 'suspicious-bot' },
          )
          .setRequired(true),
      )
      .addUserOption((o) =>
        o
          .setName('target')
          .setNameLocalizations(names('objetivo'))
          .setDescription('Human target for nuke containment or bot target for screening')
          .setDescriptionLocalizations(
            descriptions(
              'Human target for nuke containment or bot target for screening',
              'Objetivo humano para nuke o bot para vigilancia',
            ),
          ),
      ),
  );

export const autoModPhishingCommand = new SlashCommandBuilder()
  .setName('automod-phishing')
  .setNameLocalizations(names('automodphishing'))
  .setDescription('Preview and manage native Discord phishing/scam AutoMod rules')
  .setDescriptionLocalizations(
    descriptions(
      'Preview and manage native Discord phishing/scam AutoMod rules',
      'Previsualiza y gestiona reglas nativas de AutoMod contra phishing y estafas',
    ),
  )
  .setDefaultMemberPermissions(manage)
  .setContexts(InteractionContextType.Guild)
  .addSubcommand((s) =>
    s
      .setName('preview')
      .setNameLocalizations(names('previsualizar'))
      .setDescription('Preview curated phishing/scam rules before applying')
      .setDescriptionLocalizations(
        descriptions(
          'Preview curated phishing/scam rules before applying',
          'Previsualiza reglas seleccionadas contra phishing y estafas',
        ),
      )
      .addStringOption((o) =>
        o
          .setName('action')
          .setNameLocalizations(names('accion'))
          .setDescription('Native AutoMod response')
          .setDescriptionLocalizations(
            descriptions('Native AutoMod response', 'Respuesta nativa de AutoMod'),
          )
          .setRequired(true)
          .addChoices(
            { name: 'Block matching messages', value: 'block' },
            { name: 'Alert moderators only', value: 'alert' },
            { name: 'Block and alert', value: 'block_and_alert' },
          ),
      )
      .addChannelOption((o) =>
        o
          .setName('alert_channel')
          .setNameLocalizations(names('canal_alertas'))
          .setDescription('Required for alert actions')
          .setDescriptionLocalizations(
            descriptions('Required for alert actions', 'Obligatorio para acciones de alerta'),
          )
          .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement),
      ),
  )
  .addSubcommand((s) =>
    s
      .setName('remove')
      .setNameLocalizations(names('eliminar'))
      .setDescription('Remove only AutoMod rules created by Hexguard')
      .setDescriptionLocalizations(
        descriptions(
          'Remove only AutoMod rules created by Hexguard',
          'Elimina únicamente las reglas de AutoMod creadas por Hexguard',
        ),
      ),
  )
  .addSubcommand((s) =>
    s
      .setName('status')
      .setNameLocalizations(names('estado'))
      .setDescription('Show Hexguard phishing AutoMod status')
      .setDescriptionLocalizations(
        descriptions(
          'Show Hexguard phishing AutoMod status',
          'Muestra el estado de AutoMod contra phishing de Hexguard',
        ),
      ),
  );

##[group]Run npm test
[36;1mnpm test[0m
shell: /usr/bin/bash -e {0}
##[endgroup]

> hexguard-discord-bot@0.6.0 test
> vitest run


[1m[7m[36m RUN [39m[27m[22m [36mv2.1.9 [39m[90m/home/runner/work/Hexguard-Discord-Bot/Hexguard-Discord-Bot[39m

 [32m✓[39m test/tickets.test.ts [2m([22m[2m36 tests[22m[2m)[22m[90m 61[2mms[22m[39m
[90mstdout[2m | test/dashboard-api.test.ts[2m > [22m[2mdashboard API error responses[2m > [22m[2mreturns a generic 500 when Supabase fails and keeps its response detail out of the client response
[22m[39mDashboard API escuchando en el puerto 0

[90mstdout[2m | test/dashboard-api.test.ts[2m > [22m[2mdashboard ticket management[2m > [22m[2menforces server permission and CSRF, validates roles/channels/cooldowns, and persists existing ticket tables
[22m[39mDashboard API escuchando en el puerto 0

[90mstdout[2m | test/dashboard-api.test.ts[2m > [22m[2mserver data deletion[2m > [22m[2mrequires Manage Server, a same-origin request, CSRF and the exact server name; deletes only guild-scoped tables and tolerates missing tables
[22m[39mDashboard API escuchando en el puerto 0

 [32m✓[39m test/dashboard-api.test.ts [2m([22m[2m15 tests[22m[2m)[22m[90m 272[2mms[22m[39m
 [32m✓[39m test/rules.test.ts [2m([22m[2m31 tests[22m[2m)[22m[90m 26[2mms[22m[39m
 [32m✓[39m test/antinuke.test.ts [2m([22m[2m16 tests[22m[2m)[22m[90m 23[2mms[22m[39m
[90mstdout[2m | test/dashboard-fix-modules.test.ts[2m > [22m[2mdashboard fix module enforcement[2m > [22m[2mfilters POST fix/actions by the enabled module
[22m[39mDashboard API escuchando en el puerto 0

[90mstderr[2m | test/dashboard-ui.test.mjs[2m > [22m[2mpersonal data controls[2m > [22m[2mrequires the exact DELETE MY DATA phrase and calls the authenticated deletion endpoint
 [32m✓[39m test/dashboard-ui.test.mjs [2m([22m[2m15 tests[22m[2m)[22m[33m 1554[2mms[22m[39m
[22m[39mError: Not implemented: navigation (except hash changes)
    at module.exports (/home/runner/work/Hexguard-Discord-Bot/Hexguard-Discord-Bot/node_modules/jsdom/lib/jsdom/browser/not-implemented.js:9:17)
    at navigateFetch (/home/runner/work/Hexguard-Discord-Bot/Hexguard-Discord-Bot/node_modules/jsdom/lib/jsdom/living/window/navigation.js:77:3)
    at exports.navigate (/home/runner/work/Hexguard-Discord-Bot/Hexguard-Discord-Bot/node_modules/jsdom/lib/jsdom/living/window/navigation.js:55:3)
    at LocationImpl.reload (/home/runner/work/Hexguard-Discord-Bot/Hexguard-Discord-Bot/node_modules/jsdom/lib/jsdom/living/window/Location-impl.js:225:5)
    at Location.reload (/home/runner/work/Hexguard-Discord-Bot/Hexguard-Discord-Bot/node_modules/jsdom/lib/jsdom/living/generated/Location.js:102:36)
    at HTMLButtonElement.eval (eval at <anonymous> (/home/runner/work/Hexguard-Discord-Bot/Hexguard-Discord-Bot/test/dashboard-ui.test.mjs:300:16), <anonymous>:366:1028)
    at runNextTicks (node:internal/process/task_queues:60:5)
    at processTimers (node:internal/timers:516:9) [90mundefined[39m

[90mstdout[2m | test/dashboard-fix-modules.test.ts[2m > [22m[2mdashboard fix module enforcement[2m > [22m[2mrejects preview with 403 when its module is disabled
[22m[39mDashboard API escuchando en el puerto 0

[90mstdout[2m | test/dashboard-fix-modules.test.ts[2m > [22m[2mdashboard fix module enforcement[2m > [22m[2mrechecks the module at confirm time and never applies a now-disabled action
[22m[39mDashboard API escuchando en el puerto 0

[90mstdout[2m | test/dashboard-fix-modules.test.ts[2m > [22m[2mdashboard fix module enforcement[2m > [22m[2mkeeps preview and confirm working when all relevant modules are enabled
[22m[39mDashboard API escuchando en el puerto 0

 [32m✓[39m test/dashboard-fix-modules.test.ts [2m([22m[2m5 tests[22m[2m)[22m[90m 243[2mms[22m[39m
 [32m✓[39m test/antinuke-actions.test.ts [2m([22m[2m8 tests[22m[2m)[22m[90m 14[2mms[22m[39m
 [32m✓[39m test/privacy-deletion.test.ts [2m([22m[2m2 tests[22m[2m)[22m[33m 441[2mms[22m[39m
   [33m[2m✓[22m[39m self-service privacy deletion[2m > [22mpreserves Anti-nuke evidence and pseudonymizes only response/reversion identities and dashboard actors [33m410[2mms[22m[39m
 [32m✓[39m test/raid.test.ts [2m([22m[2m11 tests[22m[2m)[22m[90m 11[2mms[22m[39m
 [32m✓[39m test/security-presets.test.ts [2m([22m[2m5 tests[22m[2m)[22m[90m 7[2mms[22m[39m
 [32m✓[39m test/module-settings.test.ts [2m([22m[2m7 tests[22m[2m)[22m[90m 14[2mms[22m[39m
 [32m✓[39m test/site-language.test.ts [2m([22m[2m3 tests[22m[2m)[22m[90m 222[2mms[22m[39m
 [32m✓[39m test/site.test.mjs [2m([22m[2m5 tests[22m[2m)[22m[33m 2022[2mms[22m[39m
   [33m[2m✓[22m[39m website client JavaScript[2m > [22mloads all canonical pages without syntax or runtime errors [33m1260[2mms[22m[39m
   [33m[2m✓[22m[39m website client JavaScript[2m > [22mswitches to Spanish, persists across navigation, and opens the mobile menu [33m507[2mms[22m[39m
 [32m✓[39m test/audit-v02.test.ts [2m([22m[2m6 tests[22m[2m)[22m[90m 8[2mms[22m[39m
 [32m✓[39m test/ghost-pings.test.ts [2m([22m[2m6 tests[22m[2m)[22m[90m 14[2mms[22m[39m
 [32m✓[39m test/turnstile.test.ts [2m([22m[2m4 tests[22m[2m)[22m[90m 24[2mms[22m[39m
 [32m✓[39m test/counter-baselines.test.ts [2m([22m[2m3 tests[22m[2m)[22m[90m 28[2mms[22m[39m
 [32m✓[39m test/bot-screening.test.ts [2m([22m[2m5 tests[22m[2m)[22m[90m 6[2mms[22m[39m
 [32m✓[39m test/dashboard-guild-cache.test.ts [2m([22m[2m5 tests[22m[2m)[22m[90m 41[2mms[22m[39m
 [32m✓[39m test/commands.test.ts [2m([22m[2m6 tests[22m[2m)[22m[90m 27[2mms[22m[39m
 [32m✓[39m test/fix.test.ts [2m([22m[2m6 tests[22m[2m)[22m[90m 6[2mms[22m[39m
[90mstdout[2m | src/registerCommands.test.ts[2m > [22m[2msmart command registration[2m > [22m[2mbulk overwrites commands when their definitions differ
[22m[39mGlobal commands registered: 15

[90mstdout[2m | src/registerCommands.test.ts[2m > [22m[2msmart command registration[2m > [22m[2mretries a 429 response using retry_after and caps the delay at five seconds
[22m[39mGlobal commands registered: 15

 [32m✓[39m src/registerCommands.test.ts [2m([22m[2m4 tests[22m[2m)[22m[90m 63[2mms[22m[39m
 [32m✓[39m test/antinuke-trusted-user.test.ts [2m([22m[2m2 tests[22m[2m)[22m[33m 437[2mms[22m[39m
   [33m[2m✓[22m[39m temporary Anti-nuke trust[2m > [22mdoes not modify an existing permanent trusted-user row [33m413[2mms[22m[39m
 [32m✓[39m test/dm-assistant.test.ts [2m([22m[2m7 tests[22m[2m)[22m[90m 7[2mms[22m[39m
 [32m✓[39m test/community-roles.test.ts [2m([22m[2m4 tests[22m[2m)[22m[90m 34[2mms[22m[39m
 [32m✓[39m tests/social-caption.test.mjs [2m([22m[2m2 tests[22m[2m)[22m[90m 4[2mms[22m[39m
 [32m✓[39m test/collect.test.ts [2m([22m[2m2 tests[22m[2m)[22m[90m 6[2mms[22m[39m
 [32m✓[39m test/audit-history.test.ts [2m([22m[2m4 tests[22m[2m)[22m[90m 5[2mms[22m[39m
 [32m✓[39m test/raid-store.test.ts [2m([22m[2m1 test[22m[2m)[22m[90m 26[2mms[22m[39m
 [32m✓[39m test/tactics.test.ts [2m([22m[2m13 tests[22m[2m)[22m[90m 5[2mms[22m[39m
 [32m✓[39m test/bot-screening-store.test.ts [2m([22m[2m1 test[22m[2m)[22m[90m 21[2mms[22m[39m
 [32m✓[39m test/invite-permissions.test.ts [2m([22m[2m4 tests[22m[2m)[22m[90m 4[2mms[22m[39m
 [32m✓[39m test/embed.test.ts [2m([22m[2m1 test[22m[2m)[22m[90m 9[2mms[22m[39m
 [32m✓[39m test/health.test.ts [2m([22m[2m1 test[22m[2m)[22m[90m 75[2mms[22m[39m
 [32m✓[39m test/dm-ai-config.test.ts [2m([22m[2m2 tests[22m[2m)[22m[90m 2[2mms[22m[39m
 [32m✓[39m test/playbooks.test.ts [2m([22m[2m3 tests[22m[2m)[22m[90m 3[2mms[22m[39m

[2m Test Files [22m [1m[32m36 passed[39m[22m[90m (36)[39m
[2m      Tests [22m [1m[32m251 passed[39m[22m[90m (251)[39m
[2m   Start at [22m 06:49:36
[2m   Duration [22m 7.50s[2m (transform 995ms, setup 0ms, collect 8.69s, tests 5.77s, environment 8ms, prepare 2.44s)[22m

##[group]Run npm run build
[36;1mnpm run build[0m
shell: /usr/bin/bash -e {0}
##[endgroup]

> hexguard-discord-bot@0.6.0 build
> tsc && node scripts/generate-command-catalog.mjs

Generated docs/commands.json from 15 registered slash commands.
##[group]Run node scripts/check-doc-translations.mjs
[36;1mnode scripts/check-doc-translations.mjs[0m
shell: /usr/bin/bash -e {0}
##[endgroup]
Site consistency checks passed across all eleven canonical pages.
Post job cleanup.
(node:3653) [DEP0040] DeprecationWarning: The `punycode` module is deprecated. Please use a userland alternative instead.
(Use `node --trace-deprecation ...` to show where the warning was created)
Cache hit occurred on the primary key node-cache-Linux-x64-npm-ee33980f83749cf31832479ad0d78561fab9b8ec947e22a6d92b63dd7b64ba19, not saving cache.
Post job cleanup.
[command]/usr/bin/git version
git version 2.56.1
Temporarily overriding HOME='/home/runner/work/_temp/2ae10491-8bce-43e6-ba21-07dac61f8045' before making global git config changes
Adding repository directory to the temporary git global config as a safe directory
[command]/usr/bin/git config --global --add safe.directory /home/runner/work/Hexguard-Discord-Bot/Hexguard-Discord-Bot
[command]/usr/bin/git config --local --name-only --get-regexp core\.sshCommand
[command]/usr/bin/git submodule foreach --recursive sh -c "git config --local --name-only --get-regexp 'core\.sshCommand' && git config --local --unset-all 'core.sshCommand' || :"
[command]/usr/bin/git config --local --name-only --get-regexp http\.https\:\/\/github\.com\/\.extraheader
http.https://github.com/.extraheader
[command]/usr/bin/git config --local --unset-all http.https://github.com/.extraheader
[command]/usr/bin/git submodule foreach --recursive sh -c "git config --local --name-only --get-regexp 'http\.https\:\/\/github\.com\/\.extraheader' && git config --local --unset-all 'http.https://github.com/.extraheader' || :"
[command]/usr/bin/git config --local --name-only --get-regexp ^includeIf\.gitdir:
[command]/usr/bin/git submodule foreach --recursive git config --local --show-origin --name-only --get-regexp remote.origin.url
Cleaning up orphan processes
##[warning]Node.js 20 is deprecated. The following actions target Node.js 20 but are being forced to run on Node.js 24: actions/checkout@v4, actions/setup-node@v4. For more information see: https://github.blog/changelog/2025-09-19-deprecation-of-node-20-on-github-actions-runners/

export const commands = [
  autoModPhishingCommand,
  botScreeningCommand,
  playbookCommand,
  ghostPingsCommand,
  setupCommand,
  auditCommand,
  checkCommand,
  scoreCommand,
  reportCommand,
  fixCommand,
  settingsCommand,
  helpCommand,
  ticketsCommand,
  raidCommand,
  lockdownCommand,
];
