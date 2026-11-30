import { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { motion, type PanInfo } from 'framer-motion';
import { Check, Bookmark, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { cn } from '../lib/utils';
import {
  useAllAzkar,
  useAzkarCategories,
  useTodayAzkarProgress,
  useAzkarFavorites,
  useContextualAzkarCategory,
} from '../hooks/useAzkar';
import { useAzkarStore } from '../stores/useAzkarStore';
import { useFitText } from '../hooks/useFitText';

// The Android shell keeps its navigation bar outside the screen; the iOS tab bar floats over it.
const IS_ANDROID = import.meta.env.MODE === 'android';

export default function AzkarRoute() {
  const allAzkar = useAllAzkar();
  const categories = useAzkarCategories();
  const { progress, updateCount, resetCategory } = useTodayAzkarProgress();
  const { isFavorite, toggleFavorite } = useAzkarFavorites();
  const contextual = useContextualAzkarCategory();

  const {
    selectedCategory,
    setSelectedCategory,
    fontSize,
    hapticFeedback,
    soundEnabled,
    toggleSound,
  } = useAzkarStore();

  // Lock the initial contextual category on mount so minute ticks or async sleep-metric
  // resolution never yanks the user out of the category they are actively reading.
  const initialCategoryRef = useRef<string>(selectedCategory || contextual.category);
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState(1); // 1 = forward (next), -1 = back (prev)
  const isDraggingRef = useRef(false);
  const autoAdvanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearAutoAdvance = useCallback(() => {
    if (autoAdvanceTimerRef.current !== null) {
      clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearAutoAdvance(), [clearAutoAdvance]);

  const activeCategory = selectedCategory || initialCategoryRef.current;
  const categoryItems = useMemo(
    () => allAzkar.filter((item) => item.category === activeCategory),
    [allAzkar, activeCategory]
  );

  // Reset index when category changes
  useEffect(() => {
    clearAutoAdvance();
    setActiveIndex(0);
  }, [activeCategory, clearAutoAdvance]);

  // Clamp index safely whenever the list changes
  const safeIndex =
    categoryItems.length > 0 ? Math.max(0, Math.min(activeIndex, categoryItems.length - 1)) : 0;

  useEffect(() => {
    if (safeIndex !== activeIndex) {
      setActiveIndex(safeIndex);
    }
  }, [safeIndex, activeIndex]);

  const item = categoryItems[safeIndex];
  const completedCount = item ? progress.counts[item.id] || 0 : 0;
  const targetCount = item?.count ?? 0;
  const isFinished = !!item && targetCount > 0 && completedCount >= targetCount;
  const isCategoryCompleted = useMemo(
    () => categoryItems.length > 0 && categoryItems.every((ci) => (progress.counts[ci.id] || 0) >= ci.count),
    [categoryItems, progress.counts]
  );

  // Android: every zekr opens at its first line, shrunk if needed so all of it is on screen.
  const textBoxRef = useFitText<HTMLDivElement>(`${item?.id}:${fontSize}`, IS_ANDROID);

  const handleIncrement = useCallback(
    (id: string, count: number) => {
      const cat = allAzkar.find((i) => i.id === id)?.category;
      const catItems = allAzkar.filter((i) => i.category === cat);
      const allDone = catItems.every((ci) => {
        const current = ci.id === id ? count : progress.counts[ci.id] || 0;
        return current >= ci.count;
      });
      updateCount({ zekrId: id, count, categoryName: cat, categoryCompleted: allDone });
    },
    [allAzkar, progress.counts, updateCount]
  );

  const advanceToNextIndex = useCallback(() => {
    clearAutoAdvance();
    setDirection(1);
    setActiveIndex((i) => {
      if (categoryItems.length === 0) return 0;
      return Math.min(i + 1, categoryItems.length - 1);
    });
  }, [categoryItems.length, clearAutoAdvance]);

  const next = useCallback(() => {
    // Advancing past a zekr counts it as read, even without tapping its counter —
    // moving on is itself the signal that the user read it.
    if (item && completedCount < targetCount) {
      handleIncrement(item.id, targetCount);
    }
    advanceToNextIndex();
  }, [item, completedCount, targetCount, handleIncrement, advanceToNextIndex]);

  const prev = useCallback(() => {
    clearAutoAdvance();
    setDirection(-1);
    setActiveIndex((i) => Math.max(i - 1, 0));
  }, [clearAutoAdvance]);

  const handleTap = useCallback(() => {
    if (isDraggingRef.current) return;
    if (!item || isFinished) return;

    if (hapticFeedback && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(20);
      } catch {}
    }

    const newCount = completedCount + 1;
    handleIncrement(item.id, newCount);

    if (newCount >= targetCount) {
      if (soundEnabled && typeof window !== 'undefined' && 'AudioContext' in window) {
        try {
          const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(659.25, ctx.currentTime);
          gain.gain.setValueAtTime(0.08, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start();
          osc.stop(ctx.currentTime + 0.3);
        } catch {}
      }
      // Schedule a single tracked auto-advance (never stacks or double-fires).
      clearAutoAdvance();
      if (safeIndex < categoryItems.length - 1) {
        autoAdvanceTimerRef.current = setTimeout(() => {
          autoAdvanceTimerRef.current = null;
          advanceToNextIndex();
        }, 500);
      }
    }
  }, [
    item,
    isFinished,
    hapticFeedback,
    completedCount,
    handleIncrement,
    targetCount,
    soundEnabled,
    safeIndex,
    categoryItems.length,
    clearAutoAdvance,
    advanceToNextIndex,
  ]);

  // Swipe handling:
  // In RTL Arabic reading order, swipe right (dx > 0) advances to the next item,
  // swipe left (dx < 0) goes to the previous item.
  const handleDragEnd = useCallback(
    (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
      const dx = info.offset.x;
      const vx = info.velocity.x;

      const isSwipeLeft = dx < -45 || vx < -100;
      const isSwipeRight = dx > 45 || vx > 100;

      if (isSwipeRight) {
        next();
      } else if (isSwipeLeft) {
        prev();
      }

      // Allow a brief delay before enabling tap again so the drag release doesn't count
      setTimeout(() => {
        isDraggingRef.current = false;
      }, 90);
    },
    [prev, next]
  );

  const handleDragStart = useCallback(() => {
    clearAutoAdvance();
    isDraggingRef.current = true;
  }, [clearAutoAdvance]);

  const handleSwitchCategory = (cat: string) => {
    clearAutoAdvance();
    setSelectedCategory(cat);
    setActiveIndex(0);
  };

  const handleResetCategory = () => {
    clearAutoAdvance();
    resetCategory(categoryItems.map((ci) => ci.id));
    setDirection(-1);
    setActiveIndex(0);
  };

  const progressPct = item && targetCount > 0 ? Math.min(100, (completedCount / targetCount) * 100) : 0;

  // Font sizing for mobile
  const fontSizeClass =
    fontSize === 'sm'
      ? 'text-lg sm:text-xl leading-relaxed'
      : fontSize === 'base'
      ? 'text-xl sm:text-2xl leading-relaxed'
      : fontSize === 'lg'
      ? 'text-2xl sm:text-3xl leading-loose'
      : 'text-3xl sm:text-4xl leading-loose';

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-background">
      {/* Category Pills & Top Quick Actions */}
      <div className="flex items-center gap-2 border-b border-border/60 px-3 py-2 shrink-0 bg-background/80 backdrop-blur-md">
        <div className="no-scrollbar flex flex-1 items-center gap-1.5 overflow-x-auto">
          {categories.map((cat) => {
            const isSel = cat.name === activeCategory;
            return (
              <button
                key={cat.name}
                onClick={() => handleSwitchCategory(cat.name)}
                className={cn(
                  'shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-medium transition-all active:scale-95',
                  isSel
                    ? 'border-primary bg-primary font-semibold text-primary-foreground'
                    : 'border-border/60 bg-card text-muted-foreground'
                )}
              >
                {cat.name}
              </button>
            );
          })}
        </div>

        {/* Sound toggle button */}
        <button
          onClick={toggleSound}
          aria-pressed={soundEnabled}
          aria-label="الصوت"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border/60 bg-card text-muted-foreground transition-all active:scale-95 active:bg-secondary"
          title="الصوت"
        >
          {soundEnabled ? <Volume2 size={16} className="text-primary" /> : <VolumeX size={16} />}
        </button>
      </div>

      {/* Reader area: single always-mounted swipeable surface (never unmounts via AnimatePresence
          exit-stacking, eliminating blank/disappearing cards on rapid taps or auto-advance). */}
      <div className="relative flex-1 overflow-hidden" data-no-pull-refresh>
        {!item ? (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            لا توجد أذكار في هذا التصنيف
          </div>
        ) : (
          <motion.div
            drag="x"
            dragDirectionLock
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.12}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
            onClick={handleTap}
            className="flex h-full w-full cursor-pointer select-none flex-col justify-between touch-none"
          >
            {/* Progress + index + bookmark bar */}
            <div className="flex items-center justify-between px-5 pt-3 text-xs text-muted-foreground shrink-0">
              <span className="font-semibold text-foreground/80">
                {safeIndex + 1} / {categoryItems.length}
              </span>

              <div className="h-1.5 w-32 overflow-hidden rounded-full bg-secondary" dir="rtl">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-200"
                  style={{ width: `${((safeIndex + 1) / categoryItems.length) * 100}%` }}
                />
              </div>

              <div className="flex items-center gap-1">
                {isCategoryCompleted && (
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleResetCategory();
                    }}
                    aria-label="إعادة الأذكار"
                    title="إعادة الأذكار"
                    className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors active:scale-90 active:text-foreground"
                  >
                    <RotateCcw size={16} />
                  </button>
                )}
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFavorite(item.id);
                  }}
                  aria-pressed={isFavorite(item.id)}
                  aria-label="المفضلة"
                  className={cn(
                    'flex h-9 w-9 items-center justify-center rounded-full transition-colors active:scale-90',
                    isFavorite(item.id)
                      ? 'text-amber-500'
                      : 'text-muted-foreground active:text-foreground'
                  )}
                  title="المفضلة"
                >
                  <Bookmark size={17} fill={isFavorite(item.id) ? 'currentColor' : 'none'} />
                </button>
              </div>
            </div>

            {/* Zekr text container - vertically centered, smooth enter-only transition */}
            {/* Keyed so a new zekr never inherits the previous one's scroll position. */}
            <div
              key={item.id}
              ref={textBoxRef}
              data-zekr-scroll
              className={cn(
                'flex min-h-0 flex-1 flex-col items-center overflow-y-auto touch-pan-y',
                IS_ANDROID ? 'px-4 py-2' : 'px-6 py-4'
              )}
            >
              <motion.div
                key={item.id}
                initial={{ opacity: 0.35, x: direction > 0 ? 24 : -24 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ type: 'tween', duration: 0.16, ease: 'easeOut' }}
                className="m-auto flex flex-col items-center"
              >
                <p
                  className={cn(
                    'font-arabic-quran text-center font-bold tracking-normal transition-colors duration-200',
                    fontSizeClass,
                    IS_ANDROID && 'leading-[1.8]!',
                    isFinished ? 'text-emerald-500' : 'text-foreground'
                  )}
                  dir="rtl"
                  lang="ar"
                >
                  {item.zekr}
                </p>

                {item.description && (
                  <p className="mt-3 max-w-sm text-center text-xs text-muted-foreground leading-relaxed" dir="rtl">
                    {item.description}
                  </p>
                )}
              </motion.div>
            </div>

            {/* Bottom interactive counter & controls (padded to clear the floating tab bar) */}
            <div
              className={cn(
                'flex shrink-0 flex-col items-center justify-center',
                // The navigation bar adds 6px above its pill, so no extra padding on Android.
                IS_ANDROID ? 'pt-1 pb-0' : 'pt-2 pb-[calc(96px+env(safe-area-inset-bottom))]'
              )}
            >
              {/* Visual tap button / counter indicator (click bubbles cleanly once to parent card) */}
              <button
                type="button"
                aria-label={isFinished ? 'تم الإتمام' : `عدّ الذكر ${completedCount} من ${targetCount}`}
                className={cn(
                  'relative flex h-24 w-24 flex-col items-center justify-center rounded-full shadow-lg transition-all duration-150 active:scale-90 touch-manipulation',
                  isFinished ? 'bg-emerald-500/10 text-emerald-500' : 'bg-card text-foreground'
                )}
              >
                {/* Circular progress ring around the counter */}
                <svg
                  className="absolute inset-0 h-full w-full -rotate-90"
                  viewBox="0 0 96 96"
                  aria-hidden="true"
                >
                  <circle
                    cx="48"
                    cy="48"
                    r="44"
                    fill="none"
                    strokeWidth="4"
                    className={isFinished ? 'stroke-emerald-500/20' : 'stroke-primary/20'}
                  />
                  <circle
                    cx="48"
                    cy="48"
                    r="44"
                    fill="none"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 44}
                    strokeDashoffset={2 * Math.PI * 44 * (1 - progressPct / 100)}
                    className={cn(
                      'transition-all duration-200',
                      isFinished ? 'stroke-emerald-500' : 'stroke-primary'
                    )}
                  />
                </svg>

                {isFinished ? (
                  <div className="flex flex-col items-center gap-1 text-emerald-500">
                    <Check size={28} strokeWidth={3} />
                    <span className="text-[11px] font-bold">تم الإتمام</span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center">
                    <span className="text-3xl font-black tracking-tight text-primary">
                      {completedCount}
                    </span>
                    <span className="text-[11px] font-medium text-muted-foreground">
                      من {targetCount}
                    </span>
                  </div>
                )}
              </button>

              {/* Gesture hint */}
              {!IS_ANDROID && (
                <div className="mt-4 text-center text-[11px] text-muted-foreground select-none">
                  اضغط للعد • اسحب لليمين للتالي • اسحب لليسار للسابق
                </div>
              )}
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
