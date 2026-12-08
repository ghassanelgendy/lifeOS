import { useEffect, useSyncExternalStore } from 'react';
import { SURAHS } from './quranData';
import { getAyahAudioUrl } from './quranApi';
import { QURAN_AUDIO_CACHE, canStoreMedia, subscribeMediaCache } from '../../../../src/lib/mediaCache';

export const TOTAL_SURAHS = SURAHS.length;
export const TOTAL_MUSHAF_AYAHS = SURAHS.reduce((sum, surah) => sum + surah.versesCount, 0);

const VERSES_BY_SURAH = new Map<number, number>(SURAHS.map((s) => [s.id, s.versesCount]));
const AYAH_URL_RE = /\/data\/([^/]+)\/(\d{3})(\d{3})\.mp3(?:$|[?#])/;

export type ReciterOfflineStatus = 'mushaf' | 'surah' | 'none';

interface ReciterEntry {
  surahs: Map<number, Set<number>>;
  completeSurahs: Set<number>;
  totalAyahs: number;
}

export interface QuranAudioIndexSnapshot {
  version: number;
  loaded: boolean;
  getSurahSavedCount: (subfolder: string, surahNumber: number) => number;
  isSurahSaved: (subfolder: string, surahNumber: number) => boolean;
  getMushafSavedCount: (subfolder: string) => number;
  isMushafSaved: (subfolder: string) => boolean;
  getStatus: (subfolder: string, surahNumber: number) => ReciterOfflineStatus;
}

const reciters = new Map<string, ReciterEntry>();
const listeners = new Set<() => void>();
const pendingRemovedDuringLoad = new Set<string>();
const inFlightVerifications = new Map<string, Promise<void>>();
const verifyMutatedSets = new Set<Set<string>>();

let loadedCachesRef: CacheStorage | null = null;
let loadPromise: Promise<void> | null = null;
let loaded = false;
let version = 0;

export function parseAyahAudioUrl(url: string): { subfolder: string; surah: number; ayah: number } | null {
  const match = AYAH_URL_RE.exec(url);
  if (!match) return null;
  const subfolder = match[1];
  const surah = Number(match[2]);
  const ayah = Number(match[3]);
  const maxVerses = VERSES_BY_SURAH.get(surah);
  if (!maxVerses || ayah < 1 || ayah > maxVerses) return null;
  return { subfolder, surah, ayah };
}

function ayahKeyFromUrl(url: string): string | null {
  const parsed = parseAyahAudioUrl(url);
  return parsed ? `${parsed.subfolder}:${parsed.surah}:${parsed.ayah}` : null;
}

function getOrCreateEntry(subfolder: string): ReciterEntry {
  let entry = reciters.get(subfolder);
  if (!entry) {
    entry = { surahs: new Map(), completeSurahs: new Set(), totalAyahs: 0 };
    reciters.set(subfolder, entry);
  }
  return entry;
}

function applyAddUrl(url: string): boolean {
  const parsed = parseAyahAudioUrl(url);
  if (!parsed) return false;
  const entry = getOrCreateEntry(parsed.subfolder);
  let ayahs = entry.surahs.get(parsed.surah);
  if (!ayahs) {
    ayahs = new Set();
    entry.surahs.set(parsed.surah, ayahs);
  }
  if (ayahs.has(parsed.ayah)) return false;
  ayahs.add(parsed.ayah);
  entry.totalAyahs += 1;
  const totalInSurah = VERSES_BY_SURAH.get(parsed.surah)!;
  if (ayahs.size >= totalInSurah) {
    entry.completeSurahs.add(parsed.surah);
  }
  return true;
}

function applyRemoveUrl(url: string): boolean {
  const parsed = parseAyahAudioUrl(url);
  if (!parsed) return false;
  const entry = reciters.get(parsed.subfolder);
  if (!entry) return false;
  const ayahs = entry.surahs.get(parsed.surah);
  if (!ayahs || !ayahs.delete(parsed.ayah)) return false;
  entry.totalAyahs = Math.max(0, entry.totalAyahs - 1);
  entry.completeSurahs.delete(parsed.surah);
  if (ayahs.size === 0) entry.surahs.delete(parsed.surah);
  if (entry.totalAyahs === 0) reciters.delete(parsed.subfolder);
  return true;
}

function getSurahSavedCount(subfolder: string, surahNumber: number): number {
  return reciters.get(subfolder)?.surahs.get(surahNumber)?.size ?? 0;
}

function isSurahSaved(subfolder: string, surahNumber: number): boolean {
  return reciters.get(subfolder)?.completeSurahs.has(surahNumber) ?? false;
}

function getMushafSavedCount(subfolder: string): number {
  return reciters.get(subfolder)?.totalAyahs ?? 0;
}

function isMushafSaved(subfolder: string): boolean {
  return (reciters.get(subfolder)?.completeSurahs.size ?? 0) >= TOTAL_SURAHS;
}

function getStatus(subfolder: string, surahNumber: number): ReciterOfflineStatus {
  const entry = reciters.get(subfolder);
  if (!entry) return 'none';
  if (entry.completeSurahs.size >= TOTAL_SURAHS) return 'mushaf';
  if (entry.completeSurahs.has(surahNumber)) return 'surah';
  return 'none';
}

function createSnapshot(): QuranAudioIndexSnapshot {
  return {
    version,
    loaded,
    getSurahSavedCount,
    isSurahSaved,
    getMushafSavedCount,
    isMushafSaved,
    getStatus,
  };
}

let snapshot: QuranAudioIndexSnapshot = createSnapshot();

function bump(): void {
  version += 1;
  snapshot = createSnapshot();
  for (const listener of listeners) listener();
}

// Keep the in-memory index synchronized incrementally on every cache put/delete.
subscribeMediaCache(QURAN_AUDIO_CACHE, (change) => {
  if (!loaded && !loadPromise) return;
  let dirty = false;
  if (change.added) {
    for (const url of change.added) {
      const k = ayahKeyFromUrl(url);
      if (k) {
        if (loadPromise) pendingRemovedDuringLoad.delete(k);
        for (const set of verifyMutatedSets) set.add(k);
      }
      if (applyAddUrl(url)) dirty = true;
    }
  }
  if (change.removed) {
    for (const url of change.removed) {
      const k = ayahKeyFromUrl(url);
      if (k) {
        if (loadPromise) pendingRemovedDuringLoad.add(k);
        for (const set of verifyMutatedSets) set.add(k);
      }
      if (applyRemoveUrl(url)) dirty = true;
    }
  }
  if (dirty) bump();
});

function syncCachesIdentity(): void {
  const current = canStoreMedia() ? caches : null;
  if ((loaded || loadPromise !== null) && loadedCachesRef !== current) {
    reciters.clear();
    pendingRemovedDuringLoad.clear();
    inFlightVerifications.clear();
    verifyMutatedSets.clear();
    loadedCachesRef = null;
    loadPromise = null;
    loaded = false;
  }
}

/**
 * Loads the offline audio index with a single pass over Cache API keys.
 * Subsequent calls reuse the in-memory index without re-scanning.
 */
export async function loadQuranAudioIndex(): Promise<QuranAudioIndexSnapshot> {
  syncCachesIdentity();
  if (!canStoreMedia()) {
    if (!loaded) {
      loaded = true;
      bump();
    }
    return snapshot;
  }
  if (loaded) return snapshot;
  if (loadPromise) {
    await loadPromise;
    return snapshot;
  }

  const targetCaches = caches;
  loadedCachesRef = targetCaches;
  pendingRemovedDuringLoad.clear();
  loadPromise = (async () => {
    try {
      const cache = await targetCaches.open(QURAN_AUDIO_CACHE);
      const keys = await cache.keys();
      if (loadedCachesRef !== targetCaches) return;
      for (const req of keys) {
        const k = ayahKeyFromUrl(req.url);
        if (k && pendingRemovedDuringLoad.has(k)) continue;
        applyAddUrl(req.url);
      }
    } catch {
      // Cache API unavailable or blocked (e.g. private browsing); leave empty index.
    } finally {
      pendingRemovedDuringLoad.clear();
      if (loadedCachesRef === targetCaches) {
        loaded = true;
        loadPromise = null;
        bump();
      }
    }
  })();

  await loadPromise;
  return snapshot;
}

/**
 * Re-verifies only the specified reciter + surah against the Cache API using `cache.match()`
 * (no polling and no full `cache.keys()` scan), reconciling cross-tab changes or browser eviction.
 */
export async function verifySurahAudioCache(subfolder: string, surahNumber: number): Promise<void> {
  syncCachesIdentity();
  if (!canStoreMedia()) return;
  const count = VERSES_BY_SURAH.get(surahNumber);
  if (!count) return;

  if (!loaded) {
    await loadQuranAudioIndex();
    return;
  }

  const verifyKey = `${subfolder}:${surahNumber}`;
  const existing = inFlightVerifications.get(verifyKey);
  if (existing) {
    await existing;
    return;
  }

  const targetCaches = caches;
  const mutatedKeys = new Set<string>();
  verifyMutatedSets.add(mutatedKeys);

  const task = (async () => {
    try {
      const cache = await targetCaches.open(QURAN_AUDIO_CACHE);
      if (loadedCachesRef !== targetCaches || typeof cache.match !== 'function') return;

      const urls = Array.from({ length: count }, (_, i) => getAyahAudioUrl(subfolder, surahNumber, i + 1));
      const results = await Promise.all(
        urls.map(async (url) => {
          try {
            const hit = await cache.match(url);
            return [url, Boolean(hit)] as const;
          } catch {
            return [url, null] as const;
          }
        }),
      );
      if (loadedCachesRef !== targetCaches) return;

      let dirty = false;
      for (const [url, present] of results) {
        if (present === null) continue;
        const k = ayahKeyFromUrl(url);
        if (k && mutatedKeys.has(k)) continue;
        if (present) {
          if (applyAddUrl(url)) dirty = true;
        } else {
          if (applyRemoveUrl(url)) dirty = true;
        }
      }
      if (dirty) bump();
    } catch {
      // Cache API unavailable or blocked; keep existing index.
    } finally {
      verifyMutatedSets.delete(mutatedKeys);
      inFlightVerifications.delete(verifyKey);
    }
  })();

  inFlightVerifications.set(verifyKey, task);
  await task;
}

export function getQuranAudioIndexSnapshot(): QuranAudioIndexSnapshot {
  syncCachesIdentity();
  return snapshot;
}

export function subscribeQuranAudioIndex(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** React hook that lazily initializes the index once and updates incrementally on cache changes. */
export function useQuranAudioIndex(): QuranAudioIndexSnapshot {
  const snap = useSyncExternalStore(subscribeQuranAudioIndex, getQuranAudioIndexSnapshot, getQuranAudioIndexSnapshot);
  useEffect(() => {
    void loadQuranAudioIndex();
  }, []);
  return snap;
}

/** Arabic badge label for a reciter's offline status on the current surah. */
export function offlineStatusLabel(status: ReciterOfflineStatus): string | null {
  if (status === 'mushaf') return 'المصحف محفوظ';
  if (status === 'surah') return 'السورة محفوظة';
  return null;
}

/** Formats a reciter option label with its offline availability in Arabic. */
export function formatReciterOptionLabel(reciterName: string, status: ReciterOfflineStatus): string {
  const badge = offlineStatusLabel(status);
  return badge ? `${reciterName} · ${badge}` : reciterName;
}

/** Test helper: clears the in-memory index so the next load scans fresh. */
export function resetQuranAudioIndex(): void {
  reciters.clear();
  pendingRemovedDuringLoad.clear();
  inFlightVerifications.clear();
  verifyMutatedSets.clear();
  loadedCachesRef = null;
  loadPromise = null;
  loaded = false;
  bump();
}
