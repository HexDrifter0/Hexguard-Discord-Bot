export function buildCaption({ title, tag, notes = "" }) {
  const clean = (value) => String(value ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\r/g, "")
    .replace(/^\s*#+\s*/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "• ")
    .replace(/\s+/g, " ")
    .trim();

  const heading = clean(title) || clean(tag) || "Latest release";
  const detail = clean(notes);
  const summary = detail ? detail.slice(0, 420).replace(/\s+\S*$/, (match) => match.length > 35 ? "" : match) : "A new step forward in practical Discord server security.";
  return [
    `🛡️ HEXGUARD — ${heading} (${tag})`,
    "",
    summary,
    "",
    "EN: Practical Discord security auditing, clearer findings and safer server administration. Review every recommendation before making changes.",
    "",
    "ES: Auditorías prácticas de seguridad para Discord, hallazgos más claros y una administración más segura. Revisa cada recomendación antes de aplicar cambios.",
    "",
    "#Hexguard #DiscordSecurity #CyberSecurity #DiscordBot #OpenSource #InfoSec"
  ].join("\n");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const fs = await import("node:fs");
  const caption = buildCaption({
    title: process.env.RELEASE_TITLE,
    tag: process.env.RELEASE_TAG,
    notes: process.env.RELEASE_NOTES
  });
  fs.writeFileSync(1, caption);
}
