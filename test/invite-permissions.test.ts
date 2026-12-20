import { describe, expect, it } from 'vitest';
import { PermissionFlagsBits } from 'discord.js';
import { INVITE_LINKS, INVITE_PERMISSION_BITS } from '../src/invite-permissions.js';
import { optionalPermissionMessage } from '../src/commands/helpers.js';

describe('invite permission tiers', () => {
  it('locks the exact permission bitfields', () => {
    expect(INVITE_PERMISSION_BITS.auditOnly.toString()).toBe('85120');
    expect(INVITE_PERMISSION_BITS.recommended.toString()).toBe('1495454051478');
    expect(INVITE_PERMISSION_BITS.full.toString()).toBe('1495454051510');
  });

  it('includes Manage Messages in Recommended and Full without Administrator', () => {
    expect(INVITE_PERMISSION_BITS.recommended & PermissionFlagsBits.ManageMessages).toBe(
      PermissionFlagsBits.ManageMessages,
    );
    expect(INVITE_PERMISSION_BITS.full & PermissionFlagsBits.ManageMessages).toBe(
      PermissionFlagsBits.ManageMessages,
    );
    for (const bits of Object.values(INVITE_PERMISSION_BITS))
      expect(bits & PermissionFlagsBits.Administrator).toBe(0n);
    expect(INVITE_PERMISSION_BITS.full ^ INVITE_PERMISSION_BITS.recommended).toBe(
      PermissionFlagsBits.ManageGuild,
    );
  });

  it('uses both OAuth scopes on every invite', () => {
    for (const url of Object.values(INVITE_LINKS))
      expect(url).toContain('&integration_type=0&scope=bot+applications.commands');
  });

  it('builds the Full invite from the permission tier without changing Recommended', () => {
    expect(INVITE_LINKS.full).toBe(
      'https://discord.com/oauth2/authorize?client_id=1582424101820305470&permissions=1495454051510&integration_type=0&scope=bot+applications.commands',
    );
    expect(INVITE_LINKS.recommended).toContain('&permissions=1495454051478&');
  });

  it('offers the Full invite only when Manage Server is optional and missing', () => {
    expect(optionalPermissionMessage('Manage Server', false)).toContain(
      '[Full invite](' + INVITE_LINKS.full + ')',
    );
    expect(optionalPermissionMessage('Manage Server', true)).toContain(
      '[Full invite](' + INVITE_LINKS.full + ')',
    );
    expect(optionalPermissionMessage('Manage Webhooks', false)).not.toContain('Full invite');
    expect(optionalPermissionMessage('Manage Webhooks', true)).not.toContain('Full invite');
  });

  it('uses Recommended as the website default invite', () => {
    expect(INVITE_LINKS.recommended).toBe(
      'https://discord.com/oauth2/authorize?client_id=1582424101820305470&permissions=1495454051478&integration_type=0&scope=bot+applications.commands',
    );
  });
});
