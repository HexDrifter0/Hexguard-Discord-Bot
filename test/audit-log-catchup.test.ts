import { describe, expect, it, vi } from 'vitest';
import { AuditLogEvent, type Guild, type GuildAuditLogsEntry } from 'discord.js';
import {
  AntiNukeWindow,
  classifyAntiNukeEntry,
  DEFAULT_ANTINUKE_SETTINGS,
} from '../src/antinuke.js';
import {
  AUDIT_CATCHUP_PAGE_SIZE,
  catchUpAuditLog,
  type CatchupAuditEntry,
} from '../src/audit-log-catchup.js';

const now = 1_800_000_000_000;
const entries = (count: number): CatchupAuditEntry[] =>
  Array.from({ length: count }, (_, index) => ({
    id: String(10_000 - index),
    createdTimestamp: now - index * 1_000,
  }));

describe('startup audit-log catch-up', () => {
  it('replays missed deletes into the same burst window and triggers containment once', async () => {
    const missed = entries(3).map((entry) => ({ ...entry, kind: 'channel-delete' as const }));
    const window = new AntiNukeWindow();
    const processed = new Set<string>();
    let cursor = { lastEntryId: null as string | null, lastEntryTimestamp: 0 };
    const contain = vi.fn();
    const replay = () =>
      catchUpAuditLog({
        now,
        cursor,
        canViewAuditLog: true,
        fetchPage: async () => missed,
        isProcessed: (id) => processed.has(id),
        processEntry: async (entry) => {
          const classification = classifyAntiNukeEntry(
            { action: AuditLogEvent.ChannelDelete } as GuildAuditLogsEntry,
            {} as Guild,
          );
          expect(classification?.kind).toBe('channel-delete');
          if (!classification) throw new Error('Expected channel delete classification');
          const result = window.recordEvent(
            'guild',
            'actor',
            classification.kind,
            { ...DEFAULT_ANTINUKE_SETTINGS, enabled: true },
            entry.createdTimestamp,
          );
          if (result.alert) contain();
          processed.add(entry.id);
          if (entry.createdTimestamp > cursor.lastEntryTimestamp)
            cursor = { lastEntryId: entry.id, lastEntryTimestamp: entry.createdTimestamp };
        },
        onMissingPermission: () => undefined,
      });

    expect((await replay()).processed).toBe(3);
    expect(contain).toHaveBeenCalledTimes(1);
    expect((await replay()).processed).toBe(0);
    expect(contain).toHaveBeenCalledTimes(1);
  });

  it('paginates beyond 100 entries without crossing the 15-minute window', async () => {
    const all = entries(235);
    const fetchPage = vi.fn(async (before?: string) => {
      const start = before ? all.findIndex((entry) => entry.id === before) + 1 : 0;
      return all.slice(start, start + AUDIT_CATCHUP_PAGE_SIZE);
    });
    const processed: string[] = [];
    const result = await catchUpAuditLog({
      now,
      cursor: { lastEntryId: null, lastEntryTimestamp: 0 },
      canViewAuditLog: true,
      fetchPage,
      isProcessed: () => false,
      processEntry: async (entry) => {
        processed.push(entry.id);
      },
      onMissingPermission: () => undefined,
    });
    expect(result.processed).toBe(235);
    expect(fetchPage).toHaveBeenCalledTimes(3);
    expect(fetchPage.mock.calls[1]?.[0]).toBe(all[99]?.id);
  });

  it('skips catch-up when View Audit Log is missing', async () => {
    const fetchPage = vi.fn();
    const onMissingPermission = vi.fn();
    const result = await catchUpAuditLog({
      now,
      cursor: { lastEntryId: null, lastEntryTimestamp: 0 },
      canViewAuditLog: false,
      fetchPage,
      isProcessed: () => false,
      processEntry: async () => undefined,
      onMissingPermission,
    });
    expect(result.skipped).toBe('missing-permission');
    expect(fetchPage).not.toHaveBeenCalled();
    expect(onMissingPermission).toHaveBeenCalledOnce();
  });

  it('does not replay entries older than the safe catch-up window', async () => {
    const stale = { id: 'old', createdTimestamp: now - 20 * 60_000 };
    const processEntry = vi.fn();
    const result = await catchUpAuditLog({
      now,
      cursor: { lastEntryId: null, lastEntryTimestamp: 0 },
      canViewAuditLog: true,
      fetchPage: async () => [stale],
      isProcessed: () => false,
      processEntry,
      onMissingPermission: () => undefined,
    });
    expect(result.processed).toBe(0);
    expect(processEntry).not.toHaveBeenCalled();
  });
});
