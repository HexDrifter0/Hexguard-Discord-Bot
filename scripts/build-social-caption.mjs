import path from 'node:path';
import { pathToFileURL } from 'node:url';

export function buildCaption({ title, tag, notes = '' }) {
  const clean = (value) =>
    String(value ?? '')
      .replace(/<[^>]*>/g, ' ')
      .replace(/\r/g, '')
      .replace(/^\s*#+\s*/gm, '')
      .replace(/^\s*[-*+]\s+/gm, '• ')
      .replace(/\s+/g, ' ')
      .trim();

  const heading = clean(title) || clean(tag) || 'Latest release';
  const detail = clean(notes);
  const summary = detail
    ? detail
        .slice(0, 420)
        .replace(/\s+\S*$/, (match) => (match.length > 35 ? '' : match))
    : 'A new step forward in practical Discord server security.';

  return [
    `🛡️ HEXGUARD — ${heading} (${tag})`,
    '',
    summary,
    '',
    'EN: Practical Discord security auditing, clearer findings and safer server administration. Review every recommendation before making changes.',
    '',
    'ES: Auditorías prácticas de seguridad para Discord, hallazgos más claros y una administración más segura. Revisa cada recomendación antes de aplicar cambios.',
    '',
    '#Hexguard #DiscordSecurity #CyberSecurity #DiscordBot #OpenSource #InfoSec',
  ].join('\n');
}

async function releaseContext() {
  if (process.env.GITHUB_EVENT_PATH) {
    const fs = await import('node:fs/promises');
    const event = JSON.parse(
      await fs.readFile(process.env.GITHUB_EVENT_PATH, 'utf8'),
    );
    const release = event.release ?? {};

    return {
      title: release.name || release.tag_name || process.env.GITHUB_REF_NAME,
      tag: release.tag_name || process.env.GITHUB_REF_NAME,
      notes: release.body || '',
    };
  }

  return {
    title: process.env.RELEASE_TITLE,
    tag: process.env.RELEASE_TAG,
    notes: process.env.RELEASE_NOTES,
  };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  process.stdout.write(buildCaption(await releaseContext()));
}
