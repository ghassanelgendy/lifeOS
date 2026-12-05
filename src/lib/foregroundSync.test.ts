import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { QueryClient } from '@tanstack/react-query';
import { AWAY_MS, startForegroundSync } from './foregroundSync';

const drain = vi.hoisted(() => vi.fn());
vi.mock('./offlineSync', () => ({ isOnline: () => true, processOfflineQueue: drain }));

const invalidate = vi.fn(() => Promise.resolve());
let visibility = 'visible';
const show = async (state: 'visible' | 'hidden') => {
  visibility = state;
  document.dispatchEvent(new Event('visibilitychange'));
  await vi.advanceTimersByTimeAsync(0);
};

describe('foreground sync', () => {
  let stop: () => void;
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility as DocumentVisibilityState);
    drain.mockResolvedValue({ processed: 0, failed: 0 });
    invalidate.mockClear();
    drain.mockClear();
    stop = startForegroundSync({ invalidateQueries: invalidate } as unknown as QueryClient);
  });
  afterEach(() => {
    stop();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('never refetches on a timer or after a short absence', async () => {
    await vi.advanceTimersByTimeAsync(30 * 60_000);
    await show('hidden');
    await vi.advanceTimersByTimeAsync(10_000);
    await show('visible');
    expect(invalidate).not.toHaveBeenCalled();
    expect(drain).toHaveBeenCalledTimes(2);
  });

  it('refetches named data only after a longer absence', async () => {
    await show('hidden');
    await vi.advanceTimersByTimeAsync(AWAY_MS);
    await show('visible');
    expect(invalidate.mock.calls.length).toBeGreaterThan(0);
    expect(invalidate.mock.calls.every(([filters]: any[]) => !!filters?.queryKey)).toBe(true);
  });

  it('refetches everything once queued writes were sent', async () => {
    drain.mockResolvedValue({ processed: 2, failed: 0 });
    window.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(0);
    expect(invalidate).toHaveBeenCalledWith();
  });
});
