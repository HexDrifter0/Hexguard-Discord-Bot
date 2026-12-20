import { INVITE_LINKS } from './invite-permissions.js';

export function formatOptionalSettingsLines(
  automodRules: number | undefined,
  webhookCount: number | undefined,
  spanish: boolean,
): [string, string] {
  const automod =
    automodRules === undefined
      ? spanish
        ? 'no disponible (necesita Gestionar servidor, opcional). ¿Lo quieres? Vuelve a invitar con el enlace Full (solo añade Gestionar servidor): [Full invite](' + INVITE_LINKS.full + ')'
        : 'unavailable (needs Manage Server, optional). Want this? Re-invite with the Full link (adds only Manage Server): [Full invite](' + INVITE_LINKS.full + ')'
      : automodRules + (spanish ? ' reglas' : ' rules');
  const webhooks =
    webhookCount === undefined
      ? spanish
        ? 'sin comprobar (requiere Gestionar webhooks)'
        : 'not checked (needs Manage Webhooks)'
      : webhookCount + (spanish ? ' (comprobado)' : ' (checked)');

  return ['AutoMod: ' + automod, 'Webhooks: ' + webhooks];
}
