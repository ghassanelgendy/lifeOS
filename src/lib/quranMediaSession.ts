/**
 * Lock screen and notification controls for Quran playback. Browsers and iOS use the Media Session
 * API; the Android WebView has none, so the APK runs a native media service
 * (android/.../MediaPlaybackService.java) and receives its button presses as `mediaAction` events.
 */
import { isAndroidNative } from './androidAuth';
import { LifeOSAndroidBridge } from './androidNativeSession';

export type MediaAction = 'play' | 'pause' | 'next' | 'previous' | 'stop';

export interface NowPlaying {
  title: string;
  artist: string;
  playing: boolean;
  /** Optional PNG data URL (`data:image/png;base64,...`) for lock screen / notification artwork. */
  artwork?: string;
}

const WEB_ACTIONS = { play: 'play', pause: 'pause', nexttrack: 'next', previoustrack: 'previous', stop: 'stop' } as const;
const PNG_DATA_URL_PREFIX = 'data:image/png;base64,';
let lastAndroidArtwork: string | undefined;

// An APK built before the media service rejects these calls; playback itself is unaffected.
const ignore = () => undefined;

export function showNowPlaying(info: NowPlaying): void {
  if (isAndroidNative()) {
    const payload: { title: string; artist: string; playing: boolean; artworkBase64?: string } = {
      title: info.title,
      artist: info.artist,
      playing: info.playing,
    };
    if (info.artwork && info.artwork !== lastAndroidArtwork && info.artwork.startsWith(PNG_DATA_URL_PREFIX)) {
      payload.artworkBase64 = info.artwork.slice(PNG_DATA_URL_PREFIX.length);
      lastAndroidArtwork = info.artwork;
    }
    void Promise.resolve(LifeOSAndroidBridge.updateMediaPlayback(payload)).catch(ignore);
    return;
  }
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
  if (typeof MediaMetadata !== 'undefined') {
    const artwork: MediaImage[] | undefined = info.artwork
      ? [{ src: info.artwork, sizes: '512x512', type: 'image/png' }]
      : undefined;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: info.title,
      artist: info.artist,
      album: 'lifeOS',
      ...(artwork ? { artwork } : {}),
    });
  }
  navigator.mediaSession.playbackState = info.playing ? 'playing' : 'paused';
}

export function clearNowPlaying(): void {
  lastAndroidArtwork = undefined;
  if (isAndroidNative()) {
    void Promise.resolve(LifeOSAndroidBridge.stopMediaPlayback()).catch(ignore);
    return;
  }
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
  navigator.mediaSession.metadata = null;
  navigator.mediaSession.playbackState = 'none';
}

/** Subscribes to the system's playback buttons; returns the unsubscribe function. */
export function onMediaAction(handler: (action: MediaAction) => void): () => void {
  if (isAndroidNative()) {
    const listener = Promise.resolve(
      LifeOSAndroidBridge.addListener('mediaAction', (event) => handler(event.action)),
    );
    return () => void listener.then((l) => l?.remove()).catch(ignore);
  }
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return ignore;
  const set = (name: string, callback: (() => void) | null) => {
    try {
      navigator.mediaSession.setActionHandler(name as MediaSessionAction, callback);
    } catch {
      // this browser doesn't know the action
    }
  };
  Object.entries(WEB_ACTIONS).forEach(([name, action]) => set(name, () => handler(action)));
  return () => Object.keys(WEB_ACTIONS).forEach((name) => set(name, null));
}
