import { afterEach, describe, expect, it, vi } from 'vitest';
import { createExpiringMap } from '../src/expiring-map.js';

afterEach(() => {
  vi.useRealTimers();
});

describe('ExpiringMap', () => {
  it('removes entries at their TTL and resets expiry when replaced', () => {
    vi.useFakeTimers();
    const map = createExpiringMap<string>(100);
    map.set('preview', 'old');
    vi.advanceTimersByTime(50);
    map.set('preview', 'new');
    vi.advanceTimersByTime(50);

    expect(map.get('preview')).toBe('new');
    expect(map.size()).toBe(1);

    vi.advanceTimersByTime(50);
    expect(map.get('preview')).toBeUndefined();
    expect(map.size()).toBe(0);
  });
});
