export function createExpiringMap<T>(ttlMs: number) {
  const entries = new Map<string, { value: T; expiresAt: number }>();
  const timers = new Map<string, ReturnType<typeof setTimeout>>();

  function deleteEntry(key: string) {
    entries.delete(key);
    const timer = timers.get(key);
    if (timer) clearTimeout(timer);
    timers.delete(key);
  }

  return {
    set(key: string, value: T) {
      deleteEntry(key);
      entries.set(key, { value, expiresAt: Date.now() + ttlMs });
      const timer = setTimeout(() => deleteEntry(key), ttlMs);
      timer.unref?.();
      timers.set(key, timer);
    },
    get(key: string): T | undefined {
      const entry = entries.get(key);
      if (!entry) return undefined;
      if (entry.expiresAt <= Date.now()) {
        deleteEntry(key);
        return undefined;
      }
      return entry.value;
    },
    delete: deleteEntry,
    size() {
      return entries.size;
    },
  };
}
