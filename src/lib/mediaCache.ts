/**
 * Offline copies of public media (recitation audio, exercise demos) in the Cache API.
 * Works the same on web, Android and iOS, with or without a service worker.
 */
export const QURAN_AUDIO_CACHE = 'quran-audio';
export const QURAN_RECITER_IMAGE_CACHE = 'quran-reciter-images';
export const EXERCISE_DEMO_CACHE = 'exercise-demos';

export const canStoreMedia = () => typeof caches !== 'undefined';

/** Returns true when an error represents a browser/WebView storage quota failure. */
export function isQuotaExceededError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as { name?: string; code?: number };
  return (
    err.name === 'QuotaExceededError' ||
    err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    err.code === 22 ||
    err.code === 1014
  );
}

const absolute = (url: string) => new URL(url, globalThis.location?.href).href;

export interface MediaCacheChange {
  added?: string[];
  removed?: string[];
}

type MediaCacheListener = (change: MediaCacheChange) => void;
const cacheListeners = new Map<string, Set<MediaCacheListener>>();

/** Subscribes to incremental put/delete updates for a named Cache API bucket. */
export function subscribeMediaCache(cacheName: string, listener: MediaCacheListener): () => void {
  let set = cacheListeners.get(cacheName);
  if (!set) {
    set = new Set();
    cacheListeners.set(cacheName, set);
  }
  set.add(listener);
  return () => {
    set?.delete(listener);
    if (set && set.size === 0) cacheListeners.delete(cacheName);
  };
}

function emitMediaCacheChange(cacheName: string, change: MediaCacheChange): void {
  const set = cacheListeners.get(cacheName);
  if (!set) return;
  for (const listener of set) {
    try {
      listener(change);
    } catch {
      // keep notifying other listeners
    }
  }
}

export async function cachedBlob(cacheName: string, url: string): Promise<Blob | null> {
  if (!canStoreMedia()) return null;
  try {
    const hit = await (await caches.open(cacheName)).match(url);
    return hit ? await hit.blob() : null;
  } catch {
    return null;
  }
}

/** Stores a single response in a Cache API bucket for offline reuse, ignoring storage errors. */
export async function cacheMediaResponse(cacheName: string, url: string, response: Response): Promise<boolean> {
  if (!canStoreMedia()) return false;
  try {
    const cache = await caches.open(cacheName);
    await cache.put(url, response);
    emitMediaCacheChange(cacheName, { added: [absolute(url)] });
    return true;
  } catch {
    return false;
  }
}

async function storedUrls(cache: Cache): Promise<Set<string>> {
  return new Set((await cache.keys()).map((request) => request.url));
}

export async function countCached(cacheName: string, urls: string[]): Promise<number> {
  if (!canStoreMedia()) return 0;
  const stored = await storedUrls(await caches.open(cacheName));
  return urls.filter((url) => stored.has(absolute(url))).length;
}

export interface DownloadOptions {
  onProgress?: (done: number, total: number) => void;
  signal?: AbortSignal;
  concurrency?: number;
}

/**
 * Saves every URL that is not stored yet. Resolves with the number that failed, so a
 * second call resumes where the first stopped. Throws when the device is out of space.
 */
export async function downloadMedia(
  cacheName: string,
  urls: string[],
  { onProgress, signal, concurrency = 4 }: DownloadOptions = {}
): Promise<{ failed: number }> {
  if (!canStoreMedia()) throw new Error('Offline storage is not available on this device.');
  // Ask the browser not to evict the download when space runs low.
  void navigator.storage?.persist?.().catch(() => {});
  const cache = await caches.open(cacheName);
  const stored = await storedUrls(cache);
  const queue = urls.filter((url) => !stored.has(absolute(url)));
  let done = urls.length - queue.length;
  let failed = 0;
  let full: unknown = null;
  onProgress?.(done, urls.length);

  const worker = async () => {
    for (let url = queue.shift(); url && !signal?.aborted && !full; url = queue.shift()) {
      try {
        const response = await fetch(url, { signal });
        // A captive portal answers 200 with a web page; never store that as media.
        if (!response.ok || response.headers.get('content-type')?.includes('text/html')) throw new Error('Bad response');
        await cache.put(url, response);
        emitMediaCacheChange(cacheName, { added: [absolute(url)] });
        done += 1;
        onProgress?.(done, urls.length);
      } catch (error) {
        if (isQuotaExceededError(error)) full = error;
        else if (!signal?.aborted) failed += 1;
      }
    }
  };
  await Promise.all(Array.from({ length: concurrency }, worker));
  if (full) {
    const quotaError = new Error('Not enough storage space on this device.');
    quotaError.name = 'QuotaExceededError';
    throw quotaError;
  }
  return { failed };
}

export async function removeMedia(cacheName: string, urls: string[]): Promise<void> {
  if (!canStoreMedia()) return;
  const cache = await caches.open(cacheName);
  await Promise.all(urls.map((url) => cache.delete(url)));
  if (urls.length > 0) {
    emitMediaCacheChange(cacheName, { removed: urls.map(absolute) });
  }
}
