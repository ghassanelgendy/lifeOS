import { useCallback, useEffect, useRef, useState } from 'react';
import { canStoreMedia, countCached, downloadMedia, removeMedia } from '../lib/mediaCache';

/** Download state for one set of files kept offline. */
export function useMediaDownload(cacheName: string, urls: string[]) {
  const signature = `${cacheName}|${urls.length}|${urls[0] ?? ''}|${urls.at(-1) ?? ''}`;
  const [state, setState] = useState({ signature: '', saved: 0, busy: false, error: '' });
  const controller = useRef<AbortController | null>(null);
  const urlsRef = useRef(urls);
  urlsRef.current = urls;

  const refresh = useCallback(async (error = '') => {
    const saved = await countCached(cacheName, urlsRef.current).catch(() => 0);
    setState({ signature, saved, busy: false, error });
  }, [cacheName, signature]);

  useEffect(() => {
    void refresh();
    // Leaving this set of files stops its download; saved files are kept.
    return () => controller.current?.abort();
  }, [refresh]);

  const start = async () => {
    const abort = new AbortController();
    controller.current = abort;
    setState((s) => ({ ...s, signature, busy: true, error: '' }));
    try {
      const { failed } = await downloadMedia(cacheName, urlsRef.current, {
        signal: abort.signal,
        onProgress: (saved) => !abort.signal.aborted && setState({ signature, saved, busy: true, error: '' }),
      });
      if (!abort.signal.aborted) await refresh(failed > 0 ? `${failed} files failed` : '');
    } catch (error) {
      await refresh((error as Error).message);
    }
  };

  const current = state.signature === signature;
  return {
    supported: canStoreMedia(),
    saved: current ? state.saved : 0,
    total: urls.length,
    busy: current && state.busy,
    error: current ? state.error : '',
    start,
    cancel: () => {
      controller.current?.abort();
      void refresh();
    },
    remove: async () => {
      await removeMedia(cacheName, urlsRef.current);
      await refresh();
    },
  };
}
