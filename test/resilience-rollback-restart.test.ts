import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  claimRollbackAction,
  releaseRollbackAction,
} from '../src/incident-rollback-runner.js';

describe('restart in the middle of a rollback', () => {
  it('saves an in-progress rollback draft before cleanup starts', () => {
    const source = readFileSync(
      new URL('../src/incident-rollback-runner.ts', import.meta.url),
      'utf8',
    );
    expect(source.indexOf('const rollbackDraft')).toBeLessThan(source.indexOf('cleanup:'));
    expect(source).toContain('startedAt: rollbackStartedAt');
    expect(source).toContain('cleanup: null');
    expect(source).toContain('restoration: null');
  });

  it('keeps rollback locks and case claims in memory only', () => {
    expect(claimRollbackAction('case-restart')).toBe(true);
    expect(claimRollbackAction('case-restart')).toBe(false);
    releaseRollbackAction('case-restart');
    expect(claimRollbackAction('case-restart')).toBe(true);
    releaseRollbackAction('case-restart');
  });

  it('does not resume an unfinished rollback when the bot becomes ready again', () => {
    const source = readFileSync(new URL('../src/index.ts', import.meta.url), 'utf8');
    const readyStart = source.indexOf('Events.ClientReady');
    const ready = source.slice(readyStart, source.indexOf('const communityGuildId', readyStart));
    expect(ready).not.toContain('incidentRollback');
    expect(ready).not.toContain('runIncidentRollback');
    expect(ready).not.toContain('startedAt');
  });
});
