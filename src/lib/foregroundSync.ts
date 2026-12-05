/**
 * Sends queued offline writes and keeps data fresh without refetching everything. Refetching every
 * query on a timer and on each return to the app cost battery, data and egress.
 */
import type { QueryClient } from '@tanstack/react-query';
import { isOnline, processOfflineQueue } from './offlineSync';

/** Coming back after a shorter absence refetches nothing. */
export const AWAY_MS = 5 * 60_000;

/** What another device is likely to have changed meanwhile. Only mounted queries are refetched. */
const CHANGES_ELSEWHERE = [['tasks'], ['habits'], ['habit-logs'], ['calendar-events'], ['prayer-tracker'], ['bio-meal-logs']];

export function startForegroundSync(client: QueryClient): () => void {
  const drain = async () => {
    if (!isOnline()) return;
    const { processed } = await processOfflineQueue();
    if (processed > 0) await client.invalidateQueries();
  };

  let hiddenAt: number | null = null;
  const onVisibility = () => {
    if (document.visibilityState !== 'visible') {
      hiddenAt = Date.now();
      return;
    }
    const away = hiddenAt !== null && Date.now() - hiddenAt >= AWAY_MS;
    hiddenAt = null;
    // Queued writes go first, so the refetch does not show the state from before them.
    void drain().then(() => {
      if (away && isOnline()) {
        return Promise.all(CHANGES_ELSEWHERE.map((queryKey) => client.invalidateQueries({ queryKey })));
      }
    });
  };
  const onOnline = () => void drain();
  const onWorkerMessage = (event: MessageEvent) => {
    if ((event.data as { type?: unknown } | null)?.type === 'LIFEOS_SYNC_OFFLINE_QUEUE') void drain();
  };

  window.addEventListener('online', onOnline);
  document.addEventListener('visibilitychange', onVisibility);
  const worker = typeof navigator !== 'undefined' ? navigator.serviceWorker : undefined;
  worker?.addEventListener('message', onWorkerMessage);
  // Ticks queued before the app was closed.
  void drain();

  return () => {
    window.removeEventListener('online', onOnline);
    document.removeEventListener('visibilitychange', onVisibility);
    worker?.removeEventListener('message', onWorkerMessage);
  };
}
