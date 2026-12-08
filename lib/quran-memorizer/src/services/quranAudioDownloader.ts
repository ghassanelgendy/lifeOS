import { useSyncExternalStore } from 'react';
import { Capacitor } from '@capacitor/core';
import { Network } from '@capacitor/network';
import { SURAHS } from './quranData';
import { getAyahAudioUrl } from './quranApi';
import { loadQuranAudioIndex } from './quranAudioIndex';
import {
  QURAN_AUDIO_CACHE,
  canStoreMedia,
  downloadMedia,
  isQuotaExceededError,
  removeMedia,
} from '../../../../src/lib/mediaCache';
import { isDesktopApp } from '../../../../src/lib/platform';
import { toast } from '../../../../src/components/ui/Toast';

export const AUTO_QUOTA_ERROR_MESSAGE =
  'Not enough storage space for automatic Quran audio downloads. Auto-download paused for this session.';

export interface NetworkInfoLike {
  saveData?: boolean;
  type?: string;
  effectiveType?: string;
  addEventListener?: (event: string, listener: () => void) => void;
  removeEventListener?: (event: string, listener: () => void) => void;
}

export interface NavigatorNetworkLike {
  onLine?: boolean;
  userAgent?: string;
  platform?: string;
  maxTouchPoints?: number;
  connection?: NetworkInfoLike;
  mozConnection?: NetworkInfoLike;
  webkitConnection?: NetworkInfoLike;
}

export type QuranDownloadTarget =
  | { kind: 'surah'; subfolder: string; surahNumber: number }
  | { kind: 'mushaf'; subfolder: string };

export type QuranDownloadMode = 'manual' | 'auto';

export interface QuranDownloadState {
  activeKey: string | null;
  activeTarget: QuranDownloadTarget | null;
  mode: QuranDownloadMode | null;
  saved: number;
  total: number;
  errors: Record<string, string>;
  autoQuotaExceeded: boolean;
}

interface ActiveJob {
  key: string;
  target: QuranDownloadTarget;
  subfolder: string;
  mode: QuranDownloadMode;
  controller: AbortController;
  saved: number;
  total: number;
  cleanupAutoListeners: () => void;
  promise: Promise<void>;
}

export const surahDownloadKey = (subfolder: string, surahNumber: number) => `surah:${subfolder}:${surahNumber}`;
export const mushafDownloadKey = (subfolder: string) => `mushaf:${subfolder}`;

export function targetDownloadKey(target: QuranDownloadTarget): string {
  return target.kind === 'surah'
    ? surahDownloadKey(target.subfolder, target.surahNumber)
    : mushafDownloadKey(target.subfolder);
}

export function getSurahAudioUrls(subfolder: string, surahNumber: number): string[] {
  const count = SURAHS[surahNumber - 1]?.versesCount ?? 0;
  return Array.from({ length: count }, (_, i) => getAyahAudioUrl(subfolder, surahNumber, i + 1));
}

export function getMushafAudioUrls(subfolder: string): string[] {
  return SURAHS.flatMap((s) => getSurahAudioUrls(subfolder, s.id));
}

function getConnection(nav: NavigatorNetworkLike | undefined): NetworkInfoLike | undefined {
  return nav?.connection ?? nav?.mozConnection ?? nav?.webkitConnection;
}

/** True when the navigator represents an iOS / iPadOS device (including iPadOS desktop-mode Safari). */
export function isIosDevice(
  nav: NavigatorNetworkLike | undefined = typeof navigator !== 'undefined'
    ? (navigator as unknown as NavigatorNetworkLike)
    : undefined,
): boolean {
  if (!nav) return false;
  const ua = nav.userAgent ?? '';
  if (/iPad|iPhone|iPod/i.test(ua)) return true;
  if ((nav.platform === 'MacIntel' || /Macintosh/i.test(ua)) && (nav.maxTouchPoints ?? 0) > 1) {
    return true;
  }
  return false;
}

/**
 * True on iOS Safari / iOS WebKit browsers and PWAs (non-native, non-desktop) where
 * `navigator.connection` does not exist and Wi-Fi vs cellular cannot be determined.
 */
export function isIosWebAutoDownloadUnavailable(
  nav: NavigatorNetworkLike | undefined = typeof navigator !== 'undefined'
    ? (navigator as unknown as NavigatorNetworkLike)
    : undefined,
): boolean {
  if (Capacitor.isNativePlatform() || isDesktopApp()) return false;
  return isIosDevice(nav);
}

/**
 * Synchronous web/desktop eligibility check: returns true only when Cache API is available,
 * the device is online, this is not iOS web/PWA, and the browser does not report Data Saver
 * (`saveData`) or a cellular / disconnected connection.
 * Native Capacitor platforms must use `checkCanAutoDownloadAudio()` (`@capacitor/network`).
 */
export function canAutoDownloadAudio(
  nav: NavigatorNetworkLike | undefined = typeof navigator !== 'undefined'
    ? (navigator as unknown as NavigatorNetworkLike)
    : undefined,
): boolean {
  if (!canStoreMedia()) return false;
  if (!nav) return false;
  if (nav.onLine === false) return false;
  if (isIosWebAutoDownloadUnavailable(nav)) return false;
  const conn = getConnection(nav);
  if (conn) {
    if (conn.saveData === true) return false;
    if (conn.type === 'cellular' || conn.type === 'none') return false;
  }
  return true;
}

/**
 * Full async eligibility check across all platforms:
 * - Native Capacitor (iOS/Android): uses `@capacitor/network` and allows ONLY `connectionType === 'wifi'`.
 * - iOS web/PWA: always `false` (network type cannot be known).
 * - Desktop browsers & desktop app (Tauri) & non-iOS browsers: delegates to `canAutoDownloadAudio`.
 */
export async function checkCanAutoDownloadAudio(
  nav?: NavigatorNetworkLike,
): Promise<boolean> {
  if (!canStoreMedia()) return false;
  if (Capacitor.isNativePlatform()) {
    try {
      const status = await Network.getStatus();
      return Boolean(status.connected && status.connectionType === 'wifi');
    } catch {
      return false;
    }
  }
  return canAutoDownloadAudio(nav);
}

const listeners = new Set<() => void>();
let activeJob: ActiveJob | null = null;
let pendingManual: { seq: number; key: string } | null = null;
let requestSeq = 0;
let autoQuotaExceeded = false;
let quotaNoticeShown = false;
const errors = new Map<string, string>();
const suppressedAutoSurahs = new Set<string>();
const suppressedAutoReciters = new Set<string>();

const isLiveJob = (job: ActiveJob | null): job is ActiveJob =>
  job !== null && !job.controller.signal.aborted;

const isManualActive = () =>
  pendingManual !== null || (isLiveJob(activeJob) && activeJob.mode === 'manual');

function isAutoSuppressed(subfolder: string, surahNumber: number): boolean {
  return suppressedAutoReciters.has(subfolder) || suppressedAutoSurahs.has(surahDownloadKey(subfolder, surahNumber));
}

function clearSuppressionForTarget(target: QuranDownloadTarget): void {
  if (target.kind === 'surah') {
    suppressedAutoSurahs.delete(surahDownloadKey(target.subfolder, target.surahNumber));
  } else {
    suppressedAutoReciters.delete(target.subfolder);
    const prefix = `surah:${target.subfolder}:`;
    for (const key of suppressedAutoSurahs) {
      if (key.startsWith(prefix)) suppressedAutoSurahs.delete(key);
    }
  }
}

function buildState(): QuranDownloadState {
  const live = isLiveJob(activeJob) ? activeJob : null;
  return {
    activeKey: live?.key ?? null,
    activeTarget: live?.target ?? null,
    mode: live?.mode ?? null,
    saved: live?.saved ?? 0,
    total: live?.total ?? 0,
    errors: Object.fromEntries(errors),
    autoQuotaExceeded,
  };
}

let stateSnapshot: QuranDownloadState = buildState();

function emit(): void {
  stateSnapshot = buildState();
  for (const listener of listeners) listener();
}

export function getQuranDownloadState(): QuranDownloadState {
  return stateSnapshot;
}

export function subscribeQuranDownloadState(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useQuranDownloadState(): QuranDownloadState {
  return useSyncExternalStore(subscribeQuranDownloadState, getQuranDownloadState, getQuranDownloadState);
}

function attachAutoNetworkWatchers(controller: AbortController): {
  ready: Promise<void> | null;
  cleanup: () => void;
} {
  let disposed = false;
  let nativeHandle: { remove: () => Promise<void> } | null = null;
  const win = typeof window !== 'undefined' ? window : undefined;

  const abortNow = () => {
    if (!controller.signal.aborted) {
      controller.abort();
      emit();
    }
  };

  if (Capacitor.isNativePlatform()) {
    win?.addEventListener?.('offline', abortNow);
    const ready = Network.addListener('networkStatusChange', (status) => {
      if (!status.connected || status.connectionType !== 'wifi') {
        abortNow();
      }
    })
      .then((handle) => {
        if (disposed || controller.signal.aborted) {
          void handle.remove().catch(() => {});
        } else {
          nativeHandle = handle;
        }
      })
      .catch(() => {
        // If we cannot watch network changes on native, fail closed.
        abortNow();
      });

    return {
      ready,
      cleanup: () => {
        disposed = true;
        win?.removeEventListener?.('offline', abortNow);
        if (nativeHandle) {
          const h = nativeHandle;
          nativeHandle = null;
          void h.remove().catch(() => {});
        }
      },
    };
  }

  const abortIfIneligible = () => {
    if (!canAutoDownloadAudio()) abortNow();
  };
  const nav = typeof navigator !== 'undefined' ? (navigator as unknown as NavigatorNetworkLike) : undefined;
  const conn = getConnection(nav);

  win?.addEventListener?.('offline', abortIfIneligible);
  conn?.addEventListener?.('change', abortIfIneligible);

  return {
    ready: null,
    cleanup: () => {
      disposed = true;
      win?.removeEventListener?.('offline', abortIfIneligible);
      conn?.removeEventListener?.('change', abortIfIneligible);
    },
  };
}

function launchJob(target: QuranDownloadTarget, mode: QuranDownloadMode): Promise<void> {
  const key = targetDownloadKey(target);
  const urls = target.kind === 'surah'
    ? getSurahAudioUrls(target.subfolder, target.surahNumber)
    : getMushafAudioUrls(target.subfolder);

  if (mode === 'manual') errors.delete(key);

  const controller = new AbortController();
  const watchers = mode === 'auto' ? attachAutoNetworkWatchers(controller) : { ready: null, cleanup: () => {} };

  const job: ActiveJob = {
    key,
    target,
    subfolder: target.subfolder,
    mode,
    controller,
    saved: 0,
    total: urls.length,
    cleanupAutoListeners: watchers.cleanup,
    promise: Promise.resolve(),
  };

  job.promise = (async () => {
    try {
      if (watchers.ready) {
        await watchers.ready;
        if (controller.signal.aborted) return;
        if (job.mode === 'auto' && !(await checkCanAutoDownloadAudio())) {
          controller.abort();
          return;
        }
      }
      if (controller.signal.aborted) return;

      const { failed } = await downloadMedia(QURAN_AUDIO_CACHE, urls, {
        signal: controller.signal,
        concurrency: job.mode === 'auto' ? 2 : 4,
        onProgress: (saved) => {
          if (controller.signal.aborted || activeJob !== job) return;
          job.saved = saved;
          emit();
        },
      });
      if (!controller.signal.aborted && job.mode === 'manual' && failed > 0) {
        errors.set(key, `${failed} files failed`);
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        if (job.mode === 'manual') {
          errors.set(key, (error as Error)?.message || 'Download failed');
        } else if (isQuotaExceededError(error)) {
          autoQuotaExceeded = true;
          if (!quotaNoticeShown) {
            quotaNoticeShown = true;
            if (typeof window !== 'undefined') {
              toast.error(AUTO_QUOTA_ERROR_MESSAGE);
            }
          }
        }
      }
    } finally {
      job.cleanupAutoListeners();
      if (activeJob === job) {
        activeJob = null;
        emit();
      }
    }
  })();

  activeJob = job;
  emit();
  return job.promise;
}

/**
 * Starts a manual download for a surah or the whole Mushaf.
 * - If the exact same target is already live, adopts an auto-download into manual mode without duplicating.
 * - If another manual download is already running or pending, refuses to silently replace it.
 * - If an auto-download or an already-aborted job is draining, waits for it to stop and starts cleanly.
 */
export async function startManualDownload(target: QuranDownloadTarget): Promise<void> {
  if (!canStoreMedia()) return;
  const key = targetDownloadKey(target);

  if (isLiveJob(activeJob) && activeJob.key === key) {
    clearSuppressionForTarget(target);
    requestSeq += 1;
    if (activeJob.mode === 'auto') {
      activeJob.cleanupAutoListeners();
      activeJob.cleanupAutoListeners = () => {};
      activeJob.mode = 'manual';
      errors.delete(key);
      emit();
    }
    return activeJob.promise;
  }

  // Never silently abort/replace another running or pending manual download.
  if (isManualActive()) return;

  clearSuppressionForTarget(target);

  const mySeq = ++requestSeq;
  pendingManual = { seq: mySeq, key };
  try {
    while (activeJob !== null) {
      const prev = activeJob;
      if (isLiveJob(prev) && prev.mode === 'manual') return;
      if (!prev.controller.signal.aborted) {
        prev.controller.abort();
        emit();
      }
      await prev.promise.catch(() => {});
      if (mySeq !== requestSeq) return;
    }
    if (mySeq !== requestSeq) return;
    const jobPromise = launchJob(target, 'manual');
    if (pendingManual?.seq === mySeq) pendingManual = null;
    await jobPromise;
  } finally {
    if (pendingManual?.seq === mySeq) pendingManual = null;
  }
}

/**
 * Starts a background download for a single surah (never the whole Mushaf).
 * Skips when offline, non-Wi-Fi on native, iOS web/PWA, saveData, cellular, already cached,
 * suppressed for this session (stopped/deleted), quota-paused, or when a manual download is active.
 */
export async function startAutoDownloadSurah(subfolder: string, surahNumber: number): Promise<void> {
  if (autoQuotaExceeded) return;
  if (surahNumber < 1 || surahNumber > SURAHS.length) return;
  if (isManualActive()) return;

  const key = surahDownloadKey(subfolder, surahNumber);
  if (isAutoSuppressed(subfolder, surahNumber)) return;

  if (isLiveJob(activeJob) && activeJob.key === key) {
    // Supersede any earlier queued auto-download (e.g. A -> B -> A while B is awaiting).
    requestSeq += 1;
    return;
  }

  const mySeq = ++requestSeq;
  if (!(await checkCanAutoDownloadAudio())) return;
  if (mySeq !== requestSeq || autoQuotaExceeded || isManualActive()) return;
  if (isAutoSuppressed(subfolder, surahNumber)) return;

  const snap = await loadQuranAudioIndex();
  if (mySeq !== requestSeq || autoQuotaExceeded || isManualActive()) return;
  if (isAutoSuppressed(subfolder, surahNumber)) return;
  if (snap.isSurahSaved(subfolder, surahNumber)) return;

  while (activeJob !== null) {
    if (isLiveJob(activeJob) && activeJob.key === key) return;
    if (isLiveJob(activeJob) && activeJob.mode === 'manual') return;
    const prev = activeJob;
    if (!prev.controller.signal.aborted) {
      prev.controller.abort();
      emit();
    }
    await prev.promise.catch(() => {});
    if (mySeq !== requestSeq || autoQuotaExceeded || isManualActive()) return;
  }

  if (mySeq !== requestSeq || autoQuotaExceeded || isManualActive()) return;
  if (isAutoSuppressed(subfolder, surahNumber)) return;
  if (!(await checkCanAutoDownloadAudio())) return;
  if (mySeq !== requestSeq || autoQuotaExceeded || isManualActive() || activeJob !== null) return;

  await launchJob({ kind: 'surah', subfolder, surahNumber }, 'auto');
}

/** Cancels the currently running download if it matches `key`, suppressing auto-re-download for this session. */
export function cancelDownload(key: string): void {
  if (key.startsWith('surah:')) {
    suppressedAutoSurahs.add(key);
  } else if (key.startsWith('mushaf:')) {
    suppressedAutoReciters.add(key.slice('mushaf:'.length));
  }

  if (pendingManual?.key === key) {
    requestSeq += 1;
  }
  if (isLiveJob(activeJob) && activeJob.key === key) {
    requestSeq += 1;
    activeJob.controller.abort();
    emit();
  }
}

/** Cancels any running or queued background auto-download without touching manual downloads. */
export function cancelAutoDownload(): void {
  if (!pendingManual) requestSeq += 1;
  if (isLiveJob(activeJob) && activeJob.mode === 'auto') {
    activeJob.controller.abort();
    emit();
  }
}

/**
 * Removes cached audio for a surah or whole Mushaf, stopping any overlapping active download first
 * (including a reciter's whole-mushaf job when deleting one of its surahs) and suppressing
 * automatic re-download for this session.
 */
export async function removeDownloadedAudio(target: QuranDownloadTarget): Promise<void> {
  if (!canStoreMedia()) return;
  const key = targetDownloadKey(target);
  errors.delete(key);

  if (target.kind === 'surah') {
    suppressedAutoSurahs.add(key);
  } else {
    suppressedAutoReciters.add(target.subfolder);
  }

  const mushafKey = mushafDownloadKey(target.subfolder);
  const overlapsKey = (jobKey: string, jobSubfolder: string) =>
    jobKey === key ||
    (target.kind === 'mushaf' && jobSubfolder === target.subfolder) ||
    (target.kind === 'surah' && jobKey === mushafKey);

  if (
    pendingManual &&
    (pendingManual.key === key ||
      pendingManual.key === mushafKey ||
      (target.kind === 'mushaf' && pendingManual.key.startsWith(`surah:${target.subfolder}:`)))
  ) {
    requestSeq += 1;
  }

  if (activeJob && overlapsKey(activeJob.key, activeJob.subfolder)) {
    requestSeq += 1;
    const prev = activeJob;
    if (!prev.controller.signal.aborted) {
      prev.controller.abort();
      emit();
    }
    await prev.promise.catch(() => {});
  }

  const urls = target.kind === 'surah'
    ? getSurahAudioUrls(target.subfolder, target.surahNumber)
    : getMushafAudioUrls(target.subfolder);
  await removeMedia(QURAN_AUDIO_CACHE, urls);
  emit();
}

/** Test helper: aborts any active job and resets coordinator state. */
export function resetQuranAudioDownloader(): void {
  requestSeq += 1;
  pendingManual = null;
  autoQuotaExceeded = false;
  quotaNoticeShown = false;
  if (activeJob) {
    activeJob.cleanupAutoListeners();
    activeJob.controller.abort();
    activeJob = null;
  }
  errors.clear();
  suppressedAutoSurahs.clear();
  suppressedAutoReciters.clear();
  emit();
}
