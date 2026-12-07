import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen,
  EyeOff,
  Volume2,
  Target,
  Bookmark,
  BookmarkPlus,
  Book,
  LayoutList,
  Award,
  SlidersHorizontal,
  FileText,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Sparkles,
  Settings2,
  X,
  Search,
  Maximize2,
  Minimize2,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Palette,
  ZoomIn,
  ZoomOut,
  Square,
} from 'lucide-react';
import type { Ayah, RepeatSettings, RatingGrade, MemorizationStatus } from '../types/quran';
import { fetchSurahVerses, fetchPageVerses, getCachedAyahPage } from '../services/quranApi';
import { SURAHS, addReadingSeconds } from '../services/quranData';
import { BlindModeOverlay } from './BlindModeOverlay';
import { useOptionalQuranPlayer } from '../player/QuranPlayerProvider';
import { useBackLayer } from '../../../../src/lib/backStack';

const getSurahForPage = (page: number) => {
  let found = SURAHS[0];
  for (const s of SURAHS) {
    if (s.pageStart <= page) {
      found = s;
    } else {
      break;
    }
  }
  return found;
};

const JUZ_START_PAGES = Array.from({ length: 30 }, (_, i) => {
  const juzNum = i + 1;
  if (juzNum === 1) return { juz: 1, page: 1 };
  return { juz: juzNum, page: (juzNum - 2) * 20 + 22 };
});

// ─── Tajweed Color System ────────────────────────────────────────────────────
// Colors at the WORD level to preserve Arabic OpenType shaping.
// Each rule group maps to a color from the academic Tajweed color wheel.
// Priority: green > cyan > dark-blue > red > dark-red > orange > yellow > grey
const TAJWEED_COLORS = {
  // GREEN – غنة, إدغام بغنة, إقلاب, إخفاء شفوي/حقيقي, إدغام المتماثلين والمتقاربين
  green:    '#22c55e',
  // CYAN (Light Blue) – قلقلة
  cyan:     '#22d3ee',
  // DARK BLUE – تفخيم الراء
  darkBlue: '#3b82f6',
  // RED – مد الصلة الكبرى، مد الواجب (متصل/منفصل)، مد الفرق، مد اللازم
  red:      '#ef4444',
  // DARK RED (Maroon) – مد الطبيعي والعوض والبدل
  maroon:   '#b91c1c',
  // ORANGE – الألف الخنجرية، مد اللين والعارض للسكون
  orange:   '#f97316',
  // YELLOW – مد الصلة الصغرى
  yellow:   '#eab308',
  // GREY – إدغام المتجانسين، إدغام بدون غنة، همزة الوصل، اللام الشمسية، ألف التفريق
  grey:     '#9ca3af',
};

const canConnectForward = (text: string): boolean => {
  if (!text) return false;
  // Strip all harakat, tashkeel, and small symbols
  const clean = text.replace(/[\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E8\u06EA-\u06EC\u06ED]/g, '');
  if (!clean) return false;
  const lastChar = clean.slice(-1);
  const nonConnecting = ['ا', 'أ', 'إ', 'آ', 'د', 'ذ', 'ر', 'ز', 'و', 'ؤ', 'ة', 'ء', 'ٱ'];
  return !nonConnecting.includes(lastChar);
};

const canConnectBackward = (text: string): boolean => {
  if (!text) return false;
  const clean = text.replace(/[\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E8\u06EA-\u06EC\u06ED]/g, '');
  if (!clean) return false;
  const firstChar = clean.charAt(0);
  return firstChar !== 'ء';
};

const getPartColor = (part: string): string | null => {
  if (/نّ|مّ/.test(part)) return TAJWEED_COLORS.green;
  if (/[قطبجد]ْ/.test(part)) return TAJWEED_COLORS.cyan;
  if (/رَّ|رُّ|[ر]َ|[ر]ُ|[ر]ً|[ر]ٌ/.test(part)) return TAJWEED_COLORS.darkBlue;
  if (/ٓ/.test(part)) return TAJWEED_COLORS.red;
  if (/ٰ/.test(part)) return TAJWEED_COLORS.orange;
  if (/ٱ/.test(part)) return TAJWEED_COLORS.grey;
  return null;
};

// Arabic combining marks (harakat, shadda, sukun, dagger alif, madda and the
// other Qur'anic recitation marks) must never be split from the base letter
// they are stacked on. Doing so — as a naive string split on the mark alone
// used to — breaks the font's mark-to-base (GPOS) attachment for that glyph,
// so the mark falls back to a different position/metric than in the plain
// (non-Tajweed) view and the line visibly jiggles when toggling Tajweed.
// Splitting into whole grapheme clusters (one base letter + all of its
// trailing marks) instead guarantees a colored <span> always carries its
// mark(s) together with the base letter, so shaping is identical either way
// and only the text color changes.
const COMBINING_MARKS = '\\u064B-\\u065F\\u0670\\u06D6-\\u06DC\\u06DF-\\u06E8\\u06EA-\\u06EC\\u06ED';
const GRAPHEME_CLUSTER_RE = new RegExp(`[^\\s${COMBINING_MARKS}][${COMBINING_MARKS}]*`, 'g');

const renderTajweedWord = (word: string, wordIdx: number) => {
  const parts = word.match(GRAPHEME_CLUSTER_RE) || [word];
  if (!parts.some((p) => getPartColor(p))) {
    // No Tajweed rule applies to this word — render it exactly as the plain
    // view would, byte-for-byte, so there is nothing to jiggle.
    return <React.Fragment key={wordIdx}>{word} </React.Fragment>;
  }

  return (
    <span key={wordIdx} className="inline">
      {parts.map((part, idx) => {
        if (!part) return null;

        const color = getPartColor(part);
        const prevPart = parts[idx - 1];
        const nextPart = parts[idx + 1];

        if (color) {
          let formatted = part;
          if (prevPart && canConnectForward(prevPart) && canConnectBackward(part)) {
            formatted = '\u200D' + formatted;
          }
          if (nextPart && canConnectForward(part) && canConnectBackward(nextPart)) {
            formatted = formatted + '\u200D';
          }

          return (
            <span key={idx} style={{ color }} className="inline p-0 m-0">
              {formatted}
            </span>
          );
        }

        let formatted = part;
        if (idx > 0 && prevPart && getPartColor(prevPart) && canConnectForward(prevPart) && canConnectBackward(part)) {
          formatted = '\u200D' + formatted;
        }
        if (nextPart && getPartColor(nextPart) && canConnectForward(part) && canConnectBackward(nextPart)) {
          formatted = formatted + '\u200D';
        }

        return <React.Fragment key={idx}>{formatted}</React.Fragment>;
      })}
      {' '}
    </span>
  );
};

const renderTajweedText = (text: string) => {
  const words = text.split(/\s+/);
  return words.map((word, idx) => renderTajweedWord(word, idx));
};

interface WirdMarker {
  surahNumber: number;
  ayahNumber: number;
  page: number;
}

interface QuranReaderViewProps {
  surahNumber: number;
  onSelectSurah: (surahNumber: number) => void;
  currentAyahIndex: number;
  onSelectAyah: (ayahNumber: number) => void;
  startAyah: number;
  endAyah: number;
  onStartAyahChange: (val: number) => void;
  onEndAyahChange: (val: number) => void;
  isAudioPlaying: boolean;
  isSessionActive?: boolean;
  isDelaying?: boolean;
  repeatSettings: RepeatSettings;
  onChangeRepeatSettings: (settings: RepeatSettings) => void;
  onGradeVerse?: (grade: RatingGrade) => void;
  onMarkMemorized?: (surahNumber: number, startAyah: number, endAyah: number) => void;
  getVerseMastery?: (surahNumber: number, ayahNumber: number) => { status: MemorizationStatus; masteryScore: number } | null;

  // Sync Locations & Highlights
  memorizationPage?: number;
  memorizationEndPage?: number;
  readingPage?: number;
  readingEndPage?: number;
  memorizationMarker?: WirdMarker;
  readingMarker?: WirdMarker;
  onSetMemorizationMarker?: (surahNumber: number, ayahNumber: number, page: number) => void;
  onSetReadingMarker?: (surahNumber: number, ayahNumber: number, page: number) => void;
  onSyncMemorization?: () => void;
  onSyncReading?: () => void;
  onOpenHalqahNote?: () => void;
  onBookmarkAyah?: (surahName: string, surahNumber: number, ayahNumber: number, ayahText: string) => void;

  // Audio controls & settings
  onTogglePlayPause?: () => void;
  onNextAyah?: () => void;
  onPrevAyah?: () => void;
  reciterName?: string;

  // Full-screen "reading/mutala'a" mode — lifted to parent so the audio player bar
  // can collapse into its small state while full-screen reading is active.
  isFullscreen?: boolean;
  onFullscreenChange?: (value: boolean) => void;
}

const triggerSubtleHaptic = (style: 'light' | 'medium' | 'selection' = 'light') => {
  try {
    if (typeof window !== 'undefined') {
      const w = window as any;
      if (w.Capacitor?.isPluginAvailable?.('Haptics') && w.Capacitor.Plugins?.Haptics) {
        if (style === 'selection') {
          w.Capacitor.Plugins.Haptics.selectionChanged();
        } else {
          w.Capacitor.Plugins.Haptics.impact({ style: style === 'medium' ? 'MEDIUM' : 'LIGHT' });
        }
        return;
      }
      if (navigator?.vibrate) {
        navigator.vibrate(style === 'medium' ? 25 : 12);
      }
    }
  } catch {}
};

export const QuranReaderView: React.FC<QuranReaderViewProps> = ({
  surahNumber,
  onSelectSurah,
  currentAyahIndex,
  onSelectAyah,
  startAyah,
  endAyah,
  onStartAyahChange,
  onEndAyahChange,
  isAudioPlaying,
  isSessionActive = false,
  isDelaying = false,
  repeatSettings,
  onChangeRepeatSettings,
  onGradeVerse,
  onMarkMemorized,
  getVerseMastery,
  memorizationPage,
  memorizationEndPage: _memorizationEndPage,
  readingPage,
  readingEndPage: _readingEndPage,
  memorizationMarker,
  readingMarker,
  onSetMemorizationMarker,
  onSetReadingMarker,
  onSyncMemorization,
  onSyncReading,
  onOpenHalqahNote,
  onBookmarkAyah,
  onTogglePlayPause,
  onNextAyah,
  onPrevAyah,
  reciterName: _reciterName,
  isFullscreen: isFullscreenProp,
  onFullscreenChange,
}) => {
  const [verses, setVerses] = useState<Ayah[]>([]);
  const [pageVerses, setPageVerses] = useState<Ayah[]>([]);
  const [pageLoading, setPageLoading] = useState(false);
  const [viewMode, setViewMode] = useState<'page' | 'ayah'>(() => {
    try {
      const saved = localStorage.getItem('quran_view_mode_v1');
      if (saved === 'page' || saved === 'ayah') return saved;
    } catch {}
    return 'page';
  });

  useEffect(() => {
    try {
      localStorage.setItem('quran_view_mode_v1', viewMode);
    } catch {}
  }, [viewMode]);

  const [, setLoading] = useState(true);
  const [showTranslation, setShowTranslation] = useState(false);
  const [showTajweed, setShowTajweed] = useState(() => {
    try {
      return localStorage.getItem('quran_tajweed_enabled_v1') === 'true';
    } catch {
      return false;
    }
  });

  const [internalFullscreen, setInternalFullscreen] = useState(false);
  const isFullscreen = onFullscreenChange !== undefined ? !!isFullscreenProp : internalFullscreen;
  const setIsFullscreen = (v: boolean) => {
    if (onFullscreenChange) onFullscreenChange(v);
    else setInternalFullscreen(v);
  };

  const [isFsBarShrunk, setIsFsBarShrunk] = useState(false);
  const lastFsScrollRef = useRef(0);
  // The fullscreen Mushaf portal scrolls independently of window/document, and whether
  // the just-completed scroll was a page turn (should land at the very top) vs. an
  // in-page ayah jump (should center the ayah) determines how we position it below.
  const fullscreenScrollRef = useRef<HTMLDivElement>(null);
  const justTurnedPageRef = useRef(false);

  // Tracks time spent in the mushaf reader for khatma/reading-time stats. Flushed
  // periodically and on unmount/tab-hide so a long session isn't lost, and paused
  // while the tab isn't visible so idle background time doesn't count.
  useEffect(() => {
    let sessionStart: number | null = document.visibilityState === 'visible' ? Date.now() : null;
    const flush = () => {
      if (sessionStart === null) return;
      const elapsed = (Date.now() - sessionStart) / 1000;
      sessionStart = Date.now();
      if (elapsed > 0.5) addReadingSeconds(elapsed);
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        sessionStart = Date.now();
      } else {
        flush();
        sessionStart = null;
      }
    };
    const interval = setInterval(flush, 30000);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      flush();
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  useEffect(() => {
    if (!isFullscreen) {
      setIsFsBarShrunk(false);
      return;
    }
    const handleScroll = (e: Event) => {
      const target = e.target as HTMLElement;
      const scrollTop = target && typeof target.scrollTop === 'number' ? target.scrollTop : (window.scrollY || 0);
      if (scrollTop <= 15) {
        setIsFsBarShrunk(false);
        lastFsScrollRef.current = scrollTop;
        return;
      }
      const diff = scrollTop - lastFsScrollRef.current;
      if (Math.abs(diff) > 6) {
        if (diff > 0) {
          setIsFsBarShrunk(true); // scrolling down -> shrink
        } else {
          setIsFsBarShrunk(false); // scrolling up -> expand
        }
        lastFsScrollRef.current = scrollTop;
      }
    };
    document.addEventListener('scroll', handleScroll, { capture: true, passive: true });
    return () => document.removeEventListener('scroll', handleScroll, { capture: true });
  }, [isFullscreen]);

  const [fontSizeScale, setFontSizeScale] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('quran_font_scale_v1');
      return saved ? Math.max(0.65, Math.min(2.0, Number(saved))) : 1.0;
    } catch {
      return 1.0;
    }
  });

  const updateFontSizeScale = (delta: number) => {
    setFontSizeScale((prev) => {
      const next = Math.max(0.65, Math.min(2.0, Math.round((prev + delta) * 100) / 100));
      try {
        localStorage.setItem('quran_font_scale_v1', next.toString());
      } catch {}
      return next;
    });
  };

  const [showToolsSheet, setShowToolsSheet] = useState(false);
  const [showSurahPicker, setShowSurahPicker] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerTab, setPickerTab] = useState<'surahs' | 'juz' | 'page'>('surahs');
  const [pageInputVal, setPageInputVal] = useState('');
  const [bookmarkToast, setBookmarkToast] = useState<string | null>(null);
  const [toastVisible, setToastVisible] = useState(false);
  const toastHideTimerRef = React.useRef<number | null>(null);

  // Ayah Action Context Menu & Tafseer Sheet
  const [ayahContextMenu, setAyahContextMenu] = useState<{
    ayah: Ayah;
    surah: { id: number; name: string };
  } | null>(null);
  const [tafseerAyah, setTafseerAyah] = useState<{
    ayah: Ayah;
    surah: { id: number; name: string };
  } | null>(null);

  // Android system back closes the topmost of these (no effect on other platforms).
  useBackLayer(isFullscreen, () => setIsFullscreen(false));
  useBackLayer(showSurahPicker, () => setShowSurahPicker(false));
  useBackLayer(showToolsSheet, () => setShowToolsSheet(false));
  useBackLayer(ayahContextMenu !== null, () => setAyahContextMenu(null));
  useBackLayer(tafseerAyah !== null, () => setTafseerAyah(null));

  // Hovered menu action for slide-to-select gesture
  const [hoveredMenuAction, setHoveredMenuAction] = useState<string | null>(null);
  const hoveredMenuActionRef = useRef<string | null>(null);
  const startTouchPosRef = useRef<{ x: number; y: number } | null>(null);

  // Session-only hidden ayahs (set of global verse numbers)
  const [hiddenAyahs, setHiddenAyahs] = useState<Set<number>>(new Set());
  const [isPageOffline, setIsPageOffline] = useState(false);

  // Visual viewport keyboard height detection for iOS
  const [viewportKeyboardHeight, setViewportKeyboardHeight] = useState(0);

  useEffect(() => {
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    if (!vv) return;

    const handleViewportChange = () => {
      const kbHeight = Math.max(0, window.innerHeight - vv.height);
      setViewportKeyboardHeight(kbHeight > 50 ? kbHeight : 0);
    };

    vv.addEventListener('resize', handleViewportChange);
    vv.addEventListener('scroll', handleViewportChange);
    handleViewportChange();

    return () => {
      vv.removeEventListener('resize', handleViewportChange);
      vv.removeEventListener('scroll', handleViewportChange);
    };
  }, []);

  // Long-press on an ayah opens the 3D action menu
  const longPressRef = React.useRef<{ ayahNumber: number; timer: number | null; triggered: boolean }>({
    ayahNumber: -1,
    timer: null,
    triggered: false,
  });
  const [pressingAyah, setPressingAyah] = useState<number | null>(null);
  const pressingTimerRef = React.useRef<number | null>(null);

  // Brief transient overlay toast
  const showBookmarkToast = (surahName: string, ayahNumber: number, customMsg?: string) => {
    setBookmarkToast(
      customMsg
        ? `${customMsg} (آية ${ayahNumber} سورة ${surahName})`
        : `أُضيفت آية ${ayahNumber} سورة ${surahName}`
    );
    setToastVisible(true);
    if (toastHideTimerRef.current != null) window.clearTimeout(toastHideTimerRef.current);
    toastHideTimerRef.current = window.setTimeout(() => {
      setToastVisible(false);
      window.setTimeout(() => setBookmarkToast(null), 250);
    }, 1200);
  };

  const openAyahContextMenu = (
    e: React.MouseEvent | React.TouchEvent | null,
    ayahNumber: number,
    surah: { name: string; id: number },
    ayahs: Ayah[]
  ) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    const foundAyah = ayahs.find((a) => a.numberInSurah === ayahNumber);
    if (foundAyah) {
      hoveredMenuActionRef.current = null;
      setHoveredMenuAction(null);
      setAyahContextMenu({ ayah: foundAyah, surah });
    }
    if (longPressRef.current?.timer != null) {
      window.clearTimeout(longPressRef.current.timer);
      longPressRef.current.timer = null;
    }
  };

  const startLongPress = (
    e: React.PointerEvent,
    ayahNumber: number,
    surah: { name: string; id: number },
    ayahs: Ayah[]
  ) => {
    // If right click mouse, handle directly via onContextMenu
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    cancelLongPress();
    startTouchPosRef.current = { x: e.clientX, y: e.clientY };
    setPressingAyah(ayahNumber);
    if (pressingTimerRef.current != null) window.clearTimeout(pressingTimerRef.current);
    pressingTimerRef.current = window.setTimeout(() => setPressingAyah(null), 600);
    longPressRef.current = {
      ayahNumber,
      triggered: false,
      timer: window.setTimeout(() => {
        const cur = longPressRef.current;
        if (cur && cur.ayahNumber === ayahNumber) {
          cur.triggered = true;
          triggerSubtleHaptic('medium');
          openAyahContextMenu(null, ayahNumber, surah, ayahs);
        }
        setPressingAyah(null);
      }, 400),
    };
  };

  const cancelLongPress = () => {
    if (longPressRef.current?.triggered) return;
    const cur = longPressRef.current;
    if (cur && cur.timer != null) {
      window.clearTimeout(cur.timer);
      cur.timer = null;
    }
    if (pressingTimerRef.current != null) {
      window.clearTimeout(pressingTimerRef.current);
      pressingTimerRef.current = null;
    }
    setPressingAyah(null);
    startTouchPosRef.current = null;
  };

  const handleAyahPointerMove = (e: React.PointerEvent) => {
    if (longPressRef.current?.triggered) return;
    if (startTouchPosRef.current && longPressRef.current?.timer != null) {
      const dist = Math.hypot(e.clientX - startTouchPosRef.current.x, e.clientY - startTouchPosRef.current.y);
      if (dist > 14) {
        cancelLongPress();
      }
    }
  };

  const wasLongPress = (ayahNumber: number) =>
    longPressRef.current?.ayahNumber === ayahNumber && longPressRef.current?.triggered;

  const handleAyahAction = (
    action: 'range_start' | 'range_end' | 'hide' | 'mem_checkpoint' | 'read_checkpoint' | 'bookmark' | 'tafseer'
  ) => {
    if (!ayahContextMenu) return;
    const { ayah, surah } = ayahContextMenu;
    setAyahContextMenu(null);
    setHoveredMenuAction(null);
    hoveredMenuActionRef.current = null;

    switch (action) {
      case 'range_start':
      case 'range_end': {
        // A page can hold two surahs: switch first, which resets the range to the whole surah.
        const otherSurah = surah.id !== surahNumber;
        const lastAyah = SURAHS.find((s) => s.id === surah.id)?.versesCount ?? ayah.numberInSurah;
        let start = otherSurah ? 1 : startAyah;
        let end = otherSurah ? lastAyah : endAyah;
        if (action === 'range_start') {
          start = ayah.numberInSurah;
          if (end < start) end = lastAyah;
        } else {
          end = ayah.numberInSurah;
          if (start > end) start = 1;
        }
        if (otherSurah) onSelectSurah(surah.id);
        onStartAyahChange(start);
        onEndAyahChange(end);
        if (otherSurah) onSelectAyah(start);
        showBookmarkToast(surah.name, ayah.numberInSurah, `نطاق التلاوة ${start}–${end}`);
        break;
      }
      case 'hide':
        setHiddenAyahs((prev) => new Set([...prev, ayah.number]));
        break;
      case 'mem_checkpoint':
        onSetMemorizationMarker?.(surah.id, ayah.numberInSurah, ayah.page || activePage);
        showBookmarkToast(surah.name, ayah.numberInSurah, 'تم تحديد علامة الحفظ');
        break;
      case 'read_checkpoint':
        onSetReadingMarker?.(surah.id, ayah.numberInSurah, ayah.page || activePage);
        showBookmarkToast(surah.name, ayah.numberInSurah, 'تم تحديد علامة القراءة');
        break;
      case 'bookmark':
        onBookmarkAyah?.(surah.name, surah.id, ayah.numberInSurah, ayah.textUthmani);
        showBookmarkToast(surah.name, ayah.numberInSurah, 'تم حفظ الآية في الملاحظات');
        break;
      case 'tafseer':
        setTafseerAyah({ ayah, surah });
        break;
    }
  };

  // Global 3D Touch gesture drag-to-select tracking
  useEffect(() => {
    const handleWindowMove = (e: TouchEvent | PointerEvent) => {
      const clientX = 'touches' in e ? e.touches[0]?.clientX : (e as PointerEvent).clientX;
      const clientY = 'touches' in e ? e.touches[0]?.clientY : (e as PointerEvent).clientY;
      if (clientX === undefined || clientY === undefined) return;

      if (longPressRef.current?.triggered && ayahContextMenu) {
        if (e.cancelable) e.preventDefault();
        const el = document.elementFromPoint(clientX, clientY);
        const btn = el?.closest('[data-menu-action]') as HTMLElement | null;
        const action = btn?.getAttribute('data-menu-action') || null;
        if (action !== hoveredMenuActionRef.current) {
          hoveredMenuActionRef.current = action;
          setHoveredMenuAction(action);
          if (action) {
            triggerSubtleHaptic('selection');
          }
        }
      }
    };

    const handleWindowUp = (e: TouchEvent | PointerEvent) => {
      if (longPressRef.current?.triggered) {
        const action = hoveredMenuActionRef.current;
        if (action) {
          if (e.cancelable) e.preventDefault();
          triggerSubtleHaptic('medium');
          handleAyahAction(action as any);
        }
        hoveredMenuActionRef.current = null;
        setHoveredMenuAction(null);
        startTouchPosRef.current = null;
        window.setTimeout(() => {
          if (longPressRef.current) {
            longPressRef.current.triggered = false;
            longPressRef.current.ayahNumber = -1;
          }
        }, 320);
      } else {
        cancelLongPress();
      }
    };

    window.addEventListener('pointermove', handleWindowMove, { passive: false });
    window.addEventListener('pointerup', handleWindowUp, { passive: false });
    window.addEventListener('touchmove', handleWindowMove, { passive: false });
    window.addEventListener('touchend', handleWindowUp, { passive: false });

    return () => {
      window.removeEventListener('pointermove', handleWindowMove);
      window.removeEventListener('pointerup', handleWindowUp);
      window.removeEventListener('touchmove', handleWindowMove);
      window.removeEventListener('touchend', handleWindowUp);
    };
  }, [ayahContextMenu]);

  useEffect(() => {
    try {
      localStorage.setItem('quran_tajweed_enabled_v1', showTajweed.toString());
    } catch {}
  }, [showTajweed]);

  // Lock background scroll when modal sheets are open
  useEffect(() => {
    if (showSurahPicker || showToolsSheet) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [showSurahPicker, showToolsSheet]);

  // Touch & Pinch-To-Zoom Gesture Handlers
  const touchStartXRef = React.useRef<number | null>(null);
  const touchStartYRef = React.useRef<number | null>(null);
  const touchDistRef = React.useRef<number | null>(null);
  const initialScaleRef = React.useRef<number>(fontSizeScale);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      touchDistRef.current = Math.hypot(dx, dy);
      initialScaleRef.current = fontSizeScale;
    } else if (e.touches.length === 1) {
      touchStartXRef.current = e.touches[0].clientX;
      touchStartYRef.current = e.touches[0].clientY;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && touchDistRef.current !== null) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const currentDist = Math.hypot(dx, dy);
      const factor = currentDist / touchDistRef.current;
      const newScale = Math.min(2.0, Math.max(0.65, Number((initialScaleRef.current * factor).toFixed(2))));
      setFontSizeScale(newScale);
      try {
        localStorage.setItem('quran_font_scale_v1', newScale.toString());
      } catch {}
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (e.touches.length < 2) {
      touchDistRef.current = null;
    }
    if (touchStartXRef.current !== null && e.changedTouches.length > 0 && e.touches.length === 0) {
      const touchEndX = e.changedTouches[0].clientX;
      const diffX = touchEndX - touchStartXRef.current;
      const diffY = touchStartYRef.current !== null ? Math.abs(e.changedTouches[0].clientY - touchStartYRef.current) : 0;

      if (Math.abs(diffX) > 40 && Math.abs(diffX) > diffY) {
        if (diffX > 40) {
          // Swiped Right (Left-to-Right in RTL) -> Move to Next Page
          if (activePage < 604) handlePageChange(activePage + 1);
        } else if (diffX < -40) {
          // Swiped Left (Right-to-Left in RTL) -> Move to Previous Page
          if (activePage > 1) handlePageChange(activePage - 1);
        }
      }
      touchStartXRef.current = null;
      touchStartYRef.current = null;
    }
  };

  const currentSurah = SURAHS.find((s) => s.id === surahNumber) || SURAHS[0];
  const player = useOptionalQuranPlayer();
  const initialPending = player?.peekPendingReaderPage() ?? null;
  const shouldDeriveFromSession =
    !initialPending && isSessionActive && (player?.hasPlaybackMovedSinceReader() ?? false);

  // Active Page Number (1 - 604) for Page Navigation.
  // Explicit page requests (Khatmah open-reader, deep links) win on mount as a one-shot pending
  // page; otherwise derive from the active session only if playback moved while unmounted.
  const [activePage, setActivePage] = useState<number>(() => {
    if (initialPending) {
      return initialPending.page;
    }
    if (shouldDeriveFromSession) {
      const cachedPage = getCachedAyahPage(surahNumber, currentAyahIndex);
      if (cachedPage && cachedPage >= 1 && cachedPage <= 604) return cachedPage;
      return currentSurah?.pageStart || 1;
    }
    try {
      const saved = localStorage.getItem('quran_active_page_v1');
      if (saved) {
        const parsed = Number(saved);
        if (parsed >= 1 && parsed <= 604) return parsed;
      }
    } catch {}
    return memorizationPage || readingPage || currentSurah?.pageStart || 1;
  });

  // Consume the one-shot pending page after mount (StrictMode-safe) and record the playback
  // position seen by the mounted reader so later remounts know whether playback moved while away.
  const initialPendingSeqRef = useRef<number | null>(initialPending?.seq ?? null);
  const peekPendingReaderPage = player?.peekPendingReaderPage;
  const clearPendingReaderPage = player?.clearPendingReaderPage;
  const markReaderSyncedPlayback = player?.markReaderSyncedPlayback;
  const surahNumberRef = useRef(surahNumber);
  surahNumberRef.current = surahNumber;
  const currentAyahIndexRef = useRef(currentAyahIndex);
  currentAyahIndexRef.current = currentAyahIndex;

  useEffect(() => {
    if (initialPendingSeqRef.current !== null) {
      clearPendingReaderPage?.(initialPendingSeqRef.current);
      initialPendingSeqRef.current = null;
    }
  }, [clearPendingReaderPage]);

  useEffect(() => {
    if (isSessionActive) {
      markReaderSyncedPlayback?.();
    }
  }, [markReaderSyncedPlayback, isSessionActive, surahNumber, currentAyahIndex]);

  // Dynamic Effective Surah resolving the actual Surah active on activePage
  const effectiveSurah = useMemo(() => {
    // The recitation session (playing or paused) owns the surah; passive page loads must not switch it.
    if (isAudioPlaying || isSessionActive) {
      const active = SURAHS.find((s) => s.id === surahNumber);
      if (active) return active;
    }
    if (pageVerses && pageVerses.length > 0) {
      if (currentAyahIndex) {
        const activeAyah =
          pageVerses.find((a) => a.surahNumber === surahNumber && a.numberInSurah === currentAyahIndex) ??
          pageVerses.find((a) => a.numberInSurah === currentAyahIndex);
        if (activeAyah) {
          const found = SURAHS.find((s) => s.id === activeAyah.surahNumber);
          if (found) return found;
        }
      }
      const newSurahAyah = pageVerses.find((a) => a.numberInSurah === 1);
      if (newSurahAyah) {
        const found = SURAHS.find((s) => s.id === newSurahAyah.surahNumber);
        if (found) return found;
      }
      const firstAyahSurah = SURAHS.find((s) => s.id === pageVerses[0].surahNumber);
      if (firstAyahSurah) return firstAyahSurah;
    }

    const startingSurah = SURAHS.find((s) => s.pageStart === activePage);
    if (startingSurah) return startingSurah;

    return getSurahForPage(activePage);
  }, [activePage, pageVerses, currentAyahIndex, isAudioPlaying, isSessionActive, surahNumber]);

  // Keep parent surahNumber synchronized with effectiveSurah when no session is active,
  // without firing merely because a session just ended.
  const suppressSurahSyncPageRef = useRef<number | null>(isSessionActive ? activePage : null);
  useEffect(() => {
    if (isSessionActive) {
      suppressSurahSyncPageRef.current = activePage;
      return;
    }
    if (suppressSurahSyncPageRef.current === activePage) {
      return;
    }
    suppressSurahSyncPageRef.current = null;
    if (effectiveSurah.id !== surahNumber) {
      onSelectSurah(effectiveSurah.id);
    }
  }, [activePage, effectiveSurah.id, surahNumber, onSelectSurah, isSessionActive]);

  // Auto-scroll the active ayah into view — but never on a page turn. Turning the
  // page onto a new surah triggers onSelectSurah, which resets startAyah/currentAyahIndex
  // to 1; that reset re-fires this effect a tick after the page-turn one, so a naive
  // "was this a page turn" check (read once, cleared immediately) misses that second,
  // delayed run and ends up scrolling to the new surah's first ayah instead of leaving
  // the reader at the top of the page (where handlePageChange already scrolled it).
  // Keeping the flag set until the debounced callback actually runs, and checking it
  // there, makes every effect run within one page turn resolve to "skip".
  useEffect(() => {
    if (!currentAyahIndex || pageLoading) return;
    const timer = setTimeout(() => {
      if (justTurnedPageRef.current) {
        justTurnedPageRef.current = false;
        return;
      }
      const el = document.getElementById(`ayah-${effectiveSurah.id}-${currentAyahIndex}`) ||
                 document.getElementById(`ayah-${surahNumber}-${currentAyahIndex}`) ||
                 document.querySelector(`[data-ayah="${currentAyahIndex}"]`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [currentAyahIndex, activePage, pageLoading, effectiveSurah.id, surahNumber]);

  // Page View Mode: 'single' (Classic Single Page Mushaf) vs 'all' (All Pages of Surah)
  const [pageLayout, setPageLayout] = useState<'single' | 'all'>(() => {
    try {
      const saved = localStorage.getItem('quran_page_layout_v1');
      if (saved === 'single' || saved === 'all') return saved;
    } catch {}
    return 'single';
  });

  useEffect(() => {
    try {
      localStorage.setItem('quran_active_page_v1', activePage.toString());
      localStorage.setItem('quran_page_layout_v1', pageLayout);
    } catch {}
  }, [activePage, pageLayout]);

  useEffect(() => {
    const handleActivePageSync = () => {
      const pending = peekPendingReaderPage?.() ?? null;
      if (pending) {
        clearPendingReaderPage?.(pending.seq);
        needsSessionPageAlignRef.current = false;
        followedAyahRef.current =
          pending.ignoreAyahKey ?? `${surahNumberRef.current}:${currentAyahIndexRef.current}`;
        setActivePage(pending.page);
        return;
      }
      try {
        const saved = localStorage.getItem('quran_active_page_v1');
        if (saved) {
          const parsed = Number(saved);
          if (parsed >= 1 && parsed <= 604) {
            setActivePage(parsed);
          }
        }
      } catch {}
    };

    window.addEventListener('quran_active_page_updated', handleActivePageSync);
    window.addEventListener('storage', handleActivePageSync);
    return () => {
      window.removeEventListener('quran_active_page_updated', handleActivePageSync);
      window.removeEventListener('storage', handleActivePageSync);
    };
  }, [peekPendingReaderPage, clearPendingReaderPage]);

  // If mounted after playback moved while unmounted and its ayah page wasn't in memory yet,
  // align activePage once its surah verses load without undoing later explicit page turns.
  const needsSessionPageAlignRef = useRef(
    shouldDeriveFromSession && !getCachedAyahPage(surahNumber, currentAyahIndex),
  );

  const handlePageChange = (newPage: number, syncSurah = true) => {
    const clampedPage = Math.min(604, Math.max(1, newPage));
    needsSessionPageAlignRef.current = false;
    setActivePage(clampedPage);
    justTurnedPageRef.current = true;
    const startingSurah = SURAHS.find((s) => s.pageStart === clampedPage);
    const targetSurah = startingSurah || getSurahForPage(clampedPage);
    if (syncSurah && targetSurah.id !== surahNumber) {
      onSelectSurah(targetSurah.id);
    }
    try {
      localStorage.setItem('quran_active_page_v1', clampedPage.toString());
      window.dispatchEvent(new Event('quran_active_page_updated'));
    } catch {}
    // Scroll window/container to top of the new page. In fullscreen the Mushaf
    // portal scrolls independently (its own overflow-y-auto div), so window-level
    // resets alone leave it at its old offset — reset that container too.
    try {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      if (fullscreenScrollRef.current) {
        fullscreenScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch {}
  };

  // Keyboard shortcut listener for Fullscreen navigation & zoom
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const targetTag = (e.target as HTMLElement)?.tagName;
      if (targetTag === 'INPUT' || targetTag === 'TEXTAREA' || targetTag === 'SELECT') return;

      if (isFullscreen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setIsFullscreen(false);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          if (activePage < 604) handlePageChange(activePage + 1);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          if (activePage > 1) handlePageChange(activePage - 1);
        } else if (e.key === '+' || e.key === '=') {
          e.preventDefault();
          updateFontSizeScale(0.1);
        } else if (e.key === '-' || e.key === '_') {
          e.preventDefault();
          updateFontSizeScale(-0.1);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen, activePage]);

  // Fetch full page verses whenever activePage changes for complete Mushaf page view
  useEffect(() => {
    let isMounted = true;
    setPageLoading(true);
    setIsPageOffline(false);
    fetchPageVerses(activePage)
      .then((data) => {
        if (isMounted) {
          setPageVerses(data);
          setIsPageOffline(false);
          setPageLoading(false);
        }
      })
      .catch((err) => {
        if (isMounted) {
          if (String(err?.message).includes('quran_offline')) {
            setIsPageOffline(true);
          }
          setPageLoading(false);
        }
      });
    return () => {
      isMounted = false;
    };
  }, [activePage]);

  // Fetch surah verses for Ayah view mode
  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    fetchSurahVerses(surahNumber)
      .then((data) => {
        if (isMounted) {
          setVerses(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        console.error(err);
        if (isMounted) setLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, [surahNumber]);

  // Align to the active session's ayah page once its surah verses resolve on mount.
  useEffect(() => {
    if (!needsSessionPageAlignRef.current) return;
    const ayah = verses.find((v) => v.surahNumber === surahNumber && v.numberInSurah === currentAyahIndex);
    if (!ayah) return;
    needsSessionPageAlignRef.current = false;
    justTurnedPageRef.current = false;
    setActivePage(ayah.page);
  }, [surahNumber, currentAyahIndex, verses]);

  // Follow along: turn to the page of the ayah being recited. Keyed on the ayah, so browsing
  // other pages isn't undone until the recitation moves on.
  const followedAyahRef = useRef(
    initialPending
      ? (initialPending.ignoreAyahKey ?? `${surahNumber}:${currentAyahIndex}`)
      : shouldDeriveFromSession
        ? ''
        : `${surahNumber}:${currentAyahIndex}`,
  );
  useEffect(() => {
    if (!isAudioPlaying) {
      followedAyahRef.current = '';
      return;
    }
    const key = `${surahNumber}:${currentAyahIndex}`;
    if (followedAyahRef.current === key) return;
    const ayah = verses.find((v) => v.surahNumber === surahNumber && v.numberInSurah === currentAyahIndex);
    if (!ayah) return; // this surah's verses are still loading
    followedAyahRef.current = key;
    justTurnedPageRef.current = false; // scroll to the ayah, not to the top of the page
    setActivePage(ayah.page);
  }, [isAudioPlaying, surahNumber, currentAyahIndex, verses]);

  // Group verses by page for Pages View in 'all' pages layout
  const versesByPage = useMemo(() => {
    const map = new Map<number, Ayah[]>();
    verses.forEach((v) => {
      const p = v.page;
      if (!map.has(p)) {
        map.set(p, []);
      }
      map.get(p)!.push(v);
    });
    return map;
  }, [verses]);

  const currentJuzNumber = useMemo(() => {
    return JUZ_START_PAGES.reduce((acc, curr) => (activePage >= curr.page ? curr.juz : acc), 1);
  }, [activePage]);

  const filteredSurahs = useMemo(() => {
    if (!pickerSearch.trim()) return SURAHS;
    const q = pickerSearch.trim().toLowerCase();
    return SURAHS.filter(
      (s) =>
        s.name.includes(q) ||
        s.transliteration.toLowerCase().includes(q) ||
        s.id.toString() === q
    );
  }, [pickerSearch]);

  return (
    <div dir="rtl" data-rtl-authored className="mt-2.5 sm:mt-3.5 space-y-3 font-arabic-body text-right">
      {/* 1. ULTRA-CLEAN iOS NATIVE HEADER BAR (Responsive, No Overflow) */}
      <div data-quran-toolbar className="w-full max-w-full overflow-hidden px-1.5 sm:px-2 py-1.5 rounded-2xl bg-card/90 backdrop-blur-2xl border border-border shadow-sm flex items-center justify-between gap-1 sm:gap-2 font-arabic-title">
        {/* Right: Surah & Page Selector Pill Trigger */}
        <button
          type="button"
          onClick={() => setShowSurahPicker(true)}
          className="flex items-center justify-center gap-1 px-1.5 sm:px-3 py-1.5 rounded-xl bg-secondary/60 hover:bg-secondary border border-border text-xs font-bold text-foreground transition-all cursor-pointer active:scale-95 leading-none shrink-0"
          title={`فهرس القرآن - سورة ${effectiveSurah.name} (ص ${activePage})`}
        >
          <Book className="size-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" strokeWidth={2.2} />
          <span className="hidden sm:inline truncate">سورة {effectiveSurah.name}</span>
          <span className="text-[10px] sm:text-[11px] text-emerald-600 dark:text-emerald-400 font-mono shrink-0 font-bold">ص {activePage}</span>
          <ChevronDown className="size-2.5 sm:size-3 text-muted-foreground shrink-0" />
        </button>

        {/* Center: Segmented Pill (المصحف / الآيات) */}
        <div className="flex items-center p-0.5 rounded-xl bg-secondary/80 border border-border text-[10px] sm:text-[11px] font-bold shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('page')}
            className={`px-1.5 sm:px-2.5 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-0.5 sm:gap-1 ${
              viewMode === 'page'
                ? 'bg-card text-emerald-600 dark:text-emerald-400 shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Book className="size-3 shrink-0" />
            <span>المصحف</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('ayah')}
            className={`px-1.5 sm:px-2.5 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-0.5 sm:gap-1 ${
              viewMode === 'ayah'
                ? 'bg-card text-emerald-600 dark:text-emerald-400 shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <LayoutList className="size-3 shrink-0" />
            <span>الآيات</span>
          </button>
        </div>

        {/* Left: Tajweed, Tafseer, Fullscreen & Secondary Tools Sheet */}
        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setShowTajweed(!showTajweed)}
            className={`h-7 w-7 sm:h-8 sm:w-auto sm:px-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
              showTajweed
                ? 'bg-emerald-600 text-white border-emerald-500 shadow-sm'
                : 'bg-secondary/60 text-muted-foreground border-border hover:bg-secondary'
            }`}
            title="تلوين أحرف التجويد"
          >
            <Palette className="size-3.5 shrink-0" />
            <span className="hidden md:inline text-[11px]">التجويد</span>
          </button>

          <button
            type="button"
            onClick={() => setShowTranslation(!showTranslation)}
            className={`h-7 w-7 sm:h-8 sm:w-auto sm:px-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
              showTranslation
                ? 'bg-amber-600 text-white border-amber-500 shadow-sm'
                : 'bg-secondary/60 text-muted-foreground border-border hover:bg-secondary'
            }`}
            title="عرض التفسير الميسر"
          >
            <BookOpen className="size-3.5 shrink-0" />
            <span className="hidden md:inline text-[11px]">التفسير</span>
          </button>

          <button
            type="button"
            onClick={() => setIsFullscreen(!isFullscreen)}
            className={`h-7 w-7 sm:h-8 sm:w-8 rounded-xl border flex items-center justify-center cursor-pointer transition-all active:scale-95 ${
              isFullscreen
                ? 'bg-emerald-600 text-white border-emerald-500 shadow-sm'
                : 'bg-secondary/60 text-muted-foreground hover:text-foreground border-border hover:bg-secondary'
            }`}
            title={isFullscreen ? 'إلغاء وضع ملء الشاشة' : 'وضع ملء الشاشة والمطالعة'}
          >
            {isFullscreen ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => setShowToolsSheet(true)}
            className="h-7 w-7 sm:h-8 sm:w-8 rounded-xl bg-secondary/60 hover:bg-secondary text-muted-foreground hover:text-foreground border border-border flex items-center justify-center cursor-pointer transition-all active:scale-95"
            title="خيارات وإعدادات القراءة والتكرار" aria-label="خيارات وإعدادات القراءة والتكرار"
          >
            <Settings2 className="size-3.5" />
          </button>
        </div>
      </div>

      {/* 2. SLIM QUICK MARKERS & PAGE CONTROLS */}
      <div className="w-full max-w-full overflow-x-auto no-scrollbar scroll-smooth flex items-center justify-between gap-1 text-[10px] sm:text-[11px] font-bold font-arabic-title py-0.5">
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onSyncMemorization}
            className="px-2 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/25 transition-all cursor-pointer flex items-center gap-1 active:scale-95 whitespace-nowrap shrink-0"
            title={`الانتقال إلى موضع الحفظ (ص ${memorizationPage})`}
          >
            <Target className="size-3 text-emerald-400 shrink-0" />
            <span>الحفظ: ص {memorizationPage}</span>
          </button>

          <button
            type="button"
            onClick={onSyncReading}
            className="px-2 py-1 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 border border-indigo-500/25 transition-all cursor-pointer flex items-center gap-1 active:scale-95 whitespace-nowrap shrink-0"
            title={`الانتقال إلى موضع التلاوة (ص ${readingPage})`}
          >
            <Bookmark className="size-3 text-indigo-400 shrink-0" />
            <span>التلاوة: ص {readingPage}</span>
          </button>

          {onOpenHalqahNote && (
            <button
              type="button"
              onClick={onOpenHalqahNote}
              className="px-2 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/25 transition-all cursor-pointer flex items-center gap-1 active:scale-95 whitespace-nowrap shrink-0"
              title="تدوين ملاحظة وتسميع الحلقة"
            >
              <FileText className="size-3 text-amber-400 shrink-0" />
              <span>ملاحظة الحلقة</span>
            </button>
          )}
        </div>

        {/* Page Switch Buttons */}
        {viewMode === 'page' && (
          <div className="flex items-center gap-1 text-[10px] sm:text-[11px] text-muted-foreground shrink-0 font-mono">
            <button
              type="button"
              onClick={() => activePage > 1 && handlePageChange(activePage - 1)}
              disabled={activePage <= 1}
              className="h-6 px-1.5 sm:px-2 rounded-md bg-secondary/60 hover:bg-secondary text-foreground disabled:opacity-30 cursor-pointer flex items-center gap-0.5 border border-border shrink-0"
            >
              <ChevronRight className="size-3" />
              <span className="font-arabic-title text-[9px] sm:text-[10px]">السابقة</span>
            </button>
            <span className="px-1 text-emerald-400 font-bold shrink-0">ص {activePage}</span>
            <button
              type="button"
              onClick={() => activePage < 604 && handlePageChange(activePage + 1)}
              disabled={activePage >= 604}
              className="h-6 px-1.5 sm:px-2 rounded-md bg-secondary/60 hover:bg-secondary text-foreground disabled:opacity-30 cursor-pointer flex items-center gap-0.5 border border-border shrink-0"
            >
              <span className="font-arabic-title text-[9px] sm:text-[10px]">التالية</span>
              <ChevronLeft className="size-3" />
            </button>
          </div>
        )}
      </div>

      {/* Bookmark Added Toast Notification (brief transient overlay) */}
      {bookmarkToast && (
        <div className="pointer-events-none fixed inset-0 z-[300] flex items-start justify-center pt-16">
          <div
            className={`flex items-center gap-1.5 rounded-full bg-emerald-600/95 text-white font-bold text-[11px] px-3.5 py-2 shadow-2xl shadow-black/20 transition-all duration-200 ease-out ${
              toastVisible ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 -translate-y-1 scale-95'
            }`}
          >
            <BookmarkPlus className="size-3.5 shrink-0 text-white" />
            <span>{bookmarkToast}</span>
          </div>
        </div>
      )}

      {/* 3. iOS NATIVE SURAH & JUZ PICKER MODAL/SHEET (Portaled to Body with z-[10001]) */}
      {showSurahPicker &&
        createPortal(
          <div
            className="fixed inset-0 z-[10001] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-md transition-all animate-in fade-in duration-300"
            onClick={() => setShowSurahPicker(false)}
            style={{
              paddingBottom: viewportKeyboardHeight > 0 ? `${viewportKeyboardHeight}px` : 'var(--keyboard-height, 0px)',
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative w-full sm:max-w-lg bg-card/95 backdrop-blur-2xl border-t sm:border border-border/70 rounded-t-[2.2rem] sm:rounded-3xl p-4 sm:p-6 space-y-3.5 shadow-2xl animate-in slide-in-from-bottom-8 duration-300 ease-out font-arabic-title h-[88vh] sm:h-[82vh] flex flex-col overscroll-contain text-right pb-safe transition-all"
              style={{
                maxHeight: viewportKeyboardHeight > 0
                  ? `calc(100dvh - ${viewportKeyboardHeight}px - 16px)`
                  : 'calc(90dvh - var(--keyboard-height, 0px))',
              }}
              dir="rtl" data-rtl-authored
            >
              {/* iOS Drag Handle */}
              <div className="w-12 h-1.5 bg-muted-foreground/30 rounded-full mx-auto -mt-1 shrink-0" />

              {/* Modal Header */}
              <div className="flex items-center justify-between border-b border-border pb-2.5 shrink-0">
                <div className="flex items-center gap-2.5 me-px">
                  <Book className="size-4 text-emerald-400 translate-x-0.5" />
                  <h3 className="text-sm font-bold text-foreground leading-tight">فهرس القرآن الكريم</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSurahPicker(false)}
                  className="h-7 w-7 rounded-full bg-secondary hover:bg-secondary/80 flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <X className="size-3.5" />
                </button>
              </div>

              {/* Picker Segmented Tabs: [ السور | الأجزاء | الصفحة ] */}
              <div className="grid grid-cols-3 gap-1 bg-secondary/60 p-1 rounded-xl border border-border text-xs font-bold shrink-0">
                <button
                  type="button"
                  onClick={() => setPickerTab('surahs')}
                  className={`py-1.5 rounded-lg transition-all cursor-pointer ${
                    pickerTab === 'surahs' ? 'bg-card text-emerald-400 shadow-sm' : 'text-muted-foreground'
                  }`}
                >
                  السور (١١٤)
                </button>
                <button
                  type="button"
                  onClick={() => setPickerTab('juz')}
                  className={`py-1.5 rounded-lg transition-all cursor-pointer ${
                    pickerTab === 'juz' ? 'bg-card text-emerald-400 shadow-sm' : 'text-muted-foreground'
                  }`}
                >
                  الأجزاء (٣٠)
                </button>
                <button
                  type="button"
                  onClick={() => setPickerTab('page')}
                  className={`py-1.5 rounded-lg transition-all cursor-pointer ${
                    pickerTab === 'page' ? 'bg-card text-emerald-400 shadow-sm' : 'text-muted-foreground'
                  }`}
                >
                  رقم الصفحة
                </button>
              </div>

              {/* Tab 1: Surahs List */}
              {pickerTab === 'surahs' && (
                <div className="space-y-3 flex-1 overflow-hidden flex flex-col min-h-0">
                  <div className="relative shrink-0">
                    <Search className="size-3.5 absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <input
                      type="text"
                      value={pickerSearch}
                      onChange={(e) => setPickerSearch(e.target.value)}
                      placeholder="ابحث عن اسم السورة..."
                      className="w-full pr-9 pl-3 py-2 bg-secondary/40 border border-border rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500 font-arabic-body"
                    />
                  </div>

                  <div 
                    onTouchMove={() => {
                      if (document.activeElement instanceof HTMLInputElement) {
                        document.activeElement.blur();
                      }
                    }}
                    className="overflow-y-auto overscroll-contain space-y-1 pr-1 flex-1 min-h-0 pb-16 touch-pan-y"
                  >
                    {filteredSurahs.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          onSelectSurah(s.id);
                          handlePageChange(s.pageStart, false);
                          setShowSurahPicker(false);
                        }}
                        className={`w-full p-2.5 rounded-xl border flex items-center justify-between gap-2 transition-all cursor-pointer text-xs ${
                          s.id === effectiveSurah.id
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-600 dark:text-emerald-400 font-bold'
                            : 'bg-secondary/20 border-border hover:bg-secondary/50 text-foreground'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="w-6 h-6 rounded-lg bg-secondary flex items-center justify-center font-mono text-[11px] font-bold">
                            {s.id}
                          </span>
                          <span>سورة {s.name}</span>
                          <span className="text-[10px] text-muted-foreground">({s.type === 'Meccan' ? 'مكية' : 'مدنية'})</span>
                        </div>
                        <div className="flex items-center gap-3 text-[11px] text-muted-foreground font-mono">
                          <span>{s.versesCount} آيات</span>
                          <span className="text-emerald-600 dark:text-emerald-400 font-bold">ص {s.pageStart}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Tab 2: Juz List */}
              {pickerTab === 'juz' && (
                <div className="overflow-y-auto overscroll-contain space-y-1.5 pr-1 flex-1 min-h-0 pb-16 touch-pan-y">
                  {JUZ_START_PAGES.map((j) => (
                    <button
                      key={j.juz}
                      type="button"
                      onClick={() => {
                        handlePageChange(j.page);
                        setShowSurahPicker(false);
                      }}
                      className={`w-full p-3 rounded-xl border flex items-center justify-between gap-2 transition-all cursor-pointer text-xs ${
                        j.juz === currentJuzNumber
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-600 dark:text-emerald-400 font-bold'
                          : 'bg-secondary/20 border-border hover:bg-secondary/50 text-foreground'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-lg bg-secondary flex items-center justify-center font-mono text-[11px] font-bold">
                          {j.juz}
                        </span>
                        <span>الجزء {j.juz}</span>
                      </div>
                      <span className="text-emerald-600 dark:text-emerald-400 font-mono font-bold">ص {j.page}</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Tab 3: Direct Page Jump */}
              {pickerTab === 'page' && (
                <div className="space-y-4 py-4">
                  <div className="p-3 rounded-2xl bg-secondary/50 border border-border/70 flex items-center justify-between text-xs">
                    <span className="text-muted-foreground font-medium">الصفحة الحالية المعروضة:</span>
                    <span className="font-extrabold text-emerald-600 dark:text-emerald-400 font-mono">صفحة {activePage} (سورة {effectiveSurah.name})</span>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-muted-foreground block">
                      أدخل رقم الصفحة (من 1 إلى 604):
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={604}
                      value={pageInputVal}
                      onChange={(e) => setPageInputVal(e.target.value)}
                      placeholder={`الحالية: ${activePage}`}
                      className="w-full p-3 bg-secondary/40 border border-border rounded-xl text-center font-mono text-lg font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const p = Number(pageInputVal);
                      if (p >= 1 && p <= 604) {
                        handlePageChange(p);
                        setShowSurahPicker(false);
                      }
                    }}
                    disabled={!pageInputVal || Number(pageInputVal) < 1 || Number(pageInputVal) > 604}
                    className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md transition-all disabled:opacity-40 cursor-pointer"
                  >
                    الانتقال إلى الصفحة
                  </button>
                </div>
              )}
            </div>
          </div>,
          document.body
        )}

      {/* 4. iOS NATIVE READING SETTINGS & TOOLS MODAL/SHEET (Portaled to Body with z-[10001]) */}
      {showToolsSheet &&
        createPortal(
          <div
            className="fixed inset-0 z-[10001] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-200"
            onClick={() => setShowToolsSheet(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-md bg-card/95 backdrop-blur-2xl border-t sm:border border-border/70 rounded-t-[2.2rem] sm:rounded-3xl p-5 space-y-4 shadow-2xl animate-in slide-in-from-bottom-6 duration-200 font-arabic-title max-h-[85vh] flex flex-col overscroll-contain text-right pb-safe transition-all"
              style={{
                bottom: 'var(--keyboard-height, 0px)',
                maxHeight: 'calc(90dvh - var(--keyboard-height, 0px))',
              }}
              dir="rtl" data-rtl-authored
            >
              {/* iOS Drag Handle */}
              <div className="w-12 h-1.5 bg-muted-foreground/30 rounded-full mx-auto -mt-2 shrink-0" />

              <div className="flex items-center justify-between border-b border-border pb-3">
                <div className="flex items-center gap-2">
                  <Settings2 className="size-4 text-emerald-400" />
                  <h3 className="text-sm font-bold text-foreground">إعدادات وخيارات القراءة</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowToolsSheet(false)}
                  className="h-7 w-7 rounded-full bg-secondary hover:bg-secondary/80 flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <X className="size-3.5" />
                </button>
              </div>

              {/* Page Display Layout Mode */}
              {viewMode === 'page' && (
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-muted-foreground block">نمط عرض الصفحات:</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPageLayout('single')}
                      className={`py-2 rounded-xl text-xs font-bold transition-all border ${
                        pageLayout === 'single'
                          ? 'bg-emerald-600 text-white border-emerald-500 shadow-sm'
                          : 'bg-secondary/40 text-muted-foreground border-border hover:bg-secondary'
                      }`}
                    >
                      صفحة واحدة بالمصحف
                    </button>
                    <button
                      type="button"
                      onClick={() => setPageLayout('all')}
                      className={`py-2 rounded-xl text-xs font-bold transition-all border ${
                        pageLayout === 'all'
                          ? 'bg-emerald-600 text-white border-emerald-500 shadow-sm'
                          : 'bg-secondary/40 text-muted-foreground border-border hover:bg-secondary'
                      }`}
                    >
                      جميع صفحات السورة
                    </button>
                  </div>
                </div>
              )}

              {/* Repeat Range Controls */}
              <div className="space-y-2 pt-2 border-t border-border">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-muted-foreground flex items-center gap-1.5">
                    <SlidersHorizontal className="size-3.5 text-emerald-400" />
                    <span>تحديد نطاق التكرار:</span>
                  </label>
                  <span className="text-xs text-emerald-400 font-bold">
                    من آية {startAyah} إلى {endAyah}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <span className="text-[10px] text-muted-foreground">من الآية:</span>
                    <select
                      value={startAyah}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        onStartAyahChange(val);
                        if (val > endAyah) onEndAyahChange(val);
                      }}
                      className="w-full h-9 bg-secondary text-xs font-bold rounded-xl px-2.5 border border-border"
                    >
                      {verses.map((a) => (
                        <option key={`start-${a.number}`} value={a.numberInSurah}>
                          الآية {a.numberInSurah}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <span className="text-[10px] text-muted-foreground">إلى الآية:</span>
                    <select
                      value={endAyah}
                      onChange={(e) => onEndAyahChange(Number(e.target.value))}
                      className="w-full h-9 bg-secondary text-xs font-bold rounded-xl px-2.5 border border-border"
                    >
                      {verses.map((a) => (
                        <option
                          key={`end-${a.number}`}
                          value={a.numberInSurah}
                          disabled={a.numberInSurah < startAyah}
                        >
                          الآية {a.numberInSurah}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Blind Mode Quick Toggle */}
              <div className="pt-2 border-t border-border flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-foreground block">اختبار الحفظ (تغطية الآيات)</span>
                  <span className="text-[11px] text-muted-foreground">إخفاء الكلمات لإتاحة التسميع الذاتي</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onChangeRepeatSettings({ ...repeatSettings, blindMode: !repeatSettings.blindMode })
                  }
                  className={`h-8 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                    repeatSettings.blindMode
                      ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                      : 'bg-secondary text-muted-foreground border-border'
                  }`}
                >
                  {repeatSettings.blindMode ? 'مُفعَّل' : 'مُعطَّل'}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowToolsSheet(false)}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md active:scale-95 transition-all cursor-pointer"
              >
                تم
              </button>
            </div>
          </div>,
          document.body
        )}

      {/* 5. MAIN QURAN READING CANVAS */}
      {viewMode === 'page' ? (
        <div className="space-y-4">
          {(() => {
            let pagesToRender: [number, Ayah[]][] = [];

            if (pageLayout === 'single') {
              pagesToRender = [[activePage, pageVerses]];
            } else {
              pagesToRender = Array.from(versesByPage.entries()).sort(([a], [b]) => a - b);
            }

            if (pageLayout === 'single' && (pageLoading || pageVerses.length === 0)) {
              if (isPageOffline && pageVerses.length === 0) {
                return (
                  <div className="p-10 text-center border border-dashed border-border/80 rounded-3xl space-y-3 bg-card/60 font-arabic-body">
                    <div className="size-14 rounded-full bg-secondary/80 flex items-center justify-center text-2xl mx-auto">
                      📵
                    </div>
                    <h3 className="text-sm font-bold text-foreground font-arabic-title">
                      هذه الصفحة لم تُحمَّل بعد بدون إنترنت
                    </h3>
                    <p className="text-xs text-muted-foreground max-w-xs mx-auto leading-relaxed">
                      افتح هذه الصفحة (صفحة {activePage}) مرة واحدة عند توفر اتصال بالإنترنت لتحميلها وحفظها للاستخدام أوفلاين.
                    </p>
                  </div>
                );
              }
              return (
                <div className="p-8 text-center text-xs font-bold text-muted-foreground border border-dashed border-border rounded-3xl space-y-3 bg-card/60">
                  <p className="text-sm">جاري تحميل آيات صفحة {activePage}...</p>
                </div>
              );
            }

            if (pagesToRender.length === 0) {
              return (
                <div className="p-8 text-center text-xs font-bold text-muted-foreground border border-dashed border-border rounded-3xl space-y-3 bg-card/60">
                  <p className="text-sm">جاري تحميل آيات سورة {effectiveSurah.name}...</p>
                  <button
                    type="button"
                    onClick={() => handlePageChange(effectiveSurah.pageStart)}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs cursor-pointer shadow-md transition-all"
                  >
                    الانتقال لبداية سورة {effectiveSurah.name} (ص {effectiveSurah.pageStart})
                  </button>
                </div>
              );
            }

            return (
              <>
                {/* Standard Inline Page View (When not in fullscreen) */}
                {!isFullscreen &&
                  pagesToRender.map(([pageNum, pageAyahs]) => {
                    const firstSurahOnPage = pageAyahs.length > 0
                      ? (SURAHS.find((s) => s.id === pageAyahs[0].surahNumber) || getSurahForPage(pageNum))
                      : getSurahForPage(pageNum);

                    return (
                      <div
                        key={pageNum}
                        onTouchStart={handleTouchStart}
                        onTouchMove={handleTouchMove}
                        onTouchEnd={handleTouchEnd}
                        onDoubleClick={() => setIsFullscreen(true)}
                        className="px-5 py-5 sm:px-6 sm:py-6 rounded-[20px] bg-card relative space-y-3 transition-all touch-pan-y"
                      >
                        {/* Breadcrumb + Swipe Hint Bar */}
                        <div className="pb-2 mb-1 flex items-center justify-between text-[11px] text-muted-foreground font-arabic-title font-bold border-b border-border/40">
                          <span className="flex items-center gap-1 text-amber-600 dark:text-amber-400 font-extrabold">
                            <BookOpen className="size-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                            <span>سورة {firstSurahOnPage.name}</span>
                            <span className="text-muted-foreground/60 font-normal">•</span>
                            <span className="px-1.5 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-300 font-extrabold text-[10px]">{pageNum}</span>
                          </span>
                          <span className="text-[10px] text-muted-foreground/70 flex items-center gap-1 select-none">
                            <span>←</span>
                            <span>اسحب للتنقل بين الصفحات</span>
                            <span>→</span>
                          </span>
                          <span className="text-foreground/60 font-mono text-[10px]">
                            الجزء {firstSurahOnPage.juzStart}
                          </span>
                        </div>

                        {/* Continuous Mushaf Page Text with multi-surah banners */}
                        <div className="dir-rtl text-justify font-arabic-quran text-2xl sm:text-3xl leading-[2.4] sm:leading-[2.8] text-foreground tracking-normal select-none font-bold">
                          {pageAyahs.map((ayah, idx) => {
                            const ayahSurah = SURAHS.find((s) => s.id === ayah.surahNumber) || firstSurahOnPage;
                            const prevAyah = pageAyahs[idx - 1];
                            const isNewSurahStart = ayah.numberInSurah === 1 || (prevAyah && prevAyah.surahNumber !== ayah.surahNumber && ayah.numberInSurah === 1);

                            const isActive = currentAyahIndex === ayah.numberInSurah && (surahNumber === ayah.surahNumber || effectiveSurah.id === ayah.surahNumber);
                            const inStudyRange = startAyah <= ayah.numberInSurah && ayah.numberInSurah <= endAyah && surahNumber === ayah.surahNumber;
                            const mastery = getVerseMastery ? getVerseMastery(ayahSurah.id, ayah.numberInSurah) : null;
                            const isMemorized = mastery?.status === 'memorized';

                            const isMemMarker = memorizationMarker?.surahNumber === ayahSurah.id && memorizationMarker?.ayahNumber === ayah.numberInSurah;
                            const isReadMarker = readingMarker?.surahNumber === ayahSurah.id && readingMarker?.ayahNumber === ayah.numberInSurah;
                            const isMemWirdEnd = ayah.numberInSurah === endAyah && surahNumber === ayah.surahNumber;
                            const words = ayah.textUthmani.trim().split(/\s+/);

                            return (
                              <React.Fragment key={`${ayah.surahNumber}-${ayah.numberInSurah}-${ayah.number}`}>
                                {isNewSurahStart && (
                                  <div className="w-full block my-3">
                                    <div className="p-2.5 sm:p-3 rounded-xl bg-gradient-to-r from-amber-100/80 via-amber-50/95 to-amber-100/80 dark:from-amber-950/35 dark:via-zinc-900/90 dark:to-amber-950/35 border border-amber-300/70 dark:border-amber-500/30 text-center space-y-0.5 shadow-xs dark:shadow-md font-arabic-title">
                                      <div className="text-lg sm:text-2xl font-extrabold text-amber-900 dark:text-amber-200 tracking-wide">
                                        سُورَةُ {ayahSurah.name}
                                      </div>
                                      <div className="text-[10px] text-amber-800/90 dark:text-amber-400 font-bold flex items-center justify-center gap-3">
                                        <span>{ayahSurah.type === 'Meccan' ? 'مَكِّيَّةٌ' : 'مَدَنِيَّةٌ'}</span>
                                        <span>•</span>
                                        <span>آيَاتُهَا {ayahSurah.versesCount}</span>
                                      </div>
                                    </div>

                                    {ayahSurah.id !== 9 && ayahSurah.id !== 1 && (
                                      <div className="text-center py-1 font-arabic-quran text-xl sm:text-2xl text-foreground/90 select-none tracking-normal">
                                        بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                                      </div>
                                    )}
                                  </div>
                                )}

                                {hiddenAyahs.has(ayah.number) ? (
                                  <span
                                    onClick={() => {
                                      setHiddenAyahs((prev) => {
                                        const next = new Set(prev);
                                        next.delete(ayah.number);
                                        return next;
                                      });
                                    }}
                                    className="inline-flex items-center gap-1 mx-1 px-2.5 py-0.5 rounded-full bg-secondary/80 border border-border/70 text-xs font-bold text-muted-foreground cursor-pointer hover:bg-secondary transition-all select-none align-middle shadow-sm"
                                    title="اضغط لإظهار الآية"
                                  >
                                    <EyeOff className="size-3 text-muted-foreground" />
                                    <span>﴿{ayah.numberInSurah}﴾ [مخفية - اضغط للإظهار]</span>
                                  </span>
                                ) : (
                                  <>
                                    <span
                                      id={`ayah-${ayah.surahNumber}-${ayah.numberInSurah}`}
                                      data-ayah={ayah.numberInSurah}
                                      onClick={() => {
                                        if (wasLongPress(ayah.numberInSurah)) return;
                                        if (ayah.surahNumber !== surahNumber) onSelectSurah(ayah.surahNumber);
                                        onSelectAyah(ayah.numberInSurah);
                                      }}
                                      onPointerDown={(e) => startLongPress(e, ayah.numberInSurah, ayahSurah, pageAyahs)}
                                      onPointerUp={cancelLongPress}
                                      onPointerCancel={cancelLongPress}
                                      onPointerMove={handleAyahPointerMove}
                                      onContextMenu={(e) => openAyahContextMenu(e, ayah.numberInSurah, ayahSurah, pageAyahs)}
                                      className={`inline cursor-pointer rounded px-0.5 transition-colors tracking-normal font-bold ${
                                        isMemMarker && isReadMarker
                                          ? 'bg-gradient-to-r from-amber-500/20 to-indigo-500/20 text-foreground border-b-2 border-amber-400'
                                          : isMemMarker
                                          ? 'bg-amber-500/15 text-foreground border-b-2 border-amber-500'
                                          : isReadMarker
                                          ? 'bg-indigo-500/15 text-foreground border-b-2 border-indigo-500'
                                          : isActive
                                          ? 'border-b-2 border-emerald-500/80 dark:border-emerald-400/80 bg-emerald-500/10 text-foreground'
                                          : inStudyRange
                                          ? 'bg-secondary/40 border-b border-zinc-500/40'
                                          : 'hover:bg-accent/30'
                                      } ${
                                        pressingAyah === ayah.numberInSurah
                                          ? 'bg-emerald-500/20 border-b-2 border-emerald-400'
                                          : ''
                                      }`}
                                    >
                                      {repeatSettings.blindMode && (isActive ? isDelaying : !isAudioPlaying) ? (
                                        words.map((w, wIdx) => (
                                          <span
                                            key={wIdx}
                                            className="inline mx-1 px-1 rounded transition-all duration-300 text-indigo-400/20 bg-indigo-500/20 border border-indigo-500/30 blur-[6px] hover:blur-none hover:text-foreground hover:bg-transparent select-none cursor-pointer"
                                          >
                                            {w}{' '}
                                          </span>
                                        ))
                                      ) : showTajweed ? (
                                        renderTajweedText(ayah.textUthmani)
                                      ) : (
                                        ayah.textUthmani
                                      )}
                                    </span>
                                    <span
                                      onClick={() => {
                                        if (wasLongPress(ayah.numberInSurah)) return;
                                        if (ayah.surahNumber !== surahNumber) onSelectSurah(ayah.surahNumber);
                                        onSelectAyah(ayah.numberInSurah);
                                      }}
                                      onPointerDown={(e) => startLongPress(e, ayah.numberInSurah, ayahSurah, pageAyahs)}
                                      onPointerUp={cancelLongPress}
                                      onPointerCancel={cancelLongPress}
                                      onPointerMove={handleAyahPointerMove}
                                      onContextMenu={(e) => e.preventDefault()}
                                      className={`inline-flex items-center justify-center min-w-[2rem] h-6 sm:h-7 px-1.5 mx-1 rounded-full text-xs font-bold font-mono align-middle cursor-pointer transition-colors whitespace-nowrap select-none ${
                                        isMemWirdEnd
                                          ? 'bg-amber-600 text-white font-black ring-1 ring-amber-500/50'
                                          : isMemMarker
                                          ? 'bg-amber-500 text-zinc-950 font-black shadow-sm'
                                          : isReadMarker
                                          ? 'bg-indigo-600 text-white font-black shadow-sm'
                                          : isMemorized
                                          ? 'bg-amber-500/10 text-amber-300 border border-amber-500/40'
                                          : inStudyRange
                                          ? 'bg-secondary text-foreground border border-zinc-700'
                                          : 'border border-border/70 text-muted-foreground bg-secondary/30 hover:bg-secondary/60'
                                      }`}
                                    >
                                      ﴿{ayah.numberInSurah}﴾
                                    </span>
                                  </>
                                )}
                              </React.Fragment>
                            );
                          })}
                        </div>

                        {/* Active Ayah Quick Actions in Page Mode */}
                        {pageAyahs.some((a) => a.numberInSurah === currentAyahIndex && a.surahNumber === surahNumber) && (
                          <>
                            <div className="border-t border-border/40 pt-2 flex items-center justify-between gap-2 flex-wrap text-xs">
                              <div className="flex items-center gap-1.5 p-0.5 rounded-xl bg-secondary/60 border border-border/50">
                                <span className="text-[11px] font-bold text-foreground px-2 py-0.5">
                                  آية {currentAyahIndex}:
                                </span>

                                {onBookmarkAyah && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      const target = pageAyahs.find((a) => a.numberInSurah === currentAyahIndex && a.surahNumber === surahNumber);
                                      if (target) {
                                        const sMeta = SURAHS.find((s) => s.id === target.surahNumber) || firstSurahOnPage;
                                        onBookmarkAyah(sMeta.name, sMeta.id, target.numberInSurah, target.textUthmani);
                                        showBookmarkToast(sMeta.name, target.numberInSurah);
                                      }
                                    }}
                                    className="px-2 py-0.5 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 active:scale-95 cursor-pointer text-amber-400 hover:bg-amber-500/15"
                                    title="حفظ الآية في دفتر علامات القرآن بالملاحظات"
                                  >
                                    <BookmarkPlus className="size-3" />
                                    <span>حفظ بالملاحظات</span>
                                  </button>
                                )}

                                {onSetMemorizationMarker && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      const target = pageAyahs.find((a) => a.numberInSurah === currentAyahIndex && a.surahNumber === surahNumber);
                                      if (target) {
                                        onSetMemorizationMarker(target.surahNumber, target.numberInSurah, target.page);
                                      }
                                    }}
                                    className={`px-2 py-0.5 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 active:scale-95 cursor-pointer ${
                                      memorizationMarker?.surahNumber === surahNumber && memorizationMarker?.ayahNumber === currentAyahIndex
                                        ? 'bg-amber-600 text-white shadow-sm'
                                        : 'text-amber-400 hover:bg-amber-500/15'
                                    }`}
                                  >
                                    <Target className="size-3" />
                                    <span>{memorizationMarker?.surahNumber === surahNumber && memorizationMarker?.ayahNumber === currentAyahIndex ? '✓ موضع الحفظ' : 'موضع الحفظ'}</span>
                                  </button>
                                )}

                                {onSetReadingMarker && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      const target = pageAyahs.find((a) => a.numberInSurah === currentAyahIndex && a.surahNumber === surahNumber);
                                      if (target) {
                                        onSetReadingMarker(target.surahNumber, target.numberInSurah, target.page);
                                      }
                                    }}
                                    className={`px-2 py-0.5 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 active:scale-95 cursor-pointer ${
                                      readingMarker?.surahNumber === surahNumber && readingMarker?.ayahNumber === currentAyahIndex
                                        ? 'bg-indigo-600 text-white shadow-sm'
                                        : 'text-indigo-400 hover:bg-indigo-500/15'
                                    }`}
                                  >
                                    <Bookmark className="size-3" />
                                    <span>{readingMarker?.surahNumber === surahNumber && readingMarker?.ayahNumber === currentAyahIndex ? '✓ موضع التلاوة' : 'موضع التلاوة'}</span>
                                  </button>
                                )}
                              </div>

                              {onMarkMemorized && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onMarkMemorized(surahNumber, currentAyahIndex, currentAyahIndex);
                                  }}
                                  className={`px-2 py-1 rounded-lg font-bold border text-[11px] flex items-center gap-1 active:scale-95 cursor-pointer transition-all ${
                                    getVerseMastery?.(surahNumber, currentAyahIndex)?.status === 'memorized'
                                      ? 'bg-amber-500 text-black border-amber-500 shadow-sm'
                                      : 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border-amber-500/25'
                                  }`}
                                >
                                  <Award className={`size-3 ${getVerseMastery?.(surahNumber, currentAyahIndex)?.status === 'memorized' ? 'text-black' : 'text-amber-400'}`} />
                                  <span>{getVerseMastery?.(surahNumber, currentAyahIndex)?.status === 'memorized' ? '✓ مُتقَن' : 'اعتماد كمُتقَن'}</span>
                                </button>
                              )}
                            </div>

                            {showTranslation && (
                              <div className="text-xs text-foreground/90 leading-relaxed border-t border-border/30 pt-2 text-right dir-rtl font-arabic-body bg-secondary/30 p-2.5 rounded-xl border border-border/40">
                                <span className="font-bold text-amber-400 block mb-0.5 text-[11px]">التفسير الميسر (آية {currentAyahIndex}):</span>
                                {pageAyahs.find((a) => a.numberInSurah === currentAyahIndex && a.surahNumber === surahNumber)?.translation}
                              </div>
                            )}
                          </>
                        )}

                        {/* Slim bottom footer */}
                        <div className="border-t border-border/30 pt-1.5 flex items-center justify-center text-[10px] text-muted-foreground/60 font-arabic-title font-bold select-none">
                          <span>ـ {pageNum} ـ</span>
                        </div>
                      </div>
                    );
                  })}

                {/* DEDICATED IMMERSIVE FULLSCREEN MUSHAF PORTAL (Fills entire screen on PC & Mobile) */}
                {isFullscreen &&
                  createPortal(
                    <div
                      ref={fullscreenScrollRef}
                      dir="rtl" data-rtl-authored
                      className="fixed inset-0 z-[9999] bg-background/98 text-foreground flex flex-col overflow-y-auto selection:bg-emerald-500/30 font-arabic-title animate-in fade-in duration-200"
                    >
                      {/* Desktop Fullscreen Sticky Header Controls (Hidden on Mobile to Avoid Notch / Status Bar Overlap) */}
                      <header className="hidden sm:flex sticky top-0 z-30 bg-background/90 backdrop-blur-2xl border-b border-border/40 px-3 sm:px-6 py-2.5 items-center justify-between gap-2 shadow-sm font-arabic-title">
                        {/* Right: Surah & Page Selector Button */}
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setShowSurahPicker(true)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-secondary/80 hover:bg-secondary border border-border text-xs font-bold text-foreground transition-all cursor-pointer active:scale-95 shadow-sm"
                            title={`سورة ${effectiveSurah.name} (ص ${activePage})`}
                          >
                            <Book className="size-4 text-emerald-600 dark:text-emerald-400" />
                            <span className="font-bold">سورة {effectiveSurah.name}</span>
                            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-mono">ص {activePage}</span>
                            <ChevronDown className="size-3 text-muted-foreground" />
                          </button>

                          <span className="hidden md:inline-flex px-2 py-1 rounded-lg bg-secondary/50 text-[11px] font-bold text-muted-foreground font-mono">
                            الجزء {currentJuzNumber}
                          </span>
                        </div>

                        {/* Center: Quick Page Navigator */}
                        <div className="flex items-center gap-1 text-xs font-bold">
                          <button
                            type="button"
                            onClick={() => activePage > 1 && handlePageChange(activePage - 1)}
                            disabled={activePage <= 1}
                            className="h-8 px-2.5 rounded-xl bg-secondary/70 hover:bg-secondary disabled:opacity-30 flex items-center gap-1 text-xs font-bold transition-all border border-border cursor-pointer active:scale-95"
                            title="الصفحة السابقة (ArrowLeft)"
                          >
                            <ChevronRight className="size-3.5" />
                            <span className="hidden sm:inline">السابقة</span>
                          </button>

                          <span className="px-2 font-mono font-bold text-xs text-amber-400 min-w-[65px] text-center">
                            ص {activePage}
                          </span>

                          <button
                            type="button"
                            onClick={() => activePage < 604 && handlePageChange(activePage + 1)}
                            disabled={activePage >= 604}
                            className="h-8 px-2.5 rounded-xl bg-secondary/70 hover:bg-secondary disabled:opacity-30 flex items-center gap-1 text-xs font-bold transition-all border border-border cursor-pointer active:scale-95"
                            title="الصفحة التالية (ArrowRight)"
                          >
                            <span className="hidden sm:inline">التالية</span>
                            <ChevronLeft className="size-3.5" />
                          </button>
                        </div>

                        {/* Left: Font Scaling, Tajweed, Tafsir & Exit Button */}
                        <div className="flex items-center gap-1.5">
                          {/* Font Scaler */}
                          <div className="flex items-center bg-secondary/60 rounded-xl p-0.5 border border-border text-xs">
                            <button
                              type="button"
                              onClick={() => updateFontSizeScale(-0.1)}
                              className="h-7 w-7 rounded-lg hover:bg-secondary flex items-center justify-center font-bold text-muted-foreground hover:text-foreground cursor-pointer"
                              title="تصغير الخط (-)" aria-label="تصغير الخط (-)"
                            >
                              <ZoomOut className="size-3.5" />
                            </button>
                            <span className="text-[10px] font-mono text-muted-foreground px-1.5">
                              {Math.round(fontSizeScale * 100)}%
                            </span>
                            <button
                              type="button"
                              onClick={() => updateFontSizeScale(0.1)}
                              className="h-7 w-7 rounded-lg hover:bg-secondary flex items-center justify-center font-bold text-muted-foreground hover:text-foreground cursor-pointer"
                              title="تكبير الخط (+)" aria-label="تكبير الخط (+)"
                            >
                              <ZoomIn className="size-3.5" />
                            </button>
                          </div>

                          {/* Tajweed Toggle */}
                          <button
                            type="button"
                            onClick={() => setShowTajweed(!showTajweed)}
                            className={`h-8 px-2.5 rounded-xl border text-xs font-bold flex items-center gap-1 transition-all cursor-pointer ${
                              showTajweed
                                ? 'bg-emerald-600 text-white border-emerald-500 shadow-sm'
                                : 'bg-secondary/70 text-muted-foreground border-border hover:bg-secondary'
                            }`}
                            title="تلوين أحرف التجويد"
                          >
                            <Palette className="size-3.5" />
                            <span className="hidden md:inline text-[11px]">التجويد</span>
                          </button>

                          {/* Tafsir Toggle */}
                          <button
                            type="button"
                            onClick={() => setShowTranslation(!showTranslation)}
                            className={`h-8 px-2.5 rounded-xl border text-xs font-bold flex items-center gap-1 transition-all cursor-pointer ${
                              showTranslation
                                ? 'bg-amber-600 text-white border-amber-500 shadow-sm'
                                : 'bg-secondary/70 text-muted-foreground border-border hover:bg-secondary'
                            }`}
                            title="عرض التفسير الميسر"
                          >
                            <BookOpen className="size-3.5" />
                            <span className="hidden md:inline text-[11px]">التفسير</span>
                          </button>

                          {/* Exit Fullscreen Button */}
                          <button
                            type="button"
                            onClick={() => setIsFullscreen(false)}
                            className="h-8 px-3 rounded-xl bg-red-600/90 hover:bg-red-600 text-white font-bold text-xs flex items-center gap-1.5 shadow-md active:scale-95 transition-all cursor-pointer"
                            title="إلغاء وضع ملء الشاشة (Esc)"
                          >
                            <Minimize2 className="size-3.5" />
                            <span>خروج</span>
                          </button>
                        </div>
                      </header>

                      {/* Fullscreen Mushaf Canvas (Centered, Proportional, Vertically Distributed) */}
                      <main
                        onTouchStart={handleTouchStart}
                        onTouchMove={handleTouchMove}
                        onTouchEnd={handleTouchEnd}
                        className="flex-1 w-full max-w-4xl mx-auto px-1.5 sm:px-8 pt-[max(env(safe-area-inset-top),16px)] pb-[calc(108px+env(safe-area-inset-bottom))] flex flex-col justify-between my-auto space-y-6 touch-pan-y"
                      >
                        {pagesToRender.map(([pageNum, pageAyahs]) => {
                          const firstSurahOnPage = pageAyahs.length > 0
                            ? (SURAHS.find((s) => s.id === pageAyahs[0].surahNumber) || getSurahForPage(pageNum))
                            : getSurahForPage(pageNum);

                          return (
                            <div
                              key={`fs-${pageNum}`}
                              className="w-full flex-1 flex flex-col justify-between rounded-[20px] bg-card/60 px-5 py-5 sm:p-8 md:p-10 space-y-4 sm:space-y-6"
                            >
                              {/* Fullscreen Mushaf Text (Dynamically scaled & pinchable) */}
                              <div
                                className="dir-rtl text-justify font-arabic-quran text-foreground tracking-normal select-none font-bold flex-1 flex flex-col justify-evenly my-auto text-xl sm:text-3xl"
                                style={{
                                  fontSize: `calc(1.35rem * ${fontSizeScale})`,
                                  lineHeight: `calc(2.45 * ${fontSizeScale})`,
                                }}
                              >
                                <div>
                                  {pageAyahs.map((ayah, idx) => {
                                    const ayahSurah = SURAHS.find((s) => s.id === ayah.surahNumber) || firstSurahOnPage;
                                    const prevAyah = pageAyahs[idx - 1];
                                    const isNewSurahStart = ayah.numberInSurah === 1 || (prevAyah && prevAyah.surahNumber !== ayah.surahNumber && ayah.numberInSurah === 1);

                                    const isActive = currentAyahIndex === ayah.numberInSurah && (surahNumber === ayah.surahNumber || effectiveSurah.id === ayah.surahNumber);
                                    const inStudyRange = startAyah <= ayah.numberInSurah && ayah.numberInSurah <= endAyah && surahNumber === ayah.surahNumber;
                                    const mastery = getVerseMastery ? getVerseMastery(ayahSurah.id, ayah.numberInSurah) : null;
                                    const isMemorized = mastery?.status === 'memorized';

                                    const isMemMarker = memorizationMarker?.surahNumber === ayahSurah.id && memorizationMarker?.ayahNumber === ayah.numberInSurah;
                                    const isReadMarker = readingMarker?.surahNumber === ayahSurah.id && readingMarker?.ayahNumber === ayah.numberInSurah;
                                    const isMemWirdEnd = ayah.numberInSurah === endAyah && surahNumber === ayah.surahNumber;
                                    const words = ayah.textUthmani.trim().split(/\s+/);

                                    return (
                                      <React.Fragment key={`fs-${ayah.surahNumber}-${ayah.numberInSurah}-${ayah.number}`}>
                                        {isNewSurahStart && (
                                          <div className="w-full block my-3">
                                            <div className="p-2.5 sm:p-4 rounded-2xl bg-gradient-to-r from-amber-100/85 via-amber-50 to-amber-100/85 dark:from-amber-950/35 dark:via-zinc-900/90 dark:to-amber-950/35 border border-amber-300/70 dark:border-amber-500/30 text-center space-y-1 shadow-xs dark:shadow-lg font-arabic-title">
                                              <div className="text-xl sm:text-3xl font-extrabold text-amber-900 dark:text-amber-200 tracking-wide">
                                                سُورَةُ {ayahSurah.name}
                                              </div>
                                              <div className="text-xs text-amber-800/90 dark:text-amber-400 font-bold flex items-center justify-center gap-3">
                                                <span>{ayahSurah.type === 'Meccan' ? 'مَكِّيَّةٌ' : 'مَدَنِيَّةٌ'}</span>
                                                <span>•</span>
                                                <span>آيَاتُهَا {ayahSurah.versesCount}</span>
                                              </div>
                                            </div>
                                            {ayahSurah.id !== 9 && ayahSurah.id !== 1 && (
                                              <div className="text-center py-2 font-arabic-quran text-xl sm:text-2xl text-foreground/90 select-none tracking-normal">
                                                بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                                              </div>
                                            )}
                                          </div>
                                        )}

                                        {hiddenAyahs.has(ayah.number) ? (
                                          <span
                                            onClick={() => {
                                              setHiddenAyahs((prev) => {
                                                const next = new Set(prev);
                                                next.delete(ayah.number);
                                                return next;
                                              });
                                            }}
                                            className="inline-flex items-center gap-1 mx-1 px-2.5 py-0.5 rounded-full bg-secondary/80 border border-border/70 text-xs font-bold text-muted-foreground cursor-pointer hover:bg-secondary transition-all select-none align-middle shadow-sm"
                                            title="اضغط لإظهار الآية"
                                          >
                                            <EyeOff className="size-3 text-muted-foreground" />
                                            <span>﴿{ayah.numberInSurah}﴾ [مخفية]</span>
                                          </span>
                                        ) : (
                                          <>
                                            <span
                                              id={`fs-ayah-${ayah.surahNumber}-${ayah.numberInSurah}`}
                                              data-ayah={ayah.numberInSurah}
                                              onClick={() => {
                                                if (wasLongPress(ayah.numberInSurah)) return;
                                                if (ayah.surahNumber !== surahNumber) onSelectSurah(ayah.surahNumber);
                                                onSelectAyah(ayah.numberInSurah);
                                              }}
                                              onPointerDown={(e) => startLongPress(e, ayah.numberInSurah, ayahSurah, pageAyahs)}
                                              onPointerUp={cancelLongPress}
                                              onPointerCancel={cancelLongPress}
                                              onPointerMove={handleAyahPointerMove}
                                              onContextMenu={(e) => openAyahContextMenu(e, ayah.numberInSurah, ayahSurah, pageAyahs)}
                                              className={`inline cursor-pointer rounded px-0.5 transition-colors tracking-normal font-bold ${
                                                isMemMarker && isReadMarker
                                                  ? 'bg-gradient-to-r from-amber-500/20 to-indigo-500/20 text-foreground border-b-2 border-amber-400'
                                                  : isMemMarker
                                                  ? 'bg-amber-500/15 text-foreground border-b-2 border-amber-500'
                                                  : isReadMarker
                                                  ? 'bg-indigo-500/15 text-foreground border-b-2 border-indigo-500'
                                                  : isActive
                                                  ? 'border-b-2 border-emerald-500/80 dark:border-emerald-400/80 bg-emerald-500/10 text-foreground'
                                                  : inStudyRange
                                                  ? 'bg-secondary/40 border-b border-zinc-500/40'
                                                  : 'hover:bg-accent/30'
                                              } ${
                                                pressingAyah === ayah.numberInSurah
                                                  ? 'bg-emerald-500/20 border-b-2 border-emerald-400'
                                                  : ''
                                              }`}
                                            >
                                              {repeatSettings.blindMode && (isActive ? isDelaying : !isAudioPlaying) ? (
                                                words.map((w, wIdx) => (
                                                  <span
                                                    key={wIdx}
                                                    className="inline mx-1 px-1 rounded transition-all duration-300 text-indigo-400/20 bg-indigo-500/20 border border-indigo-500/30 blur-[6px] hover:blur-none hover:text-foreground hover:bg-transparent select-none cursor-pointer"
                                                  >
                                                    {w}{' '}
                                                  </span>
                                                ))
                                              ) : showTajweed ? (
                                                renderTajweedText(ayah.textUthmani)
                                              ) : (
                                                ayah.textUthmani
                                              )}
                                            </span>
                                            <span
                                              onClick={() => {
                                                if (wasLongPress(ayah.numberInSurah)) return;
                                                if (ayah.surahNumber !== surahNumber) onSelectSurah(ayah.surahNumber);
                                                onSelectAyah(ayah.numberInSurah);
                                              }}
                                              onPointerDown={(e) => startLongPress(e, ayah.numberInSurah, ayahSurah, pageAyahs)}
                                              onPointerUp={cancelLongPress}
                                              onPointerCancel={cancelLongPress}
                                              onPointerMove={handleAyahPointerMove}
                                              onContextMenu={(e) => e.preventDefault()}
                                              className={`inline-flex items-center justify-center min-w-[2rem] h-6 sm:h-8 px-1.5 mx-1 rounded-full text-xs font-bold font-mono align-middle cursor-pointer transition-colors whitespace-nowrap select-none ${
                                                isMemWirdEnd
                                                  ? 'bg-amber-600 text-white font-black ring-1 ring-amber-500/50'
                                                  : isMemMarker
                                                  ? 'bg-amber-500 text-zinc-950 font-black shadow-sm'
                                                  : isReadMarker
                                                  ? 'bg-indigo-600 text-white font-black shadow-sm'
                                                  : isMemorized
                                                  ? 'bg-amber-500/10 text-amber-300 border border-amber-500/40'
                                                  : inStudyRange
                                                  ? 'bg-secondary text-foreground border border-zinc-700'
                                                  : 'border border-border/70 text-muted-foreground bg-secondary/30 hover:bg-secondary/60'
                                              }`}
                                            >
                                              ﴿{ayah.numberInSurah}﴾
                                            </span>
                                          </>
                                        )}
                                      </React.Fragment>
                                    );
                                  })}
                                </div>
                              </div>

                              {/* Fullscreen Active Ayah Quick Actions */}
                              {pageAyahs.some((a) => a.numberInSurah === currentAyahIndex && a.surahNumber === surahNumber) && (
                                <div className="border-t border-border/40 pt-3 flex items-center justify-between gap-2 flex-wrap text-xs">
                                  <div className="flex items-center gap-1.5 p-1 rounded-xl bg-secondary/70 border border-border/50">
                                    <span className="text-xs font-bold text-foreground px-2">
                                      آية {currentAyahIndex}:
                                    </span>

                                    {onBookmarkAyah && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          const target = pageAyahs.find((a) => a.numberInSurah === currentAyahIndex && a.surahNumber === surahNumber);
                                          if (target) {
                                            const sMeta = SURAHS.find((s) => s.id === target.surahNumber) || firstSurahOnPage;
                                            onBookmarkAyah(sMeta.name, sMeta.id, target.numberInSurah, target.textUthmani);
                                            showBookmarkToast(sMeta.name, target.numberInSurah);
                                          }
                                        }}
                                        className="px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 active:scale-95 cursor-pointer text-amber-400 hover:bg-amber-500/15"
                                        title="حفظ الآية في دفتر علامات القرآن بالملاحظات"
                                      >
                                        <BookmarkPlus className="size-3.5" />
                                        <span>حفظ بالملاحظات</span>
                                      </button>
                                    )}

                                    {onSetMemorizationMarker && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          const target = pageAyahs.find((a) => a.numberInSurah === currentAyahIndex && a.surahNumber === surahNumber);
                                          if (target) {
                                            onSetMemorizationMarker(target.surahNumber, target.numberInSurah, target.page);
                                          }
                                        }}
                                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 active:scale-95 cursor-pointer ${
                                          memorizationMarker?.surahNumber === surahNumber && memorizationMarker?.ayahNumber === currentAyahIndex
                                            ? 'bg-amber-600 text-white shadow-sm'
                                            : 'text-amber-400 hover:bg-amber-500/15'
                                        }`}
                                      >
                                        <Target className="size-3.5" />
                                        <span>{memorizationMarker?.surahNumber === surahNumber && memorizationMarker?.ayahNumber === currentAyahIndex ? '✓ موضع الحفظ' : 'موضع الحفظ'}</span>
                                      </button>
                                    )}

                                    {onSetReadingMarker && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          const target = pageAyahs.find((a) => a.numberInSurah === currentAyahIndex && a.surahNumber === surahNumber);
                                          if (target) {
                                            onSetReadingMarker(target.surahNumber, target.numberInSurah, target.page);
                                          }
                                        }}
                                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 active:scale-95 cursor-pointer ${
                                          readingMarker?.surahNumber === surahNumber && readingMarker?.ayahNumber === currentAyahIndex
                                            ? 'bg-indigo-600 text-white shadow-sm'
                                            : 'text-indigo-400 hover:bg-indigo-500/15'
                                        }`}
                                      >
                                        <Bookmark className="size-3.5" />
                                        <span>{readingMarker?.surahNumber === surahNumber && readingMarker?.ayahNumber === currentAyahIndex ? '✓ موضع التلاوة' : 'موضع التلاوة'}</span>
                                      </button>
                                    )}
                                  </div>

                                  {onMarkMemorized && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onMarkMemorized(surahNumber, currentAyahIndex, currentAyahIndex);
                                      }}
                                      className={`px-3 py-1.5 rounded-xl font-bold border text-xs flex items-center gap-1.5 active:scale-95 cursor-pointer transition-all ${
                                        getVerseMastery?.(surahNumber, currentAyahIndex)?.status === 'memorized'
                                          ? 'bg-amber-500 text-black border-amber-500 shadow-sm'
                                          : 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border-amber-500/25'
                                      }`}
                                    >
                                      <Award className={`size-3.5 ${getVerseMastery?.(surahNumber, currentAyahIndex)?.status === 'memorized' ? 'text-black' : 'text-amber-400'}`} />
                                      <span>{getVerseMastery?.(surahNumber, currentAyahIndex)?.status === 'memorized' ? '✓ مُتقَن' : 'اعتماد كمُتقَن'}</span>
                                    </button>
                                  )}
                                </div>
                              )}

                              {/* Tafsir in Fullscreen */}
                              {showTranslation && (
                                <div className="text-xs sm:text-sm text-foreground/90 leading-relaxed border-t border-border/30 pt-3 text-right dir-rtl font-arabic-body bg-secondary/30 p-3 rounded-2xl border border-border/40">
                                  <span className="font-bold text-amber-600 dark:text-amber-400 block mb-1 text-xs">التفسير الميسر (آية {currentAyahIndex}):</span>
                                  {pageAyahs.find((a) => a.numberInSurah === currentAyahIndex && a.surahNumber === surahNumber)?.translation}
                                </div>
                              )}

                              {/* Fullscreen Page Footer Ornament */}
                              <div className="border-t border-border/30 pt-3 flex items-center justify-between text-xs text-muted-foreground/70 font-arabic-title select-none">
                                <span>سورة {firstSurahOnPage.name}</span>
                                <span className="font-bold text-amber-600 dark:text-amber-400 font-mono text-sm">ـ {pageNum} ـ</span>
                                <span>الجزء {firstSurahOnPage.juzStart}</span>
                              </div>
                            </div>
                          );
                        })}
                      </main>

                      {/* Mobile Fullscreen Floating Audio & Navigation Pill (Identical to AudioPlayerBar) */}
                      <div
                        dir="rtl" data-rtl-authored
                        className={`fixed z-50 sm:hidden font-arabic-title text-foreground
                          transition-all duration-500 ease-[cubic-bezier(0.25,1,0.3,1)] will-change-transform
                          bottom-[calc(16px+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2
                          w-[calc(100%-24px)] max-w-[440px] h-[68px] rounded-[34px] px-2 flex items-center justify-between
                          border border-black/10 dark:border-white/[0.08]
                          bg-white/45 dark:bg-[rgba(20,20,22,0.6)]
                          shadow-[0_10px_35px_rgba(0,0,0,0.05)] dark:shadow-[0_10px_30px_rgba(0,0,0,0.35)]
                          ${
                            isFsBarShrunk
                              ? 'scale-75 translate-y-[12px] opacity-55 backdrop-blur-[15px] backdrop-saturate-150'
                              : 'scale-100 translate-y-0 opacity-100 backdrop-blur-[25px] backdrop-saturate-200'
                          }`}
                      >
                        {/* 1. Page Navigation & Picker */}
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => activePage > 1 && handlePageChange(activePage - 1)}
                            disabled={activePage <= 1}
                            className="size-9 rounded-full bg-secondary/80 disabled:opacity-30 flex items-center justify-center cursor-pointer active:scale-90 transition-all border border-border shrink-0"
                            title="الصفحة السابقة" aria-label="الصفحة السابقة"
                          >
                            <ChevronRight className="size-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setShowSurahPicker(true)}
                            className="px-2.5 min-h-9 rounded-full bg-secondary/80 flex items-center gap-1 text-[13px] font-bold border border-border cursor-pointer active:scale-95 text-amber-600 dark:text-amber-400 shrink-0"
                            title="فهرس السور والصفحات"
                          >
                            <span className="font-mono">ص {activePage}</span>
                            <ChevronDown className="size-2.5 text-muted-foreground" />
                          </button>

                          <button
                            type="button"
                            onClick={() => activePage < 604 && handlePageChange(activePage + 1)}
                            disabled={activePage >= 604}
                            className="size-9 rounded-full bg-secondary/80 disabled:opacity-30 flex items-center justify-center cursor-pointer active:scale-90 transition-all border border-border shrink-0"
                            title="الصفحة التالية" aria-label="الصفحة التالية"
                          >
                            <ChevronLeft className="size-4" />
                          </button>
                        </div>

                        {/* 2. Audio Player Controls & Drawer Trigger */}
                        <div className="flex items-center gap-0.5 shrink-0">
                          {onPrevAyah && (
                            <button
                              type="button"
                              onClick={onPrevAyah}
                              className="size-9 rounded-full bg-secondary/80 flex items-center justify-center cursor-pointer active:scale-90 text-muted-foreground hover:text-foreground border border-border shrink-0"
                              title="الآية السابقة" aria-label="الآية السابقة"
                            >
                              <SkipForward className="size-4" />
                            </button>
                          )}

                          {onTogglePlayPause && (
                            <button
                              type="button"
                              onClick={onTogglePlayPause}
                              className="size-10 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center cursor-pointer active:scale-90 shadow-md transition-all shrink-0"
                              title={isAudioPlaying ? 'إيقاف مؤقت' : 'تشغيل التلاوة'}
                            >
                              {isAudioPlaying ? <Pause className="size-4 fill-white" /> : <Play className="size-4 fill-white translate-x-[-1px]" />}
                            </button>
                          )}

                          {onNextAyah && (
                            <button
                              type="button"
                              onClick={onNextAyah}
                              className="size-9 rounded-full bg-secondary/80 flex items-center justify-center cursor-pointer active:scale-90 text-muted-foreground hover:text-foreground border border-border shrink-0"
                              title="الآية التالية" aria-label="الآية التالية"
                            >
                              <SkipBack className="size-4" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setShowToolsSheet(true)}
                            className="size-9 rounded-full bg-secondary/80 flex items-center justify-center cursor-pointer active:scale-90 text-muted-foreground hover:text-foreground border border-border shrink-0"
                            title="إعدادات الصوت والتكرار" aria-label="إعدادات الصوت والتكرار"
                          >
                            <SlidersHorizontal className="size-4 text-emerald-400" />
                          </button>
                        </div>

                        {/* 3. Exit Fullscreen */}
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => setIsFullscreen(false)}
                            className="size-9 rounded-full bg-rose-600/90 hover:bg-rose-600 text-white flex items-center justify-center cursor-pointer active:scale-90 transition-all shadow-md shrink-0"
                            title="خروج من ملء الشاشة" aria-label="خروج من ملء الشاشة"
                          >
                            <Minimize2 className="size-4" />
                          </button>
                        </div>
                      </div>
                    </div>,
                    document.body
                  )}
              </>
            );
          })()}
        </div>
      ) : (
        /* AYAH VIEW (LIST CARDS DISPLAY) */
        <div className="space-y-3">
          {verses.map((ayah) => {
            const isActive = currentAyahIndex === ayah.numberInSurah;
            const inStudyRange = startAyah <= ayah.numberInSurah && ayah.numberInSurah <= endAyah;
            const mastery = getVerseMastery ? getVerseMastery(surahNumber, ayah.numberInSurah) : null;
            const isMemorized = mastery?.status === 'memorized';

            const isMemMarker = memorizationMarker?.surahNumber === surahNumber && memorizationMarker?.ayahNumber === ayah.numberInSurah;
            const isReadMarker = readingMarker?.surahNumber === surahNumber && readingMarker?.ayahNumber === ayah.numberInSurah;
            const isMemWirdEnd = ayah.numberInSurah === endAyah;

            return (
              <div
                key={ayah.number}
                onClick={() => {
                  if (wasLongPress(ayah.numberInSurah)) return;
                  onSelectAyah(ayah.numberInSurah);
                }}
                onPointerDown={(e) => startLongPress(e, ayah.numberInSurah, currentSurah, verses)}
                onPointerUp={cancelLongPress}
                onPointerCancel={cancelLongPress}
                onPointerMove={handleAyahPointerMove}
                onContextMenu={(e) => openAyahContextMenu(e, ayah.numberInSurah, currentSurah, verses)}
                className={`p-3.5 sm:p-5 rounded-2xl border transition-all cursor-pointer relative ${
                  isMemWirdEnd
                    ? 'border-emerald-500 ring-2 ring-emerald-500/40 bg-emerald-950/20 shadow-lg'
                    : isMemMarker
                    ? 'border-emerald-500 bg-emerald-950/20 ring-2 ring-emerald-500/40 shadow-lg'
                    : isReadMarker
                    ? 'border-indigo-500 bg-indigo-950/20 ring-2 ring-indigo-500/40 shadow-lg'
                    : isActive
                    ? 'border-emerald-500/80 bg-emerald-500/10'
                    : inStudyRange
                    ? 'border-emerald-500/40 bg-emerald-950/10'
                    : 'border-border/60 bg-card hover:border-border hover:bg-accent/20'
                } ${
                  pressingAyah === ayah.numberInSurah
                    ? 'border-emerald-400 bg-emerald-500/15'
                    : ''
                }`}
              >
                {/* Verse Header Info */}
                <div className="flex items-center justify-between mb-2 text-xs text-muted-foreground font-sans flex-wrap gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-secondary text-foreground font-bold text-[11px]">
                      الآية {ayah.numberInSurah} (ص {ayah.page})
                    </span>

                    {isMemMarker && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 font-bold text-[10px]">
                        <Target className="size-2.5" /> موضع الحفظ
                      </span>
                    )}

                    {isReadMarker && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-400 border border-indigo-500/40 font-bold text-[10px]">
                        <Bookmark className="size-2.5" /> موضع التلاوة
                      </span>
                    )}

                    {isMemorized && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 font-bold text-[10px]">
                        مُتقَن
                      </span>
                    )}

                    {isActive && isAudioPlaying && (
                      <span className="text-[11px] font-bold text-emerald-400 animate-pulse flex items-center gap-1">
                        <Volume2 className="size-3.5" /> جاري التلاوة...
                      </span>
                    )}
                  </div>
                </div>

                {/* Verse Text Display */}
                {hiddenAyahs.has(ayah.number) ? (
                  <div
                    onClick={(e) => {
                      e.stopPropagation();
                      setHiddenAyahs((prev) => {
                        const next = new Set(prev);
                        next.delete(ayah.number);
                        return next;
                      });
                    }}
                    className="p-3 rounded-xl bg-secondary/60 border border-border/70 flex items-center justify-between text-xs text-muted-foreground cursor-pointer hover:bg-secondary transition-all"
                  >
                    <span className="flex items-center gap-2 font-bold font-arabic-title">
                      <EyeOff className="size-3.5 text-muted-foreground" />
                      <span>الآية {ayah.numberInSurah} مخفية لهذه الجلسة</span>
                    </span>
                    <span className="text-[11px] underline">اضغط للإظهار</span>
                  </div>
                ) : repeatSettings.blindMode && isActive && (!isAudioPlaying || isDelaying) ? (
                  <BlindModeOverlay
                    isBlindMode={repeatSettings.blindMode}
                    onToggleBlindMode={() =>
                      onChangeRepeatSettings({ ...repeatSettings, blindMode: false })
                    }
                    textUthmani={ayah.textUthmani}
                    onGrade={onGradeVerse}
                  />
                ) : (
                  <div className="dir-rtl text-right font-arabic-quran text-2xl sm:text-3xl leading-[2.2] sm:leading-[2.5] text-foreground tracking-normal select-none font-bold">
                    {ayah.textUthmani}
                    <span className="inline-flex items-center justify-center min-w-[2rem] h-7 sm:h-8 px-1.5 mx-1.5 rounded-full border border-emerald-500/40 text-emerald-400 font-mono text-xs font-bold align-middle whitespace-nowrap select-none">
                      ﴿{ayah.numberInSurah}﴾
                    </span>
                  </div>
                )}

                {/* Tafsir Al-Muyassar Display */}
                {!hiddenAyahs.has(ayah.number) && showTranslation && ayah.translation && (
                  <div className="mt-3 text-xs text-foreground/90 leading-relaxed border-t border-border/30 pt-2.5 text-right dir-rtl font-arabic-body bg-secondary/30 p-2.5 rounded-xl border border-border/40">
                    <span className="font-bold text-amber-400 block mb-0.5 text-[11px]">التفسير الميسر:</span>
                    {ayah.translation}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* 6. NATIVE AYAH ACTION CONTEXT MENU (Portaled to Body) */}
      {ayahContextMenu &&
        createPortal(
          <div
            className="fixed inset-0 z-[10002] flex items-center justify-center p-4 bg-background/80 md:bg-black/50 backdrop-blur-md animate-in fade-in duration-150 transition-opacity"
            onClick={() => {
              setAyahContextMenu(null);
              setHoveredMenuAction(null);
            }}
            onTouchMove={(e) => {
              const touch = e.touches[0];
              if (!touch) return;
              const el = document.elementFromPoint(touch.clientX, touch.clientY);
              const btn = el?.closest('[data-menu-action]') as HTMLElement | null;
              const action = btn?.getAttribute('data-menu-action') || null;
              if (action !== hoveredMenuAction) {
                setHoveredMenuAction(action);
              }
            }}
            onTouchEnd={(e) => {
              if (hoveredMenuAction) {
                e.preventDefault();
                e.stopPropagation();
                handleAyahAction(hoveredMenuAction as any);
                setHoveredMenuAction(null);
              }
            }}
            dir="rtl" data-rtl-authored
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative z-10 w-full max-w-[340px] flex flex-col items-center select-none animate-in zoom-in-95 fade-in duration-150 ease-out font-arabic-title space-y-2.5"
            >
              {/* Ayah Preview Card */}
              <div className="w-full bg-card/95 border border-border/80 backdrop-blur-xl rounded-2xl p-4 shadow-xl text-right space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-500">
                    سورة {ayahContextMenu.surah.name} — الآية {ayahContextMenu.ayah.numberInSurah}
                  </span>
                  <span className="text-[10px] text-muted-foreground font-mono bg-secondary/80 px-2 py-0.5 rounded-full border border-border/40">
                    صفحة {ayahContextMenu.ayah.page || activePage}
                  </span>
                </div>
                <p className="font-arabic-quran text-base leading-relaxed text-foreground line-clamp-3">
                  {ayahContextMenu.ayah.textUthmani}
                </p>
              </div>

              {/* Action List */}
              <div className="w-full bg-card/95 border border-border/80 backdrop-blur-xl rounded-2xl divide-y divide-border/50 overflow-hidden shadow-xl text-right">
                {([
                  { id: 'range_start', label: 'ابدأ التلاوة من هذه الآية', icon: <Play className="size-4 text-emerald-500" /> },
                  { id: 'range_end', label: 'أنهِ التلاوة عند هذه الآية', icon: <Square className="size-4 text-rose-500" /> },
                  { id: 'mem_checkpoint', label: 'تحديد كعلامة حفظ', icon: <Target className="size-4 text-amber-500" /> },
                  { id: 'read_checkpoint', label: 'تحديد كعلامة قراءة وتلاوة', icon: <BookOpen className="size-4 text-indigo-500" /> },
                  { id: 'bookmark', label: 'حفظ الآية في الملاحظات', icon: <BookmarkPlus className="size-4 text-emerald-500" /> },
                  { id: 'tafseer', label: 'تفسير الآية (التفسير الميسر)', icon: <Sparkles className="size-4 text-violet-500" /> },
                  { id: 'hide', label: 'إخفاء الآية (لهذه الجلسة)', icon: <EyeOff className="size-4 text-muted-foreground" /> },
                ] as const).map((item) => {
                  const isHovered = hoveredMenuAction === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-menu-action={item.id}
                      onClick={() => handleAyahAction(item.id)}
                      className={`w-full flex items-center justify-between px-4 py-3 text-xs sm:text-sm font-medium transition-all duration-100 cursor-pointer select-none ${
                        isHovered
                          ? 'bg-primary/20 text-primary font-bold scale-[1.01] shadow-inner'
                          : 'text-foreground hover:bg-secondary/70 active:bg-secondary'
                      }`}
                    >
                      <span>{item.label}</span>
                      {item.icon}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* 7. TAFSEER BOTTOM SHEET (Portaled to Body with Smooth Slide-in Animation) */}
      {tafseerAyah &&
        createPortal(
          <div
            className="fixed inset-0 z-[10003] flex items-end justify-center bg-black/65 backdrop-blur-md animate-in fade-in duration-300"
            onClick={() => setTafseerAyah(null)}
            dir="rtl" data-rtl-authored
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg bg-card/95 backdrop-blur-2xl border-t border-border/70 rounded-t-[2.2rem] p-5 space-y-4 shadow-2xl animate-in slide-in-from-bottom duration-300 ease-out max-h-[75vh] flex flex-col font-arabic-body text-right"
            >
              <div className="w-12 h-1.5 bg-muted-foreground/30 rounded-full mx-auto -mt-1 shrink-0" />
              <div className="flex items-center justify-between border-b border-border pb-2.5 shrink-0">
                <div className="flex items-center gap-2">
                  <Sparkles className="size-4 text-violet-400" />
                  <h3 className="text-sm font-bold text-foreground font-arabic-title">
                    تفسير سورة {tafseerAyah.surah.name} — آية {tafseerAyah.ayah.numberInSurah}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setTafseerAyah(null)}
                  className="h-7 w-7 rounded-full bg-secondary hover:bg-secondary/80 flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer transition-all active:scale-90"
                >
                  <X className="size-3.5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto space-y-3.5 pr-1 text-right">
                <div className="p-3.5 rounded-2xl bg-secondary/40 border border-border/40 font-arabic-quran text-xl leading-loose text-foreground">
                  ﴿{tafseerAyah.ayah.textUthmani}﴾
                </div>
                <div className="space-y-1">
                  <span className="text-xs font-bold text-amber-600 dark:text-amber-400 block font-arabic-title">التفسير الميسر:</span>
                  <p className="text-sm leading-relaxed text-foreground/90 font-arabic-body">
                    {tafseerAyah.ayah.translation || 'التفسير غير متاح لهذه الآية حالياً.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTafseerAyah(null)}
                className="w-full py-3 rounded-2xl bg-secondary hover:bg-secondary/80 text-foreground font-bold text-xs transition-all cursor-pointer shrink-0 active:scale-98"
              >
                إغلاق
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
