import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Play,
  Pause,
  Square,
  SkipBack,
  SkipForward,
  Repeat,
  Clock,
  Volume2,
  Sparkles,
  SlidersHorizontal,
} from 'lucide-react';
import type { Reciter, RepeatSettings } from '../types/quran';
import { RECITERS } from '../services/quranData';
import { useUIStore } from '../../../../src/stores/useUIStore';
import { useBackLayer } from '../../../../src/lib/backStack';
import { QuranPlayerSheet } from './QuranPlayerSheet';

interface AudioPlayerBarProps {
  reciter: Reciter;
  onSelectReciter: (reciter: Reciter) => void;
  isPlaying: boolean;
  isDelaying: boolean;
  currentAyahIndex: number;
  currentVerseRepeat: number;
  currentRangeLoop: number;
  playbackRate: number;
  repeatSettings: RepeatSettings;
  onChangeRepeatSettings: (settings: RepeatSettings) => void;
  onTogglePlayPause: () => void;
  onStop: () => void;
  onNext: () => void;
  onPrev: () => void;
  onChangeSpeed: (speed: number) => void;
  // Force the bar into its small/compact state (e.g. while full-screen reading)
  forceSmall?: boolean;
  /** Android and iOS: the play button sits beside the bottom bar, so only the player sheet renders. */
  docked?: boolean;
  sheetOpen: boolean;
  onSheetOpenChange: (open: boolean) => void;
  surahName: string;
  surahNumber: number;
  sleepMinutes: number;
  onSetSleepTimer: (minutes: number) => void;
  versesCount: number;
  startAyah: number;
  endAyah: number;
  onChangeRange: (startAyah: number, endAyah: number) => void;
}

function getSheikhLastName(reciter: Reciter): string {
  const map: Record<string, string> = {
    husary: 'الحصري',
    alafasy: 'العفاسي',
    minshawi: 'المنشاوي',
    minshawi_mujawwad: 'المنشاوي',
    abdulbasit: 'عبد الباسط',
    shatri: 'الشاطري',
    ghamadi: 'الغامدي',
  };
  if (map[reciter.id]) return map[reciter.id];
  let cleanedName = '';
  let insideParentheses = 0;
  for (const char of reciter.name) {
    if (char === '(') {
      insideParentheses += 1;
      continue;
    }
    if (char === ')') {
      insideParentheses = Math.max(insideParentheses - 1, 0);
      continue;
    }
    if (insideParentheses === 0) cleanedName += char;
  }
  const words = cleanedName.trim().split(/\s+/);
  return words[words.length - 1] || reciter.name;
}

export const AudioPlayerBar: React.FC<AudioPlayerBarProps> = ({
  reciter,
  onSelectReciter,
  isPlaying,
  isDelaying,
  currentAyahIndex,
  currentVerseRepeat,
  currentRangeLoop,
  playbackRate,
  repeatSettings,
  onChangeRepeatSettings,
  onTogglePlayPause,
  onStop,
  onNext,
  onPrev,
  onChangeSpeed,
  forceSmall = false,
  docked = false,
  sheetOpen: showSettingsDrawer,
  onSheetOpenChange: setShowSettingsDrawer,
  surahName,
  surahNumber,
  sleepMinutes,
  onSetSleepTimer,
  versesCount,
  startAyah,
  endAyah,
  onChangeRange,
}) => {
  useBackLayer(showSettingsDrawer, () => setShowSettingsDrawer(false)); // Android system back
  // Hide the floating bar on scroll-down (compact mobile UX), matching the main dashboard bottom bar
  const [isBarHidden, setIsBarHidden] = useState(false);
  const lastScrollTopRef = useRef(0);

  useEffect(() => {
    const handleScroll = (e: Event) => {
      const target = e.target as HTMLElement;
      if (!target || typeof target.hasAttribute !== 'function' || !target.hasAttribute('data-lifeos-scroll-root')) {
        return;
      }
      const scrollTop = target.scrollTop;
      if (scrollTop <= 10) {
        setIsBarHidden(false);
        lastScrollTopRef.current = scrollTop;
        return;
      }
      const diff = scrollTop - lastScrollTopRef.current;
      if (Math.abs(diff) > 6) {
        if (diff > 0) {
          setIsBarHidden(true); // scrolling down -> hide
        } else {
          setIsBarHidden(false); // scrolling up -> show
        }
        lastScrollTopRef.current = scrollTop;
      }
    };
    document.addEventListener('scroll', handleScroll, { capture: true, passive: true });
    return () => document.removeEventListener('scroll', handleScroll, { capture: true });
  }, []);

  let isSidebarCollapsed = false;
  try {
    isSidebarCollapsed = useUIStore((state) => state?.isSidebarCollapsed ?? false);
  } catch {
    isSidebarCollapsed = false;
  }

  const content = (
    <>
      {!docked && <div
        dir="rtl"
        className={`fixed z-40 font-arabic-title text-right
          /* Smooth recede on scroll-down matching the dashboard bottom tab bar (shrink, don't fly away) */
          transition-all duration-500 ease-[cubic-bezier(0.25,1,0.3,1)] will-change-transform
          /* iOS Mobile: same floating glass pill as the bottom tab bar */
          bottom-[calc(16px+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 w-[calc(100%-24px)] max-w-[440px] h-[68px]
          rounded-[34px] px-2 flex items-center justify-between
          border border-black/10 dark:border-white/[0.08]
          bg-white/45 dark:bg-[rgba(20,20,22,0.6)]
          shadow-[0_10px_35px_rgba(0,0,0,0.05)] dark:shadow-[0_10px_30px_rgba(0,0,0,0.35)]
          ${isBarHidden || forceSmall
            ? 'scale-75 translate-y-[12px] opacity-55 backdrop-blur-[15px] backdrop-saturate-150'
            : 'scale-100 translate-y-0 opacity-100 backdrop-blur-[25px] backdrop-saturate-200'}
          /* Desktop / MD+: Perfectly docked and aligned with the sidebar line */
          md:bottom-0 md:translate-x-0 md:translate-y-0 md:scale-100 md:opacity-100 md:right-0 md:w-auto md:max-w-none md:h-14 md:rounded-none md:border-t md:border-x-0 md:border-b-0 md:border-border md:bg-card/95 md:dark:bg-card/95 md:shadow-md md:backdrop-blur-2xl md:bg-card/95 md:backdrop-blur-xl md:px-6 md:py-2
          ${isSidebarCollapsed ? 'md:left-16' : 'md:left-64'}
        `}
      >
        <div className="w-full max-w-7xl mx-auto flex items-center justify-between gap-2 md:gap-4 text-foreground h-full">
          
          {/* Reciter & Current Ayah Badge */}
          <div className="flex items-center gap-2 min-w-0 shrink">
            {/* Desktop Sheikh Dropdown */}
            <div className="hidden md:flex items-center gap-2">
              <Volume2 className="size-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <select
                value={reciter.id}
                onChange={(e) => {
                  const found = RECITERS.find((r) => r.id === e.target.value);
                  if (found) onSelectReciter(found);
                }}
                className="bg-secondary text-foreground text-xs font-bold rounded-xl px-2.5 py-1.5 border border-border focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
              >
                {RECITERS.map((r) => (
                  <option key={r.id} value={r.id} className="bg-card text-foreground">
                    {r.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Compact Mobile Sheikh & Ayah Pill */}
            <div
              onClick={() => setShowSettingsDrawer(true)}
              className="flex items-center gap-1.5 text-[10px] bg-secondary hover:bg-secondary/80 border border-border px-2 py-1 rounded-full cursor-pointer active:scale-95 transition-all truncate"
            >
              <span className="md:hidden text-emerald-600 dark:text-emerald-400 font-bold truncate max-w-[70px]">
                {getSheikhLastName(reciter)}
              </span>
              <span className="text-foreground font-bold shrink-0">آية {currentAyahIndex}</span>
              {repeatSettings.verseRepeats > 1 && (
                <span className="hidden md:inline text-[9px] text-emerald-600 dark:text-emerald-400 font-mono font-bold bg-emerald-500/15 px-1 py-0.2 rounded-md shrink-0">
                  {currentVerseRepeat}/{repeatSettings.verseRepeats}
                </span>
              )}
              {isPlaying && isDelaying && (
                <span className="hidden md:inline animate-pulse text-amber-600 dark:text-amber-400 text-[9px] font-bold shrink-0">
                  سكوت...
                </span>
              )}
            </div>
          </div>

          {/* Center Playback Controls (Ultra-Compact on Mobile) */}
          <div dir="rtl" className="flex items-center gap-0.5 md:gap-2 shrink-0">
            <button
              onClick={onPrev}
              className="size-10 md:size-auto md:p-1.5 flex items-center justify-center rounded-full hover:bg-secondary text-foreground active:scale-90 transition-all cursor-pointer"
              title="الآية السابقة" aria-label="الآية السابقة"
            >
              <SkipForward className="size-3.5 shrink-0" />
            </button>

            <button
              onClick={onTogglePlayPause}
              className={`size-11 md:size-auto flex items-center justify-center md:p-2.5 rounded-full font-bold text-white active:scale-90 transition-all cursor-pointer ${
                isPlaying
                  ? 'bg-amber-500 hover:bg-amber-600'
                  : 'bg-emerald-600 hover:bg-emerald-500'
              }`}
              title={isPlaying ? 'إيقاف مؤقت' : 'تشغيل التكرار'}
            >
              {isPlaying ? <Pause className="size-4" /> : <Play className="size-4 fill-current ml-0.5" />}
            </button>

            <button
              onClick={onNext}
              className="size-10 md:size-auto md:p-1.5 flex items-center justify-center rounded-full hover:bg-secondary text-foreground active:scale-90 transition-all cursor-pointer"
              title="الآية التالية" aria-label="الآية التالية"
            >
              <SkipBack className="size-3.5 shrink-0" />
            </button>

            <button
              onClick={onStop}
              className="size-10 md:size-auto md:p-1 flex items-center justify-center rounded-full hover:bg-secondary text-muted-foreground hover:text-foreground active:scale-90 transition-all cursor-pointer"
              title="إيقاف" aria-label="إيقاف"
            >
              <Square className="size-3" />
            </button>
          </div>

          {/* Desktop Controls (Inline on MD+) */}
          <div className="hidden md:flex items-center gap-2 text-xs shrink-0">
            {/* Verse Repeats */}
            <div className="flex items-center gap-1.5 bg-secondary px-2.5 py-1 rounded-xl border border-border">
              <Repeat className="size-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="text-[11px] font-bold text-muted-foreground">تكرار:</span>
              <select
                value={repeatSettings.verseRepeats}
                onChange={(e) =>
                  onChangeRepeatSettings({ ...repeatSettings, verseRepeats: Number(e.target.value) })
                }
                className="bg-transparent font-bold text-foreground focus:outline-none text-xs cursor-pointer"
              >
                {[1, 2, 3, 5, 7, 10, 20].map((num) => (
                  <option key={num} value={num} className="bg-card text-foreground">
                    {num}×
                  </option>
                ))}
              </select>
            </div>

            {/* Range Repeats */}
            <div className="flex items-center gap-1.5 bg-secondary px-2.5 py-1 rounded-xl border border-border">
              <Sparkles className="size-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span className="text-[11px] font-bold text-muted-foreground">المقطع:</span>
              <select
                value={repeatSettings.rangeRepeats}
                onChange={(e) =>
                  onChangeRepeatSettings({ ...repeatSettings, rangeRepeats: Number(e.target.value) })
                }
                className="bg-transparent font-bold text-foreground focus:outline-none text-xs cursor-pointer"
              >
                {[1, 2, 3, 5, 10].map((num) => (
                  <option key={num} value={num} className="bg-card text-foreground">
                    {num}×
                  </option>
                ))}
              </select>
            </div>

            {/* Pause Delay */}
            <div className="flex items-center gap-1.5 bg-secondary px-2.5 py-1 rounded-xl border border-border">
              <Clock className="size-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span className="text-[11px] font-bold text-muted-foreground">السكوت:</span>
              <select
                value={repeatSettings.delaySeconds}
                onChange={(e) =>
                  onChangeRepeatSettings({ ...repeatSettings, delaySeconds: Number(e.target.value) })
                }
                className="bg-transparent font-bold text-foreground focus:outline-none text-xs cursor-pointer"
              >
                {[0, 1, 2, 3, 5, 8].map((sec) => (
                  <option key={sec} value={sec} className="bg-card text-foreground">
                    {sec === 0 ? 'بدون' : `${sec}ث`}
                  </option>
                ))}
              </select>
            </div>

            {/* Speed */}
            <select
              value={playbackRate}
              onChange={(e) => onChangeSpeed(Number(e.target.value))}
              className="bg-secondary text-foreground text-[11px] font-bold rounded-xl px-2 py-1 border border-border focus:outline-none cursor-pointer"
            >
              {[0.75, 1.0, 1.25, 1.5].map((speed) => (
                <option key={speed} value={speed} className="bg-card text-foreground">
                  {speed}x
                </option>
              ))}
            </select>
          </div>

          {/* Player sheet: range, reciter, downloads and sleep timer */}
          <div className="flex items-center">
            <button
              onClick={() => setShowSettingsDrawer(true)}
              className="flex items-center gap-1 px-2 py-1 rounded-full bg-secondary hover:bg-secondary/80 text-foreground text-[10px] font-bold border border-border active:scale-95 transition-all cursor-pointer"
              title="إعدادات الصوت والتكرار"
            >
              <SlidersHorizontal className="size-3 text-emerald-600 dark:text-emerald-400" />
              <span className="text-[10px]">خيارات</span>
            </button>
          </div>

        </div>
      </div>}

      {showSettingsDrawer && (
        <QuranPlayerSheet
          surahName={surahName}
          surahNumber={surahNumber}
          sleepMinutes={sleepMinutes}
          onSetSleepTimer={onSetSleepTimer}
          versesCount={versesCount}
          startAyah={startAyah}
          endAyah={endAyah}
          onChangeRange={onChangeRange}
          reciter={reciter}
          onSelectReciter={onSelectReciter}
          isPlaying={isPlaying}
          currentAyahIndex={currentAyahIndex}
          currentVerseRepeat={currentVerseRepeat}
          currentRangeLoop={currentRangeLoop}
          playbackRate={playbackRate}
          repeatSettings={repeatSettings}
          onChangeRepeatSettings={onChangeRepeatSettings}
          onTogglePlayPause={onTogglePlayPause}
          onStop={onStop}
          onNext={onNext}
          onPrev={onPrev}
          onChangeSpeed={onChangeSpeed}
          onClose={() => setShowSettingsDrawer(false)}
        />
      )}
    </>
  );

  // Portaled to <body>: keep the bar's z-index below the app's drawers, sheets and dialogs (50+).
  return createPortal(content, document.body);
};
