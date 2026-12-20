import { describe, expect, it, vi } from 'vitest';
vi.mock('../src/raid-runtime.js', () => ({ postRaidLog: vi.fn() }));
vi.mock('../src/raid-store.js', () => ({ getActiveRaidLockdown: vi.fn() }));
import { buildPanicActivationText, buildPanicReportText } from '../src/panic-notify.js';
import { panicPolicy } from '../src/panic-tiers.js';

describe('panic notifications', () => {
  it('activation text has level, ETA, restore scope and owner-only note', () => {
    const t = buildPanicActivationText(panicPolicy('S1', 'nuke'), {
      threat: 'nuke',
      summary: 'Mass channel deletion',
      caseNumber: 7,
    });
    expect(t).toContain('S1');
    expect(t).toContain('#7');
    expect(t).toContain('15 min');
    expect(t).toContain('**Automatic containment:**');
    expect(t).toContain('**Restorable:**');
    expect(t).toContain('**Not restored automatically:**');
    expect(t).toContain('60 min');
    expect(t).toContain('restoration not yet tested');
    expect(t).toContain('newly added bots and webhooks');
    expect(t).toContain('only the server owner or a trusted admin can restore or undo');
  });
  it('report text reflects lockdown state', () => {
    const r = buildPanicReportText(
      panicPolicy('S2', 'raid'),
      { threat: 'raid', summary: 'Join flood' },
      { active: true, channels: 4, expiresAt: 'x' },
    );
    expect(r).toContain('active in 4 channels');
    expect(r).toContain('use `/lockdown off` to lift the lockdown early');
    expect(
      buildPanicReportText(
        panicPolicy('S3', 'raid'),
        { threat: 'raid', summary: 's' },
        { active: false },
      ),
    ).toContain('not active');
  });
});
