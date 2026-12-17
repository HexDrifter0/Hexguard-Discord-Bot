export const ANTINUKE_TEST_MODE_DURATION_MS = 15 * 60 * 1000;

export type AntiNukeTestModeSession = {
  guildId: string;
  ownerId: string;
  startedAt: number;
  expiresAt: number;
};

type ActiveSession = AntiNukeTestModeSession & {
  timer: ReturnType<typeof setTimeout>;
};

export class AntiNukeTestModeManager {
  private readonly sessions = new Map<string, ActiveSession>();

  start(
    guildId: string,
    ownerId: string,
    onExpire: (session: AntiNukeTestModeSession) => void,
    now = Date.now(),
  ): AntiNukeTestModeSession {
    this.stop(guildId);
    const session: AntiNukeTestModeSession = {
      guildId,
      ownerId,
      startedAt: now,
      expiresAt: now + ANTINUKE_TEST_MODE_DURATION_MS,
    };
    const timer = setTimeout(() => {
      const active = this.sessions.get(guildId);
      if (!active || active.startedAt !== session.startedAt) return;
      this.sessions.delete(guildId);
      onExpire(session);
    }, ANTINUKE_TEST_MODE_DURATION_MS);
    timer.unref?.();
    this.sessions.set(guildId, { ...session, timer });
    return session;
  }

  isActive(guildId: string, now = Date.now()): boolean {
    const session = this.sessions.get(guildId);
    if (!session) return false;
    if (session.expiresAt <= now) {
      clearTimeout(session.timer);
      this.sessions.delete(guildId);
      return false;
    }
    return true;
  }

  stop(guildId: string): AntiNukeTestModeSession | null {
    const session = this.sessions.get(guildId);
    if (!session) return null;
    clearTimeout(session.timer);
    this.sessions.delete(guildId);
    const { timer: _timer, ...result } = session;
    return result;
  }
}
