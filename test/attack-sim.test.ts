import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  ALLOWED_GUILD_ID,
  assertOnlyAllowedGuild,
  parseArgs,
} from '../tools/attack-sim/attack.mjs';

describe('Test Lab attack simulator safety', () => {
  it('hard-codes the Test Lab as the only requested guild', () => {
    expect(ALLOWED_GUILD_ID).toBe('1583030263045431399');
    expect(() => parseArgs(['--guild-id', '1583030263045431398', '--scenario', 'channel-delete'])).toThrow(
      /not the approved Hexguard Test Lab/,
    );
  });

  it('aborts if the bot belongs to any other guild', () => {
    expect(() => assertOnlyAllowedGuild([ALLOWED_GUILD_ID], ALLOWED_GUILD_ID)).not.toThrow();
    expect(() => assertOnlyAllowedGuild([ALLOWED_GUILD_ID, '1583030263045431398'], ALLOWED_GUILD_ID)).toThrow(
      /must be in the Hexguard Test Lab only/,
    );
    expect(() => assertOnlyAllowedGuild([], ALLOWED_GUILD_ID)).toThrow(
      /must be in the Hexguard Test Lab only/,
    );
  });

  it('requires six distinct member IDs for ban and all', () => {
    const ids = '11111111111111111,22222222222222222,33333333333333333,44444444444444444,55555555555555555,66666666666666666';
    expect(parseArgs(['--guild-id', ALLOWED_GUILD_ID, '--scenario', 'ban', '--ids', ids]).ids).toHaveLength(6);
    expect(() => parseArgs(['--guild-id', ALLOWED_GUILD_ID, '--scenario', 'ban'])).toThrow(
      /exactly six distinct/,
    );
    expect(() => parseArgs(['--guild-id', ALLOWED_GUILD_ID, '--scenario', 'all', '--ids', ids + ',11111111111111111'])).toThrow(
      /exactly six distinct/,
    );
  });

  it('rejects unknown scenarios and requires an explicit guild argument', () => {
    expect(() => parseArgs(['--guild-id', ALLOWED_GUILD_ID, '--scenario', 'wipe'])).toThrow(
      /--scenario must be one of/,
    );
    expect(() => parseArgs(['--scenario', 'channel-delete'])).toThrow(/--guild-id is required/);
  });

  it('keeps the workflow manual-only and passes the token as a secret', () => {
    const workflow = readFileSync(new URL('../.github/workflows/attack-sim.yml', import.meta.url), 'utf8');
    expect(workflow).toContain('workflow_dispatch:');
    expect(workflow).toContain('ATTACK_SIM_TOKEN: ${{ secrets.ATTACK_SIM_TOKEN }}');
    expect(workflow).not.toMatch(/^\s+(push|pull_request):/m);
    expect(workflow).toContain('--guild-id 1583030263045431399');
  });
});
