import React, { useEffect, useRef, useState } from 'react';
import { Check, Pause, Play, SkipBack, SkipForward, Sparkles, Square, X } from 'lucide-react';
import type { Reciter, RepeatSettings } from '../types/quran';
import { RECITERS } from '../services/quranData';
import {
  formatReciterOptionLabel,
  offlineStatusLabel,
  useQuranAudioIndex,
  verifySurahAudioCache,
} from '../services/quranAudioIndex';
import {
  getSurahArtworkPalette,
  LIFEOS_ARTWORK_LOGO_URL,
  loadReciterThumbnailSrc,
  resolveReciterThumbnailKey,
  toArabicIndic,
} from '../../../../src/lib/quranArtwork';
import { ReciterDownloads } from './ReciterDownloads';

/** Downward drag distance (px) past which releasing dismisses the player sheet. */
export const SWIPE_DISMISS_THRESHOLD = 100;
const DRAG_ACTIVATE_PX = 8;

interface QuranPlayerSheetProps {
  surahName: string;
  surahNumber: number;
  sleepMinutes: number;
  onSetSleepTimer: (minutes: number) => void;
  versesCount: number;
  startAyah: number;
  endAyah: number;
  onChangeRange: (startAyah: number, endAyah: number) => void;
  reciter: Reciter;
  onSelectReciter: (reciter: Reciter) => void;
  isPlaying: boolean;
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
  onClose: () => void;
}

const FIELD =
  'min-h-12 w-full rounded-2xl border border-border bg-secondary px-3 text-sm font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-emerald-500';

function Chips({ label, options, value, format, onChange }: {
  label: string;
  options: number[];
  value: number;
  format: (value: number) => string;
  onChange: (value: number) => void;
}) {
  return (
    <div role="group" aria-label={label} className="space-y-2">
      <p className="text-xs font-bold text-muted-foreground">{label}</p>
      <div data-hscroll className="no-scrollbar flex gap-2 overflow-x-auto">
        {options.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={value === option}
            onClick={() => onChange(option)}
            className={`min-h-11 min-w-14 flex-1 shrink-0 whitespace-nowrap rounded-full border px-3 text-sm font-bold transition-colors ${
              value === option
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-border bg-secondary text-foreground'
            }`}
          >
            {format(option)}
          </button>
        ))}
      </div>
    </div>
  );
}

/** The player: transport controls, ayah range, reciter, repeats, pause and speed. */
export const QuranPlayerSheet: React.FC<QuranPlayerSheetProps> = ({
  surahName,
  surahNumber,
  sleepMinutes,
  onSetSleepTimer,
  versesCount,
  startAyah,
  endAyah,
  onChangeRange,
  reciter,
  onSelectReciter,
  isPlaying,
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
  onClose,
}) => {
  const update = (patch: Partial<RepeatSettings>) => onChangeRepeatSettings({ ...repeatSettings, ...patch });
  const ayahs = Array.from({ length: versesCount }, (_, i) => i + 1);
  const cumulative = !!repeatSettings.cumulativeMemorizationMode;
  const round = 'flex shrink-0 items-center justify-center rounded-full transition-transform active:scale-90';
  const audioIndex = useQuranAudioIndex();
  const currentOfflineBadge = offlineStatusLabel(audioIndex.getStatus(reciter.subfolder, surahNumber));
  const artworkPalette = getSurahArtworkPalette(surahNumber);
  const reciterThumbnailKey = resolveReciterThumbnailKey(reciter.id);
  const [reciterThumbnail, setReciterThumbnail] = useState<{ key: string; src: string } | null>(null);
  const loadedThumbnailKeyRef = useRef<string | null>(null);
  const revokeThumbnailRef = useRef<(() => void) | null>(null);

  // Load only the current reciter's R2 thumbnail (cached via Cache API); fall back to generated artwork on error/offline.
  useEffect(() => {
    if (!reciterThumbnailKey) {
      revokeThumbnailRef.current?.();
      revokeThumbnailRef.current = null;
      loadedThumbnailKeyRef.current = null;
      setReciterThumbnail(null);
      return;
    }

    if (loadedThumbnailKeyRef.current === reciterThumbnailKey) return;

    if (loadedThumbnailKeyRef.current !== null) {
      revokeThumbnailRef.current?.();
      revokeThumbnailRef.current = null;
      loadedThumbnailKeyRef.current = null;
      setReciterThumbnail(null);
    }

    const controller = new AbortController();
    void loadReciterThumbnailSrc(reciter.id, { signal: controller.signal }).then((resolved) => {
      if (controller.signal.aborted) {
        resolved?.revoke();
        return;
      }
      if (!resolved) return;
      revokeThumbnailRef.current?.();
      revokeThumbnailRef.current = resolved.revoke;
      loadedThumbnailKeyRef.current = reciterThumbnailKey;
      setReciterThumbnail({ key: reciterThumbnailKey, src: resolved.src });
    });

    return () => {
      controller.abort();
    };
  }, [reciter.id, reciterThumbnailKey, surahNumber]);

  useEffect(() => {
    return () => {
      revokeThumbnailRef.current?.();
      revokeThumbnailRef.current = null;
      loadedThumbnailKeyRef.current = null;
    };
  }, []);

  const activeReciterThumbnailSrc =
    reciterThumbnail && reciterThumbnail.key === reciterThumbnailKey ? reciterThumbnail.src : null;

  // Re-verify the currently viewed surah against the Cache API when the player sheet opens or changes surah/reciter.
  useEffect(() => {
    void verifySurahAudioCache(reciter.subfolder, surahNumber);
  }, [reciter.subfolder, surahNumber]);

  const cardRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [hasDragged, setHasDragged] = useState(false);

  // Swipe-down dismiss: follows the finger past DRAG_ACTIVATE_PX, dismisses at SWIPE_DISMISS_THRESHOLD,
  // snaps back below it, and yields to internal scroll, horizontal chip strips ([data-hscroll]) and selects.
  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;

    let mode: 'idle' | 'pending' | 'dragging' | 'ignore' = 'idle';
    let startX = 0;
    let startY = 0;
    let startedInScroll = false;
    let currentDragY = 0;

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) {
        mode = 'ignore';
        return;
      }
      const target = e.target as HTMLElement | null;
      if (target?.closest('select, option, input, textarea, [data-hscroll]')) {
        mode = 'ignore';
        return;
      }
      const scrollEl = scrollRef.current;
      startedInScroll = !!(scrollEl && target && scrollEl.contains(target));
      if (startedInScroll && scrollEl && scrollEl.scrollTop > 0) {
        mode = 'ignore';
        return;
      }
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      currentDragY = 0;
      mode = 'pending';
    };

    const onTouchMove = (e: TouchEvent) => {
      if (mode === 'idle' || mode === 'ignore' || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;

      if (mode === 'pending') {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < DRAG_ACTIVATE_PX) return;
        if (Math.abs(dx) > Math.abs(dy) || dy <= 0) {
          mode = 'ignore';
          return;
        }
        if (startedInScroll && (scrollRef.current?.scrollTop ?? 0) > 0) {
          mode = 'ignore';
          return;
        }
        mode = 'dragging';
        setHasDragged(true);
        setIsDragging(true);
      }

      if (mode === 'dragging') {
        if (e.cancelable) e.preventDefault();
        currentDragY = Math.max(0, dy);
        setDragY(currentDragY);
      }
    };

    const finishDrag = (allowDismiss: boolean) => {
      if (mode === 'dragging') {
        const shouldClose = allowDismiss && currentDragY >= SWIPE_DISMISS_THRESHOLD;
        mode = 'idle';
        currentDragY = 0;
        setIsDragging(false);
        if (shouldClose) {
          onCloseRef.current();
        } else {
          setDragY(0);
        }
      } else {
        mode = 'idle';
      }
    };

    const onTouchEnd = () => finishDrag(true);
    const onTouchCancel = () => finishDrag(false);

    card.addEventListener('touchstart', onTouchStart, { passive: true });
    card.addEventListener('touchmove', onTouchMove, { passive: false });
    card.addEventListener('touchend', onTouchEnd, { passive: true });
    card.addEventListener('touchcancel', onTouchCancel, { passive: true });
    return () => {
      card.removeEventListener('touchstart', onTouchStart);
      card.removeEventListener('touchmove', onTouchMove);
      card.removeEventListener('touchend', onTouchEnd);
      card.removeEventListener('touchcancel', onTouchCancel);
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-[10002] flex items-end justify-center bg-black/60 animate-in fade-in duration-200"
      style={
        dragY > 0
          ? { backgroundColor: `rgba(0, 0, 0, ${Math.max(0.15, 0.6 * (1 - dragY / 320))})` }
          : undefined
      }
      onClick={onClose}
    >
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-label="مشغل التلاوة"
        dir="rtl" data-rtl-authored
        data-lifeos-modal
        onClick={(e) => e.stopPropagation()}
        style={
          dragY > 0 || hasDragged
            ? {
                transform: `translateY(${dragY}px)`,
                transition: isDragging ? 'none' : 'transform 200ms cubic-bezier(0.25, 1, 0.5, 1)',
              }
            : undefined
        }
        className={`flex max-h-[88dvh] w-full max-w-md flex-col rounded-t-[2rem] border-t border-border bg-card text-right text-foreground shadow-2xl font-arabic-title ${
          hasDragged ? '' : 'animate-in slide-in-from-bottom duration-300 ease-out'
        }`}
      >
        <div className="shrink-0 space-y-3 px-5 pt-3">
          <div className="mx-auto h-1.5 w-12 rounded-full bg-muted-foreground/30" />
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h3 className="truncate text-base font-extrabold">
                سورة {surahName} · آية {currentAyahIndex}
              </h3>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <p className="truncate">
                  {reciter.name}
                  {repeatSettings.verseRepeats > 1 && ` · تكرار ${currentVerseRepeat}/${repeatSettings.verseRepeats}`}
                  {repeatSettings.rangeRepeats > 1 && ` · المقطع ${currentRangeLoop}/${repeatSettings.rangeRepeats}`}
                </p>
                {currentOfflineBadge && (
                  <span
                    data-testid="player-offline-badge"
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400"
                  >
                    <Check className="size-3" aria-hidden />
                    <span>{currentOfflineBadge}</span>
                  </span>
                )}
              </div>
            </div>
            <button type="button" onClick={onClose} aria-label="إغلاق" className={`${round} size-11 bg-secondary`}>
              <X className="size-4" />
            </button>
          </div>

          {/* Reciter thumbnail artwork (with bottom-third gradient + lifeOS mark) or generated calligraphic fallback */}
          <div
            data-testid="quran-surah-artwork"
            className={
              activeReciterThumbnailSrc
                ? 'relative mx-auto aspect-square w-48 overflow-hidden rounded-2xl border text-center shadow-inner'
                : 'relative overflow-hidden rounded-2xl border px-4 py-3 text-center shadow-inner'
            }
            style={{
              background: `linear-gradient(135deg, ${artworkPalette.bgStart}, ${artworkPalette.bgEnd})`,
              borderColor: `${artworkPalette.accent}66`,
            }}
          >
            {activeReciterThumbnailSrc ? (
              <>
                <img
                  src={activeReciterThumbnailSrc}
                  alt=""
                  aria-hidden="true"
                  crossOrigin="anonymous"
                  data-testid="quran-reciter-thumbnail"
                  onError={() => {
                    revokeThumbnailRef.current?.();
                    revokeThumbnailRef.current = null;
                    loadedThumbnailKeyRef.current = null;
                    setReciterThumbnail(null);
                  }}
                  className="absolute inset-0 size-full object-cover"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-[55%] bg-gradient-to-t from-black/95 via-black/70 to-transparent"
                />
                <div className="absolute inset-x-0 bottom-0 flex h-[36%] flex-col items-center justify-end px-3 pb-2.5 text-center">
                  <p className="w-full truncate font-arabic-quran text-lg font-bold leading-tight text-[#fdf8ec] drop-shadow">
                    سورة {surahName}
                  </p>
                  <p className="mt-0.5 w-full truncate text-[11px] font-semibold text-[#e8dcc0]">
                    {reciter.name}
                  </p>
                  <span className="mt-1 inline-flex items-center gap-1 opacity-90" dir="ltr">
                    <img
                      src={LIFEOS_ARTWORK_LOGO_URL}
                      alt="lifeOS"
                      className="size-3.5 shrink-0"
                    />
                    <span className="text-[10px] font-semibold text-[#fdf8ec]">lifeOS</span>
                  </span>
                </div>
              </>
            ) : (
              <>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 120 120"
                  className="pointer-events-none absolute left-1/2 top-1/2 size-36 -translate-x-1/2 -translate-y-1/2 opacity-15"
                  fill="none"
                  stroke={artworkPalette.accent}
                  strokeWidth="1.2"
                >
                  <rect x="26" y="26" width="68" height="68" />
                  <rect x="26" y="26" width="68" height="68" transform="rotate(45 60 60)" />
                  <rect x="37" y="37" width="46" height="46" />
                  <rect x="37" y="37" width="46" height="46" transform="rotate(45 60 60)" />
                </svg>
                <div
                  className="pointer-events-none absolute inset-1.5 rounded-xl border"
                  style={{ borderColor: `${artworkPalette.accent}40` }}
                />
                <div className="relative flex items-center justify-between gap-2">
                  <span
                    className="text-[11px] font-bold tracking-wide"
                    style={{ color: artworkPalette.accent }}
                  >
                    سورة · {toArabicIndic(surahNumber)}
                  </span>
                  <span className="inline-flex items-center gap-1 opacity-85" dir="ltr">
                    <img
                      src={LIFEOS_ARTWORK_LOGO_URL}
                      alt="lifeOS"
                      className="size-4 shrink-0"
                    />
                    <span className="text-[10px] font-semibold" style={{ color: artworkPalette.textPrimary }}>
                      lifeOS
                    </span>
                  </span>
                </div>
                <p
                  className="relative mt-0.5 truncate font-arabic-quran text-2xl font-bold leading-snug"
                  style={{ color: artworkPalette.textPrimary }}
                >
                  سورة {surahName}
                </p>
                <p
                  className="relative mt-0.5 truncate text-xs font-semibold"
                  style={{ color: artworkPalette.textSecondary }}
                >
                  {reciter.name}
                </p>
              </>
            )}
          </div>

          <div className="flex items-center justify-center gap-4 border-b border-border/60 pb-4">
            <button type="button" onClick={onStop} aria-label="إيقاف" className={`${round} size-12 text-muted-foreground`}>
              <Square className="size-4 fill-current" />
            </button>
            <button type="button" onClick={onPrev} aria-label="الآية السابقة" className={`${round} size-12 bg-secondary`}>
              <SkipForward className="size-5" />
            </button>
            <button
              type="button"
              onClick={onTogglePlayPause}
              aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
              className={`${round} size-16 bg-emerald-600 text-white shadow-md`}
            >
              {isPlaying ? <Pause className="size-7 fill-current" /> : <Play className="size-7 fill-current" />}
            </button>
            <button type="button" onClick={onNext} aria-label="الآية التالية" className={`${round} size-12 bg-secondary`}>
              <SkipBack className="size-5" />
            </button>
            {/* Balances the stop button so play stays centred. */}
            <span className="size-12 shrink-0" aria-hidden />
          </div>
        </div>

        <div
          ref={scrollRef}
          className="space-y-5 overflow-y-auto overscroll-contain px-5 pt-4 pb-[calc(1.25rem+var(--safe-area-inset-bottom,env(safe-area-inset-bottom)))]"
        >
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-2">
              <span className="text-xs font-bold text-muted-foreground">من الآية</span>
              <select
                className={FIELD}
                value={startAyah}
                onChange={(e) => {
                  const start = Number(e.target.value);
                  onChangeRange(start, Math.max(start, endAyah));
                }}
              >
                {ayahs.map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </label>
            <label className="space-y-2">
              <span className="text-xs font-bold text-muted-foreground">إلى الآية</span>
              <select className={FIELD} value={endAyah} onChange={(e) => onChangeRange(startAyah, Number(e.target.value))}>
                {ayahs.slice(startAyah - 1).map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </label>
          </div>

          <label className="block space-y-2">
            <span className="flex items-center justify-between gap-2 text-xs font-bold text-muted-foreground">
              <span>القارئ</span>
              {currentOfflineBadge && (
                <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400">
                  <Check className="size-3" aria-hidden />
                  <span>{currentOfflineBadge}</span>
                </span>
              )}
            </span>
            <select
              className={FIELD}
              value={reciter.id}
              onChange={(e) => {
                const found = RECITERS.find((r) => r.id === e.target.value);
                if (found) onSelectReciter(found);
              }}
            >
              {RECITERS.map((r) => (
                <option key={r.id} value={r.id}>
                  {formatReciterOptionLabel(r.name, audioIndex.getStatus(r.subfolder, surahNumber))}
                </option>
              ))}
            </select>
          </label>

          <ReciterDownloads reciter={reciter} surahNumber={surahNumber} surahName={surahName} />

          <Chips label="مؤقت النوم" options={[0, 10, 20, 30, 60]} value={sleepMinutes}
            format={(n) => (n === 0 ? 'بدون' : `${n}د`)} onChange={onSetSleepTimer} />

          <button
            type="button"
            aria-pressed={!!repeatSettings.continueToNextSurah}
            onClick={() => update({ continueToNextSurah: !repeatSettings.continueToNextSurah })}
            className={`min-h-12 w-full rounded-2xl border px-3 text-right text-sm font-extrabold transition-colors ${
              repeatSettings.continueToNextSurah ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-border bg-secondary'
            }`}
          >
            متابعة التلاوة إلى السورة التالية
          </button>

          <Chips label="تكرار كل آية" options={[1, 2, 3, 5, 7, 10, 20]} value={repeatSettings.verseRepeats}
            format={(n) => `${n}×`} onChange={(verseRepeats) => update({ verseRepeats })} />
          <Chips label="تكرار المقطع" options={[1, 2, 3, 5, 10]} value={repeatSettings.rangeRepeats}
            format={(n) => `${n}×`} onChange={(rangeRepeats) => update({ rangeRepeats })} />
          <Chips label="السكوت للتسميع" options={[0, 1, 2, 3, 5, 8]} value={repeatSettings.delaySeconds}
            format={(n) => (n === 0 ? 'بدون' : `${n}ث`)} onChange={(delaySeconds) => update({ delaySeconds })} />
          <Chips label="سرعة التلاوة" options={[0.75, 1, 1.25, 1.5]} value={playbackRate}
            format={(n) => `${n}x`} onChange={onChangeSpeed} />

          <button
            type="button"
            aria-pressed={cumulative}
            onClick={() =>
              update(
                cumulative
                  ? { cumulativeMemorizationMode: false, blindMode: false }
                  : { verseRepeats: 3, delaySeconds: 4, cumulativeMemorizationMode: true, blindMode: true },
              )
            }
            className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-right transition-colors ${
              cumulative ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-border bg-secondary'
            }`}
          >
            <Sparkles className="size-5 shrink-0" />
            <span>
              <span className="block text-sm font-extrabold">طريقة الحفظ التراكمي</span>
              <span className="block text-[11px] opacity-80">
                تكرار الآية 3 مرات، ثم سكوت للتسميع، ثم ربط من أول المقطع
              </span>
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
