export type DetectionGuildState = {
  antiNuke?: unknown;
  incidentJournal?: unknown;
  raid?: {
    joinTimestamps: number[];
    alertCooldownUntil: number;
    announceModeUntil: number;
  };
  audit?: {
    lastEntryId: string | null;
    lastEntryTimestamp: number;
    processedEntryIds: string[];
  };
};

export interface DetectionStateStore {
  load(guildId: string): Promise<{ state: DetectionGuildState; expiresAt: number } | null>;
  save(guildId: string, state: DetectionGuildState, expiresAt: number): Promise<void>;
  deleteGuild(guildId: string): Promise<void>;
  deleteExpired(now?: number): Promise<void>;
}

export class InMemoryDetectionStateStore implements DetectionStateStore {
  private readonly rows = new Map<string, { state: DetectionGuildState; expiresAt: number }>();

  async load(guildId: string) {
    const row = this.rows.get(guildId);
    if (!row || row.expiresAt <= Date.now()) {
      this.rows.delete(guildId);
      return null;
    }
    return structuredClone(row);
  }

  async save(guildId: string, state: DetectionGuildState, expiresAt: number) {
    this.rows.set(guildId, { state: structuredClone(state), expiresAt });
  }

  async deleteGuild(guildId: string) {
    this.rows.delete(guildId);
  }

  async deleteExpired(now = Date.now()) {
    for (const [guildId, row] of this.rows) if (row.expiresAt <= now) this.rows.delete(guildId);
  }
}

const isMissingStateTable = (error: unknown) =>
  /(?:42P01|PGRST205|relation .* does not exist|could not find the table)/i.test(
    error instanceof Error ? error.message : String(error),
  );

export class SupabaseDetectionStateStore implements DetectionStateStore {
  private async request(path: string, init: RequestInit = {}) {
    const base = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!base || !key) throw new Error('Supabase service-role configuration is unavailable.');
    const response = await fetch(base.replace(/\/$/, '') + '/rest/v1/' + path, {
      ...init,
      signal: AbortSignal.timeout(1_000),
      headers: {
        apikey: key,
        Authorization: 'Bearer ' + key,
        'Content-Type': 'application/json',
        ...(init.headers ?? {}),
      },
    });
    if (!response.ok) {
      throw new Error(
        'Detection state storage request failed (' +
          response.status +
          '): ' +
          (await response.text()).slice(0, 300),
      );
    }
    const body = await response.text();
    return body ? JSON.parse(body) : null;
  }

  async load(guildId: string) {
    try {
      const rows = (await this.request(
        'detection_runtime_state?guild_id=eq.' +
          encodeURIComponent(guildId) +
          '&expires_at=gt.' +
          encodeURIComponent(new Date().toISOString()) +
          '&select=state,expires_at&limit=1',
      )) as Array<{ state: DetectionGuildState; expires_at: string }> | null;
      const row = rows?.[0];
      return row ? { state: row.state, expiresAt: Date.parse(row.expires_at) } : null;
    } catch (error) {
      if (isMissingStateTable(error)) return null;
      throw error;
    }
  }

  async save(guildId: string, state: DetectionGuildState, expiresAt: number) {
    try {
      await this.request('detection_runtime_state?on_conflict=guild_id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({
          guild_id: guildId,
          state,
          expires_at: new Date(expiresAt).toISOString(),
          updated_at: new Date().toISOString(),
        }),
      });
    } catch (error) {
      // Until the manual migration is applied, stay in memory instead of retrying forever.
      if (!isMissingStateTable(error)) throw error;
    }
  }

  async deleteGuild(guildId: string) {
    try {
      await this.request('detection_runtime_state?guild_id=eq.' + encodeURIComponent(guildId), {
        method: 'DELETE',
        headers: { Prefer: 'return=minimal' },
      });
    } catch (error) {
      if (!isMissingStateTable(error)) throw error;
    }
  }

  async deleteExpired(now = Date.now()) {
    try {
      await this.request(
        'detection_runtime_state?expires_at=lt.' + encodeURIComponent(new Date(now).toISOString()),
        { method: 'DELETE', headers: { Prefer: 'return=minimal' } },
      );
    } catch (error) {
      if (!isMissingStateTable(error)) throw error;
    }
  }
}

export const DETECTION_STATE_TTL_MS = 24 * 60 * 60 * 1000;

export class DetectionStatePersistence {
  private readonly states = new Map<string, DetectionGuildState>();
  private readonly hydrated = new Set<string>();
  private readonly readyForWrites = new Set<string>();
  private readonly dirty = new Set<string>();
  private readonly flushTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly loadTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly retryAttempts = new Map<string, number>();
  private readonly warned = new Set<string>();

  constructor(
    private readonly store: DetectionStateStore,
    private readonly runtime: {
      capture(guildId: string): DetectionGuildState;
      restore(guildId: string, state: DetectionGuildState): void;
      merge?(
        guildId: string,
        persisted: DetectionGuildState,
        inMemory: DetectionGuildState,
      ): DetectionGuildState;
      clear(guildId: string): void;
    },
    private readonly now: () => number = Date.now,
  ) {}

  get(guildId: string) {
    return this.states.get(guildId) ?? {};
  }

  isHydrated(guildId: string) {
    return this.hydrated.has(guildId);
  }

  async hydrateGuild(guildId: string) {
    if (this.hydrated.has(guildId)) return;
    this.hydrated.add(guildId);
    try {
      const row = await this.store.load(guildId);
      if (row && row.expiresAt > this.now()) {
        this.states.set(guildId, structuredClone(row.state));
        this.runtime.restore(guildId, structuredClone(row.state));
      }
      this.readyForWrites.add(guildId);
    } catch (error) {
      this.warnOnce(guildId, 'load', error);
      this.retryLoad(guildId, 0);
    }
  }

  scheduleSave(guildId: string, urgent = false) {
    this.dirty.add(guildId);
    if (!this.readyForWrites.has(guildId)) return;
    const current = this.flushTimers.get(guildId);
    if (current && !urgent) return;
    if (current) clearTimeout(current);
    const delay = urgent ? 0 : 3_000;
    const timer = setTimeout(() => {
      this.flushTimers.delete(guildId);
      void this.flushGuild(guildId);
    }, delay);
    timer.unref?.();
    this.flushTimers.set(guildId, timer);
  }

  async flushGuild(guildId: string) {
    const timer = this.flushTimers.get(guildId);
    if (timer) clearTimeout(timer);
    this.flushTimers.delete(guildId);
    if (!this.dirty.has(guildId) || !this.readyForWrites.has(guildId)) return;
    this.states.set(guildId, structuredClone(this.runtime.capture(guildId)));
    try {
      await this.store.save(
        guildId,
        this.states.get(guildId)!,
        this.now() + DETECTION_STATE_TTL_MS,
      );
      this.dirty.delete(guildId);
      this.retryAttempts.delete(guildId);
      this.warned.delete(guildId);
    } catch (error) {
      this.warnOnce(guildId, 'save', error);
      const attempt = this.retryAttempts.get(guildId) ?? 0;
      this.retryAttempts.set(guildId, Math.min(attempt + 1, 6));
      const delay = Math.min(60_000, 2_000 * 2 ** attempt);
      const timer = setTimeout(() => {
        this.flushTimers.delete(guildId);
        void this.flushGuild(guildId);
      }, delay);
      timer.unref?.();
      this.flushTimers.set(guildId, timer);
    }
  }

  async flushAll() {
    await Promise.all([...this.dirty].map((guildId) => this.flushGuild(guildId)));
  }

  async deleteExpired() {
    try {
      await this.store.deleteExpired(this.now());
    } catch (error) {
      this.warnOnce('all-guilds', 'expiry cleanup', error);
    }
  }

  async deleteGuild(guildId: string) {
    const timer = this.flushTimers.get(guildId);
    if (timer) clearTimeout(timer);
    this.flushTimers.delete(guildId);
    this.dirty.delete(guildId);
    this.states.delete(guildId);
    this.hydrated.delete(guildId);
    this.readyForWrites.delete(guildId);
    this.retryAttempts.delete(guildId);
    this.warned.delete(guildId);
    this.runtime.clear(guildId);
    try {
      await this.store.deleteGuild(guildId);
    } catch (error) {
      this.warnOnce(guildId, 'delete', error);
    }
  }

  forgetLocalGuild(guildId: string) {
    const timer = this.flushTimers.get(guildId);
    if (timer) clearTimeout(timer);
    const loadTimer = this.loadTimers.get(guildId);
    if (loadTimer) clearTimeout(loadTimer);
    this.flushTimers.delete(guildId);
    this.loadTimers.delete(guildId);
    this.dirty.delete(guildId);
    this.states.delete(guildId);
    this.hydrated.delete(guildId);
    this.readyForWrites.delete(guildId);
    this.retryAttempts.delete(guildId);
    this.warned.delete(guildId);
    this.runtime.clear(guildId);
  }

  private retryLoad(guildId: string, attempt: number) {
    const current = this.loadTimers.get(guildId);
    if (current) clearTimeout(current);
    const delay = Math.min(60_000, 2_000 * 2 ** Math.min(attempt, 5));
    const timer = setTimeout(() => {
      this.loadTimers.delete(guildId);
      void this.retryLoadOnce(guildId, attempt);
    }, delay);
    timer.unref?.();
    this.loadTimers.set(guildId, timer);
  }

  private async retryLoadOnce(guildId: string, attempt: number) {
    if (!this.hydrated.has(guildId)) return;
    try {
      const row = await this.store.load(guildId);
      const inMemory = this.runtime.capture(guildId);
      if (row && row.expiresAt > this.now()) {
        const merged = this.runtime.merge
          ? this.runtime.merge(guildId, structuredClone(row.state), inMemory)
          : inMemory;
        this.runtime.restore(guildId, merged);
        this.states.set(guildId, structuredClone(merged));
      }
      this.readyForWrites.add(guildId);
      this.scheduleSave(guildId, true);
    } catch (error) {
      this.warnOnce(guildId, 'load', error);
      this.retryLoad(guildId, attempt + 1);
    }
  }

  private warnOnce(guildId: string, operation: string, error: unknown) {
    const key = guildId + ':' + operation;
    if (this.warned.has(key)) return;
    this.warned.add(key);
    console.warn(
      '[Detection state] ' +
        operation +
        ' failed for guild ' +
        guildId +
        '; continuing in memory and retrying with backoff.',
      error,
    );
  }
}
