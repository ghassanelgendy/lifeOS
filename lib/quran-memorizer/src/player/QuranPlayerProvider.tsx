import React, {
  Suspense,
  createContext,
  lazy,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import type { Reciter, RepeatSettings, SurahMeta } from '../types/quran';
import { RECITERS, SURAHS } from '../services/quranData';
import { useQuranAudio } from '../hooks/useQuranAudio';
import { useBackLayer } from '../../../../src/lib/backStack';
import { useQuranMediaSession } from '../../../../src/hooks/useQuranMediaSession';
import { useUIStore } from '../../../../src/stores/useUIStore';
import { renderQuranArtworkDataUrl } from '../../../../src/lib/quranArtwork';
import { isAndroidNative } from '../../../../src/lib/androidAuth';
import { cancelAutoDownload, startAutoDownloadSurah } from '../services/quranAudioDownloader';

export const QURAN_LAST_POSITION_KEY = 'quran_last_position_v1';
export const QURAN_SETTINGS_KEY = 'quran_audio_settings_v1';
/** How long a paused playback session is kept before ending automatically. */
export const PAUSE_EXPIRY_MS = 20 * 60 * 1000;

export type QuranTab = 'reader' | 'recitation' | 'khatmah' | 'revision' | 'mutashabihat';

export interface QuranLastPosition {
  activeTab?: QuranTab;
  selectedSurah?: number;
  startAyah?: number;
  endAyah?: number;
  currentAyahIndex?: number;
}

export interface QuranDeepLinkDetail {
  page?: number;
  surah?: number;
  ayah?: number;
  mode?: string;
}

export interface PendingReaderPage {
  page: number;
  seq: number;
  ignoreAyahKey?: string;
}

export function readQuranLastPosition(): QuranLastPosition {
  try {
    const saved = localStorage.getItem(QURAN_LAST_POSITION_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed === 'object') return parsed as QuranLastPosition;
    }
  } catch {}
  return {};
}

/** Read-merge-writes only the given fields into `quran_last_position_v1`. */
export function mergeQuranLastPosition(patch: Partial<QuranLastPosition>): void {
  try {
    const prev = readQuranLastPosition();
    localStorage.setItem(QURAN_LAST_POSITION_KEY, JSON.stringify({ ...prev, ...patch }));
  } catch {}
}

// Provider and audio hook load eagerly (first play must stay inside the user gesture);
// only the player sheet is split into a lazy chunk.
const LazyQuranPlayerSheet = lazy(() =>
  import('../components/QuranPlayerSheet').then((m) => ({ default: m.QuranPlayerSheet })),
);

type QuranAudioController = ReturnType<typeof useQuranAudio>;

export interface QuranPlayerContextValue {
  selectedSurah: number;
  setSelectedSurah: React.Dispatch<React.SetStateAction<number>>;
  handleSurahChange: (surahNum: number) => void;
  surahMeta: SurahMeta;
  startAyah: number;
  endAyah: number;
  setStartAyah: React.Dispatch<React.SetStateAction<number>>;
  setEndAyah: React.Dispatch<React.SetStateAction<number>>;
  handleChangeRange: (start: number, end: number) => void;
  reciter: Reciter;
  setReciter: React.Dispatch<React.SetStateAction<Reciter>>;
  repeatSettings: RepeatSettings;
  setRepeatSettings: React.Dispatch<React.SetStateAction<RepeatSettings>>;
  audio: QuranAudioController;
  sessionActive: boolean;
  isPlaying: boolean;
  rangeProgress: number;
  playerSheetOpen: boolean;
  setPlayerSheetOpen: React.Dispatch<React.SetStateAction<boolean>>;
  openPlayerSheet: () => void;
  closePlayerSheet: () => void;
  applyDeepLink: (detail: QuranDeepLinkDetail) => void;
  requestReaderPage: (page: number, ignoreAyahKey?: string) => void;
  peekPendingReaderPage: () => PendingReaderPage | null;
  clearPendingReaderPage: (seq: number) => void;
  hasPlaybackMovedSinceReader: () => boolean;
  markReaderSyncedPlayback: () => void;
}

const QuranPlayerContext = createContext<QuranPlayerContextValue | null>(null);
const QuranSessionActiveContext = createContext<boolean>(false);

export function useQuranPlayer(): QuranPlayerContextValue {
  const ctx = useContext(QuranPlayerContext);
  if (!ctx) {
    throw new Error('useQuranPlayer must be used within a QuranPlayerProvider');
  }
  return ctx;
}

export function useOptionalQuranPlayer(): QuranPlayerContextValue | null {
  return useContext(QuranPlayerContext);
}

/** Subscribes only to whether a Quran playback session exists (avoids re-renders per ayah). */
export function useQuranSessionActive(): boolean {
  return useContext(QuranSessionActiveContext);
}

const DEFAULT_REPEAT_SETTINGS: RepeatSettings = {
  verseRepeats: 1,
  rangeRepeats: 1,
  delaySeconds: 0,
  autoAdvance: true,
  blindMode: false,
};

const surahIdForPage = (page: number): number | undefined => {
  const found = SURAHS.find((s, idx) => {
    const nextS = SURAHS[idx + 1];
    const pageEnd = nextS ? nextS.pageStart - 1 : 604;
    return s.pageStart <= page && page <= pageEnd;
  });
  return found?.id;
};

export const QuranPlayerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [selectedSurah, setSelectedSurah] = useState<number>(() => {
    const parsed = readQuranLastPosition();
    return typeof parsed.selectedSurah === 'number' ? parsed.selectedSurah : 1;
  });

  const [startAyah, setStartAyah] = useState<number>(() => {
    const parsed = readQuranLastPosition();
    return typeof parsed.startAyah === 'number' ? parsed.startAyah : 1;
  });

  const [endAyah, setEndAyah] = useState<number>(() => {
    const parsed = readQuranLastPosition();
    if (typeof parsed.endAyah === 'number') return parsed.endAyah;
    const surahId = typeof parsed.selectedSurah === 'number' ? parsed.selectedSurah : 1;
    return SURAHS.find((s) => s.id === surahId)?.versesCount ?? 7;
  });

  const [savedAyahIndex] = useState<number>(() => {
    const parsed = readQuranLastPosition();
    return typeof parsed.currentAyahIndex === 'number' ? parsed.currentAyahIndex : 1;
  });

  const [reciter, setReciter] = useState<Reciter>(() => {
    try {
      const saved = localStorage.getItem(QURAN_SETTINGS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.reciterId) {
          const found = RECITERS.find((r) => r.id === parsed.reciterId);
          if (found) return found;
        }
      }
    } catch {}
    return RECITERS[0];
  });

  const [repeatSettings, setRepeatSettings] = useState<RepeatSettings>(() => {
    try {
      const saved = localStorage.getItem(QURAN_SETTINGS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.repeatSettings) return parsed.repeatSettings;
      }
    } catch {}
    return DEFAULT_REPEAT_SETTINGS;
  });

  const [playerSheetOpen, setPlayerSheetOpen] = useState(false);

  // Android system back closes the player sheet from any route.
  useBackLayer(playerSheetOpen, () => setPlayerSheetOpen(false));

  // Persist audio & repeat settings whenever changed.
  useEffect(() => {
    try {
      localStorage.setItem(
        QURAN_SETTINGS_KEY,
        JSON.stringify({
          reciterId: reciter.id,
          repeatSettings,
        }),
      );
    } catch {}
  }, [reciter, repeatSettings]);

  const handleSurahChange = useCallback((surahNum: number) => {
    setSelectedSurah(surahNum);
    setStartAyah(1);
    const meta = SURAHS.find((s) => s.id === surahNum);
    setEndAyah(meta ? meta.versesCount : 7);
  }, []);

  const handleChangeRange = useCallback((start: number, end: number) => {
    setStartAyah(start);
    setEndAyah(end);
  }, []);

  const selectedSurahRef = useRef(selectedSurah);
  selectedSurahRef.current = selectedSurah;

  const audio = useQuranAudio({
    reciter,
    surahNumber: selectedSurah,
    startAyah,
    endAyah,
    initialAyahIndex: savedAyahIndex,
    repeatSettings,
    onRangeEnd: () => {
      const meta = SURAHS.find((s) => s.id === selectedSurah);
      if (!repeatSettings.continueToNextSurah || endAyah !== meta?.versesCount || selectedSurah >= 114) {
        return false;
      }
      handleSurahChange(selectedSurah + 1);
      return true;
    },
  });

  const surahMeta = useMemo(
    () => SURAHS.find((s) => s.id === selectedSurah) ?? SURAHS[0],
    [selectedSurah],
  );

  const quranAutoDownloadAudio = useUIStore((s) => s.quranAutoDownloadAudio);

  // When auto-download is enabled, playing a surah saves only that surah in the background.
  useEffect(() => {
    if (!quranAutoDownloadAudio) {
      cancelAutoDownload();
      return;
    }
    if (!audio.isPlaying) return;
    void startAutoDownloadSurah(reciter.subfolder, selectedSurah);
  }, [quranAutoDownloadAudio, audio.isPlaying, reciter.subfolder, selectedSurah]);

  const [mediaArtwork, setMediaArtwork] = useState<string | undefined>(undefined);
  useEffect(() => {
    if (!audio.sessionActive) {
      setMediaArtwork(undefined);
      return;
    }
    let cancelled = false;
    void renderQuranArtworkDataUrl({
      surahNumber: selectedSurah,
      surahName: surahMeta.name,
      reciterId: reciter.id,
      reciterName: reciter.name,
      size: isAndroidNative() ? 256 : 512,
    }).then((url) => {
      if (!cancelled) setMediaArtwork(url ?? undefined);
    });
    return () => {
      cancelled = true;
    };
  }, [audio.sessionActive, selectedSurah, surahMeta.name, reciter.id, reciter.name]);

  // Lock-screen & notification controls follow the persistent session from any route.
  useQuranMediaSession(
    audio.sessionActive,
    {
      title: `سورة ${surahMeta.name} · آية ${audio.currentAyahIndex}`,
      artist: reciter.name,
      playing: audio.isPlaying,
      artwork: mediaArtwork,
    },
    {
      play: audio.play,
      pause: audio.pause,
      next: audio.nextAyah,
      previous: audio.prevAyah,
      stop: audio.stop,
    },
  );

  // Persist only the selection fields; activeTab is written independently by QuranMemorizerMain.
  useEffect(() => {
    mergeQuranLastPosition({
      selectedSurah,
      startAyah,
      endAyah,
      currentAyahIndex: audio.currentAyahIndex,
    });
  }, [selectedSurah, startAyah, endAyah, audio.currentAyahIndex]);

  // Keep a paused session for 20 minutes, then end it without resetting currentAyahIndex.
  // One timeout plus a visibilitychange deadline check handles throttled background timers with no intervals.
  const pauseDeadlineRef = useRef(0);
  const endSessionRef = useRef(audio.endSession);
  endSessionRef.current = audio.endSession;

  useEffect(() => {
    if (!(audio.sessionActive && !audio.isPlaying)) {
      pauseDeadlineRef.current = 0;
      return;
    }

    pauseDeadlineRef.current = Date.now() + PAUSE_EXPIRY_MS;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const checkExpiry = () => {
      const deadline = pauseDeadlineRef.current;
      if (!deadline) return;
      const remaining = deadline - Date.now();
      if (remaining <= 0) {
        pauseDeadlineRef.current = 0;
        if (timer) clearTimeout(timer);
        timer = null;
        endSessionRef.current();
      } else {
        if (timer) clearTimeout(timer);
        timer = setTimeout(checkExpiry, remaining);
      }
    };

    timer = setTimeout(checkExpiry, PAUSE_EXPIRY_MS);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkExpiry();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      if (timer) clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [audio.sessionActive, audio.isPlaying]);

  const selectAyahRef = useRef(audio.selectAyah);
  selectAyahRef.current = audio.selectAyah;
  const audioSessionActiveRef = useRef(audio.sessionActive);
  audioSessionActiveRef.current = audio.sessionActive;
  const currentAyahIndexRef = useRef(audio.currentAyahIndex);
  currentAyahIndexRef.current = audio.currentAyahIndex;

  // One-shot explicit page request (Khatmah open-reader, deep links) that wins on reader mount.
  const pendingPageRef = useRef<PendingReaderPage | null>(null);
  const pendingPageSeqRef = useRef(0);

  const requestReaderPage = useCallback((page: number, ignoreAyahKey?: string) => {
    if (!Number.isFinite(page)) return;
    const clamped = Math.min(604, Math.max(1, Math.trunc(page)));
    pendingPageSeqRef.current += 1;
    pendingPageRef.current = { page: clamped, seq: pendingPageSeqRef.current, ignoreAyahKey };
    try {
      localStorage.setItem('quran_active_page_v1', clamped.toString());
    } catch {}
    window.dispatchEvent(new Event('quran_active_page_updated'));
  }, []);

  const peekPendingReaderPage = useCallback((): PendingReaderPage | null => pendingPageRef.current, []);

  const clearPendingReaderPage = useCallback((seq: number) => {
    if (pendingPageRef.current?.seq === seq) {
      pendingPageRef.current = null;
    }
  }, []);

  // Track whether playback moved while QuranReaderView was unmounted.
  const playbackEpochRef = useRef(0);
  const readerSeenEpochRef = useRef(0);
  const prevPlaybackKeyRef = useRef<string | null>(null);
  const playbackKey = audio.sessionActive ? `${selectedSurah}:${audio.currentAyahIndex}` : null;
  if (playbackKey !== prevPlaybackKeyRef.current) {
    prevPlaybackKeyRef.current = playbackKey;
    if (playbackKey !== null) {
      playbackEpochRef.current += 1;
    }
  }

  const hasPlaybackMovedSinceReader = useCallback(
    () => audioSessionActiveRef.current && playbackEpochRef.current !== readerSeenEpochRef.current,
    [],
  );

  const markReaderSyncedPlayback = useCallback(() => {
    readerSeenEpochRef.current = playbackEpochRef.current;
  }, []);

  const applyDeepLink = useCallback((detail: QuranDeepLinkDetail) => {
    let targetPage = detail.page;
    let targetSurah = detail.surah;
    let targetAyah = detail.ayah;
    const targetMode = detail.mode;

    if (targetMode === 'memorization') {
      try {
        const mSaved = localStorage.getItem('quran_memorization_marker_v1');
        const marker = mSaved ? JSON.parse(mSaved) : null;
        const pSaved = localStorage.getItem('quran_khatmah_plan_v1');
        const plan = pSaved ? JSON.parse(pSaved) : null;
        targetPage = targetPage || marker?.page || plan?.currentPage || 575;
        targetSurah = targetSurah || marker?.surahNumber;
        targetAyah = targetAyah || marker?.ayahNumber || 1;
      } catch {}
    } else if (targetMode === 'reading') {
      try {
        const rSaved = localStorage.getItem('quran_reading_marker_v1');
        const marker = rSaved ? JSON.parse(rSaved) : null;
        const wSaved = localStorage.getItem('quran_reading_wird_v1');
        const wird = wSaved ? JSON.parse(wSaved) : null;
        targetPage = targetPage || marker?.page || wird?.currentPage || 1;
        targetSurah = targetSurah || marker?.surahNumber;
        targetAyah = targetAyah || marker?.ayahNumber || 1;
      } catch {}
    }

    if (targetPage && !targetSurah) {
      targetSurah = surahIdForPage(targetPage);
    }

    const resolvedSurah = targetSurah || selectedSurahRef.current;
    const resolvedMeta = SURAHS.find((s) => s.id === resolvedSurah);

    if (targetSurah) {
      setSelectedSurah(targetSurah);
      if (!targetAyah && targetSurah !== selectedSurahRef.current) {
        setStartAyah(1);
        setEndAyah(resolvedMeta?.versesCount ?? 7);
      }
    }

    if (targetAyah) {
      selectAyahRef.current(targetAyah);
      setStartAyah(targetAyah);
      setEndAyah(Math.min(targetAyah + 4, resolvedMeta?.versesCount || 7));
    }

    if (targetPage) {
      const resolvedAyah =
        targetAyah ||
        (targetSurah && targetSurah !== selectedSurahRef.current ? 1 : currentAyahIndexRef.current);
      requestReaderPage(targetPage, `${resolvedSurah}:${resolvedAyah}`);
    } else if (targetSurah || targetAyah) {
      window.dispatchEvent(new Event('quran_active_page_updated'));
    }
  }, [requestReaderPage]);

  // Always listen for lifeos:openQuran (deep links fire before /quran mounts).
  useEffect(() => {
    const handleOpenQuran = (e: Event) => {
      const detail = (e as CustomEvent<QuranDeepLinkDetail | undefined>).detail;
      if (!detail) return;
      applyDeepLink(detail);
    };
    window.addEventListener('lifeos:openQuran', handleOpenQuran);
    return () => window.removeEventListener('lifeos:openQuran', handleOpenQuran);
  }, [applyDeepLink]);

  const openPlayerSheet = useCallback(() => setPlayerSheetOpen(true), []);
  const closePlayerSheet = useCallback(() => setPlayerSheetOpen(false), []);

  const rangeProgress = audio.sessionActive
    ? (audio.currentAyahIndex - startAyah + 1) / Math.max(1, endAyah - startAyah + 1)
    : 0;

  const value = useMemo<QuranPlayerContextValue>(
    () => ({
      selectedSurah,
      setSelectedSurah,
      handleSurahChange,
      surahMeta,
      startAyah,
      endAyah,
      setStartAyah,
      setEndAyah,
      handleChangeRange,
      reciter,
      setReciter,
      repeatSettings,
      setRepeatSettings,
      audio,
      sessionActive: audio.sessionActive,
      isPlaying: audio.isPlaying,
      rangeProgress,
      playerSheetOpen,
      setPlayerSheetOpen,
      openPlayerSheet,
      closePlayerSheet,
      applyDeepLink,
      requestReaderPage,
      peekPendingReaderPage,
      clearPendingReaderPage,
      hasPlaybackMovedSinceReader,
      markReaderSyncedPlayback,
    }),
    [
      selectedSurah,
      handleSurahChange,
      surahMeta,
      startAyah,
      endAyah,
      handleChangeRange,
      reciter,
      repeatSettings,
      audio,
      rangeProgress,
      playerSheetOpen,
      openPlayerSheet,
      closePlayerSheet,
      applyDeepLink,
      requestReaderPage,
      peekPendingReaderPage,
      clearPendingReaderPage,
      hasPlaybackMovedSinceReader,
      markReaderSyncedPlayback,
    ],
  );

  return (
    <QuranSessionActiveContext.Provider value={audio.sessionActive}>
      <QuranPlayerContext.Provider value={value}>
        {children}
        {playerSheetOpen &&
          typeof document !== 'undefined' &&
          createPortal(
            <Suspense fallback={null}>
              <LazyQuranPlayerSheet
                surahName={surahMeta.name}
                surahNumber={selectedSurah}
                sleepMinutes={audio.sleepMinutes}
                onSetSleepTimer={audio.setSleepTimer}
                versesCount={surahMeta.versesCount}
                startAyah={startAyah}
                endAyah={endAyah}
                onChangeRange={handleChangeRange}
                reciter={reciter}
                onSelectReciter={setReciter}
                isPlaying={audio.isPlaying}
                currentAyahIndex={audio.currentAyahIndex}
                currentVerseRepeat={audio.currentVerseRepeat}
                currentRangeLoop={audio.currentRangeLoop}
                playbackRate={audio.playbackRate}
                repeatSettings={repeatSettings}
                onChangeRepeatSettings={setRepeatSettings}
                onTogglePlayPause={audio.togglePlayPause}
                onStop={audio.stop}
                onNext={audio.nextAyah}
                onPrev={audio.prevAyah}
                onChangeSpeed={audio.changePlaybackRate}
                onClose={closePlayerSheet}
              />
            </Suspense>,
            document.body,
          )}
      </QuranPlayerContext.Provider>
    </QuranSessionActiveContext.Provider>
  );
};
