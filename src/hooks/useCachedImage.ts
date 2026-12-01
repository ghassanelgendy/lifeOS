import { useEffect, useState } from 'react';
import { EXERCISE_DEMO_CACHE, cachedBlob, canStoreMedia, downloadMedia } from '../lib/mediaCache';

const DEMO_HOST = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/';

/**
 * The address to show an exercise demo from. A demo seen once is saved and read from the
 * device afterwards. Other addresses (a user's own photos) pass through unchanged.
 */
export function useCachedImage(url: string | undefined): string | undefined {
  const cacheable = !!url?.startsWith(DEMO_HOST) && canStoreMedia();
  const [resolved, setResolved] = useState<{ url: string; src: string } | null>(null);

  useEffect(() => {
    if (!url || !cacheable) return;
    let objectUrl: string | undefined;
    let cancelled = false;
    void (async () => {
      let blob = await cachedBlob(EXERCISE_DEMO_CACHE, url);
      if (!blob) {
        await downloadMedia(EXERCISE_DEMO_CACHE, [url]).catch(() => {});
        blob = await cachedBlob(EXERCISE_DEMO_CACHE, url);
      }
      if (cancelled) return;
      objectUrl = blob ? URL.createObjectURL(blob) : undefined;
      setResolved({ url, src: objectUrl ?? url });
    })();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url, cacheable]);

  if (!cacheable) return url;
  return resolved && resolved.url === url ? resolved.src : undefined;
}
