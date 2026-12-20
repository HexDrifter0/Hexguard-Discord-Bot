import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = (path: string) =>
  readFileSync(new URL('../src/' + path, import.meta.url), 'utf8');

describe('optional Manage Server access', () => {
  it('labels unavailable AutoMod rules and integrations in English and Spanish', () => {
    const index = source('index.ts');
    expect(index).toContain('unavailable (needs Manage Server, optional)');
    expect(index).toContain('no disponible (necesita Gestionar servidor, opcional)');
  });

  it('keeps playbook lockdown independent from Manage Server and skips invite pause', () => {
    const playbooks = source('playbooks.ts');
    const setup = source('commands/setup.ts');
    expect(playbooks).toContain('const invitePauseAvailable =');
    expect(playbooks).toContain(
      'bot.permissions.has(PermissionFlagsBits.ManageGuild) && userCanPauseInvites',
    );
    expect(playbooks).toContain('buildPlaybookPlan(key, invitePauseAvailable)');
    expect(playbooks).toContain('snapshot.invitePauseAvailable');
    expect(playbooks).toContain('Invite pausing skipped: Manage Server is unavailable to Hexguard or the moderator (optional).');
    const command = setup.slice(
      setup.indexOf('export const playbookCommand'),
      setup.indexOf('export const joinGateCommand'),
    );
    expect(command).not.toContain('.setDefaultMemberPermissions(manage)');
    expect(playbooks).toContain("const needsChannels = steps.includes('lockdown')");
    expect(playbooks).toContain(
      'Manage Channels and Manage Roles are required to confirm this playbook.',
    );
  });

  it('uses shared permission guidance and does not report unreadable webhooks as empty', () => {
    const hardening = source('hardening.ts');
    expect(hardening).toContain("optionalPermissionMessage('Manage Webhooks', es)");
    expect(hardening).toContain("optionalPermissionMessage('Manage Server', isSpanishLocale(i.locale))");
    expect(hardening).toContain('guild.fetchWebhooks().catch(() => null)');
    expect(hardening).toContain('if (!hooks)');
  });

  it('reports exact scam-tips channel permissions and suggests another channel', () => {
    const hardening2 = source('hardening2.ts');
    expect(hardening2).toContain('Missing channel permissions: ');
    expect(hardening2).toContain('Try another channel');
    expect(hardening2).toContain('Prueba en otro canal');
  });

  it('includes role-cached members in /whocan and reports uncached members', () => {
    const commands = source('new-commands.ts');
    expect(commands).toContain('role.members.keys()');
    expect(commands).toContain('Members not cached');
    expect(commands).toContain('Miembros no almacenados en caché');
  });
});
