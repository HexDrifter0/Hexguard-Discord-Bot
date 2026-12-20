import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  autoModAccessFailure,
  autoModPreviewFailure,
  getHexguardManagedRulesToRemove,
} from '../src/automod-phishing.js';

describe('AutoMod phishing managed-rule safety', () => {
  it('selects only existing rule IDs registered by Hexguard', () => {
    const managed = { id: 'hexguard-1' };
    const unrelated = { id: 'server-rule-2' };
    const existing = new Map([
      [managed.id, managed],
      [unrelated.id, unrelated],
    ]);

    expect(getHexguardManagedRulesToRemove(['hexguard-1', 'missing-id'], existing)).toEqual([
      managed,
    ]);
    expect(getHexguardManagedRulesToRemove(['missing-id'], existing)).toEqual([]);
  });
});

describe('AutoMod phishing confirmation response', () => {
  it('edits the original ephemeral response after applying or failing', () => {
    const source = readFileSync(new URL('../src/automod-phishing.ts', import.meta.url), 'utf8');
    const start = source.indexOf('export async function handleAutoModPhishingButton');
    const handler = source.slice(start);
    expect(handler).toContain('await i.deferUpdate();');
    expect(handler).toContain('await i.editReply({');
    expect(handler).not.toContain('i.message.edit(');
  });
});

describe('AutoMod access and preview diagnostics', () => {
  it('explains that live rules cannot be checked without Manage Server', () => {
    expect(autoModAccessFailure(false)).toBe("Can't check AutoMod rules without Manage Server.");
    expect(autoModAccessFailure(true)).toBe(
      'Hexguard no puede consultar las reglas de AutoMod sin Gestionar servidor.',
    );
  });

  it('shows the actual preview failure reason in both locales', () => {
    const error = new Error('Discord API 50013: Missing Permissions');
    expect(autoModPreviewFailure(error, false)).toContain('Discord API 50013: Missing Permissions');
    expect(autoModPreviewFailure(error, true)).toContain('Discord API 50013: Missing Permissions');
  });

  it('checks Manage Server before fetching AutoMod rules in preview and status', () => {
    const source = readFileSync(new URL('../src/automod-phishing.ts', import.meta.url), 'utf8');
    const preview = source.slice(
      source.indexOf("if (sub === 'preview')"),
      source.indexOf("if (sub === 'remove')"),
    );
    const status = source.slice(source.lastIndexOf('const bot = i.guild.members.me'));
    expect(preview.indexOf('PermissionFlagsBits.ManageGuild')).toBeLessThan(
      preview.indexOf('autoModerationRules.fetch()'),
    );
    expect(status).toContain('autoModAccessFailure(spanish)');
    expect(status.indexOf('PermissionFlagsBits.ManageGuild')).toBeLessThan(
      status.indexOf('autoModerationRules.fetch()'),
    );
  });
});
