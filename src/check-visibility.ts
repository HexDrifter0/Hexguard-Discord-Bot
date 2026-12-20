export function humanizePermissionName(name: string, spanish: boolean): string {
  const words = name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1 $2')
    .split(' ');
  const english = words.join(' ');
  if (!spanish) return english;
  const translations: Record<string, string> = {
    'View Channel': 'Ver canal',
    'Send Messages': 'Enviar mensajes',
    'Manage Events': 'Gestionar eventos',
    'Use External Apps': 'Usar aplicaciones externas',
    'Create Private Threads': 'Crear hilos privados',
    'Create Public Threads': 'Crear hilos públicos',
    'Send Messages In Threads': 'Enviar mensajes en hilos',
    'Use Embedded Activities': 'Usar actividades integradas',
  };
  return translations[english] ?? english;
}

export function channelVisibilityNotice(
  overwrites: { targetId: string; type: string; deny: string[] }[],
  guildId: string,
  spanish: boolean,
): string | null {
  const everyone = overwrites.find(
    (overwrite) => overwrite.type === 'role' && overwrite.targetId === guildId,
  );
  if (!everyone?.deny.includes('ViewChannel')) return null;
  return spanish
    ? '🔒 Canal privado: @everyone no puede verlo; solo los roles o miembros con acceso explícito pueden acceder.'
    : '🔒 Private channel: @everyone cannot view it; only roles or members with explicit access can see it.';
}
