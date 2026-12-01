/**
 * Offline copies of public media (recitation audio, exercise demos) in the Cache API.
 * Works the same on web, Android and iOS, with or without a service worker.
 */
export const QURAN_AUDIO_CACHE = 'quran-audio';
export const EXERCISE_DEMO_CACHE = 'exercise-demos';

export const canStoreMedia = () => typeof caches !== 'undefined';

const absolute = (url: string) => new URL(url, globalThis.location?.href).href;

export async function cachedBlob(cacheName: string, url: string): Promise<Blob | null> {
  if (!canStoreMedia()) return null;
  try {
    const hit = await (await caches.open(cacheName)).match(url);
    return hit ? await hit.blob() : null;
  } catch {
    return null;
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
        done += 1;
        onProgress?.(done, urls.length);
      } catch (error) {
        if ((error as Error)?.name === 'QuotaExceededError') full = error;
        else failed += 1;
      }
    }
  };
  await Promise.all(Array.from({ length: concurrency }, worker));
  if (full) throw new Error('Not enough storage space on this device.');
  return { failed };
}

export async function removeMedia(cacheName: string, urls: string[]): Promise<void> {
  if (!canStoreMedia()) return;
  const cache = await caches.open(cacheName);
  await Promise.all(urls.map((url) => cache.delete(url)));
}
