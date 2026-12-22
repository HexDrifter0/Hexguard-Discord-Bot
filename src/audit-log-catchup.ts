export type CatchupAuditEntry = { id: string; createdTimestamp: number };
export type AuditCatchupCursor = { lastEntryId: string | null; lastEntryTimestamp: number };

export const AUDIT_CATCHUP_WINDOW_MS = 15 * 60_000;
export const AUDIT_CATCHUP_PAGE_SIZE = 100;
export const AUDIT_CATCHUP_MAX_ENTRIES = 1_000;

export async function catchUpAuditLog<T extends CatchupAuditEntry>(input: {
  now?: number;
  cursor: AuditCatchupCursor;
  canViewAuditLog: boolean;
  fetchPage: (before?: string) => Promise<T[]>;
  isProcessed: (entryId: string) => boolean;
  processEntry: (entry: T) => Promise<void>;
  onMissingPermission: () => void;
}) {
  if (!input.canViewAuditLog) {
    input.onMissingPermission();
    return { processed: 0, skipped: 'missing-permission' as const };
  }

  const now = input.now ?? Date.now();
  const cutoff = now - AUDIT_CATCHUP_WINDOW_MS;
  const pending: T[] = [];
  let before: string | undefined;
  let reachedBoundary = false;
  while (pending.length < AUDIT_CATCHUP_MAX_ENTRIES && !reachedBoundary) {
    const page = await input.fetchPage(before);
    if (!page.length) break;
    for (const entry of page) {
      if (entry.createdTimestamp < cutoff) {
        reachedBoundary = true;
        break;
      }
      if (
        entry.id !== input.cursor.lastEntryId &&
        entry.createdTimestamp >= input.cursor.lastEntryTimestamp
      )
        pending.push(entry);
      if (entry.id === input.cursor.lastEntryId) {
        reachedBoundary = true;
        break;
      }
    }
    const oldest = page[page.length - 1]!;
    if (reachedBoundary || page.length < AUDIT_CATCHUP_PAGE_SIZE) break;
    if (oldest.id === before) break;
    before = oldest.id;
  }

  const ordered = pending.sort(
    (a, b) => a.createdTimestamp - b.createdTimestamp || compareSnowflakes(a.id, b.id),
  );
  let processed = 0;
  for (const entry of ordered) {
    if (input.isProcessed(entry.id)) continue;
    await input.processEntry(entry);
    processed += 1;
  }
  return { processed, skipped: null };
}

function compareSnowflakes(a: string, b: string) {
  try {
    const left = BigInt(a);
    const right = BigInt(b);
    return left < right ? -1 : left > right ? 1 : 0;
  } catch {
    return a.localeCompare(b);
  }
}
