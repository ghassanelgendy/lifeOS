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
  Check,
} from 'lucide-react';
import type { Reciter, RepeatSettings } from '../types/quran';
import { RECITERS } from '../services/quranData';
import { formatReciterOptionLabel, offlineStatusLabel, useQuranAudioIndex } from '../services/quranAudioIndex';
import { useUIStore } from '../../../../src/stores/useUIStore';

interface AudioPlayerBarProps {
  surahNumber?: number;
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
  onOpenSheet: () => void;
}

export const AudioPlayerBar: React.FC<AudioPlayerBarProps> = ({
  surahNumber = 1,
  reciter,
  onSelectReciter,
  isPlaying,
  isDelaying,
  currentAyahIndex,
  currentVerseRepeat: _currentVerseRepeat,
  currentRangeLoop: _currentRangeLoop,
  playbackRate,
  repeatSettings,
  onChangeRepeatSettings,
  onTogglePlayPause,
  onStop,
  onNext,
  onPrev,
  onChangeSpeed,
  forceSmall = false,
  onOpenSheet,
}) => {
  const audioIndex = useQuranAudioIndex();
  const currentOfflineStatus = audioIndex.getStatus(reciter.subfolder, surahNumber);
  const currentOfflineBadge = offlineStatusLabel(currentOfflineStatus);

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
    <div
      dir="rtl" data-rtl-authored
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
                aria-label="القارئ"
                onChange={(e) => {
                  const found = RECITERS.find((r) => r.id === e.target.value);
                  if (found) onSelectReciter(found);
                }}
                className="bg-secondary text-foreground text-xs font-bold rounded-xl px-2.5 py-1.5 border border-border focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
              >
                {RECITERS.map((r) => (
                  <option key={r.id} value={r.id} className="bg-card text-foreground">
                    {formatReciterOptionLabel(r.name, audioIndex.getStatus(r.subfolder, surahNumber))}
                  </option>
                ))}
              </select>
              {currentOfflineBadge && (
                <span
                  title={currentOfflineBadge}
                  className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400 shrink-0"
                >
                  <Check className="size-3" aria-hidden />
                  <span>{currentOfflineBadge}</span>
                </span>
              )}
            </div>

            {/* Compact Mobile Sheikh & Ayah Pill */}
            <div
              onClick={onOpenSheet}
              className="flex items-center gap-1.5 text-[10px] bg-secondary hover:bg-secondary/80 border border-border px-2 py-1 rounded-full cursor-pointer active:scale-95 transition-all truncate"
            >
              {currentOfflineBadge && (
                <Check
                  className="md:hidden size-3 shrink-0 text-emerald-600 dark:text-emerald-400"
                  aria-label={currentOfflineBadge}
                />
              )}
              <span className="md:hidden text-emerald-600 dark:text-emerald-400 font-bold truncate max-w-[70px]">
                {reciter.shortName ?? reciter.name}
              </span>
              <span className="text-foreground font-bold shrink-0">آية {currentAyahIndex}</span>
              {repeatSettings.verseRepeats > 1 && (
                <span className="hidden md:inline text-[9px] text-emerald-600 dark:text-emerald-400 font-mono font-bold bg-emerald-500/15 px-1 py-0.2 rounded-md shrink-0">
                  {_currentVerseRepeat}/{repeatSettings.verseRepeats}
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
          <div dir="rtl" data-rtl-authored className="flex items-center gap-0.5 md:gap-2 shrink-0">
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
              onClick={onOpenSheet}
              className="flex items-center gap-1 px-2 py-1 rounded-full bg-secondary hover:bg-secondary/80 text-foreground text-[10px] font-bold border border-border active:scale-95 transition-all cursor-pointer"
              title="إعدادات الصوت والتكرار"
            >
              <SlidersHorizontal className="size-3 text-emerald-600 dark:text-emerald-400" />
              <span className="text-[10px]">خيارات</span>
            </button>
          </div>

        </div>
      </div>
  );

  // Portaled to <body>: keep the bar's z-index below the app's drawers, sheets and dialogs (50+).
  return createPortal(content, document.body);
};
