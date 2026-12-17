import { describe, expect, it } from 'vitest';
import {
  getJoinGatePendingCutoff,
  JOIN_GATE_PENDING_RETENTION_DAYS,
  shouldKickOnJoinGateTimeout,
  shouldRemovePendingRole,
} from '../src/join-gate.js';

describe('Join Gate safety rules', () => {
  it('keeps timeout action alert-only unless kick is explicitly opted in', () => {
    expect(shouldKickOnJoinGateTimeout({ kick_on_timeout: false })).toBe(false);
    expect(shouldKickOnJoinGateTimeout({ kick_on_timeout: true })).toBe(true);
  });

  it('removes Pending only from members who currently have the role', () => {
    expect(shouldRemovePendingRole(true)).toBe(true);
    expect(shouldRemovePendingRole(false)).toBe(false);
  });

  it('sets a seven-day retention cutoff for pending-member records', () => {
    expect(JOIN_GATE_PENDING_RETENTION_DAYS).toBe(7);
    expect(getJoinGatePendingCutoff(new Date('2026-12-17T12:00:00.000Z'))).toBe(
      '2026-12-10T12:00:00.000Z',
    );
  });
});
