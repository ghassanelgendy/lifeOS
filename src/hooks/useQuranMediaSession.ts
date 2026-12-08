import { useEffect, useRef } from 'react';
import { clearNowPlaying, onMediaAction, showNowPlaying, type MediaAction } from '../lib/quranMediaSession';

/** Mirrors Quran playback onto the lock screen while a session is `active` (playing or paused). */
export function useQuranMediaSession(
  active: boolean,
  info: { title: string; artist: string; playing: boolean; artwork?: string },
  handlers: Record<MediaAction, () => void>,
): void {
  const handlersRef = useRef(handlers);
  useEffect(() => {
    handlersRef.current = handlers;
  });

  useEffect(() => {
    if (!active) return;
    const unsubscribe = onMediaAction((action) => handlersRef.current[action]());
    return () => {
      unsubscribe();
      clearNowPlaying();
    };
  }, [active]);

  const { title, artist, playing, artwork } = info;
  useEffect(() => {
    if (active) showNowPlaying({ title, artist, playing, ...(artwork ? { artwork } : {}) });
  }, [active, title, artist, playing, artwork]);
}
