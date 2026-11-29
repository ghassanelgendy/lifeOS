import { useRef, useState } from 'react';
import { Check, Clock, CircleSlash2 } from 'lucide-react';
import { cn } from '../lib/utils';
import { useHaptics } from '../hooks/useHaptics';
import { useI18n } from '../lib/i18n';

const SWIPE_THRESHOLD = 80;
const DONE_WIDTH = 84;
const WONT_DO_WIDTH = 96;
const POSTPONE_WIDTH = 76;

interface SwipeableRowProps {
  children: React.ReactNode;
  onDone?: () => void;
  onWontDo?: () => void;
  onPostpone?: () => void;
  onDelete?: () => void;
  showPostpone?: boolean;
  className?: string;
}

/**
 * Android M3 swipeable list row: Material 3 tonal surface container, haptic feedback when
 * crossing the swipe snap threshold and on action tap, and RTL-aware swipe direction.
 */
export function SwipeableRow({
  children,
  onDone,
  onWontDo,
  onPostpone,
  showPostpone = true,
  className,
}: SwipeableRowProps) {
  const [offset, setOffset] = useState(0);
  const startX = useRef(0);
  const currentX = useRef(0);
  const crossedThreshold = useRef(false);
  const haptic = useHaptics();
  const { isRtl, t } = useI18n();

  const handleTouchStart = (e: React.TouchEvent) => {
    startX.current = e.touches[0].clientX;
    currentX.current = e.touches[0].clientX;
    crossedThreshold.current = offset >= SWIPE_THRESHOLD;
  };

  const visibleActionsWidth =
    (onDone ? DONE_WIDTH : 0)
    + (onWontDo ? WONT_DO_WIDTH : 0)
    + (showPostpone && onPostpone ? POSTPONE_WIDTH : 0);

  const maxSwipe = Math.max(visibleActionsWidth, SWIPE_THRESHOLD);

  const handleTouchMove = (e: React.TouchEvent) => {
    currentX.current = e.touches[0].clientX;
    const rawDiff = isRtl ? currentX.current - startX.current : startX.current - currentX.current;
    const value = Math.max(0, Math.min(rawDiff, maxSwipe));
    if (value >= SWIPE_THRESHOLD && !crossedThreshold.current) {
      crossedThreshold.current = true;
      haptic('selection');
    } else if (value < SWIPE_THRESHOLD && crossedThreshold.current) {
      crossedThreshold.current = false;
    }
    setOffset(value);
  };

  const handleTouchEnd = () => {
    if (offset >= SWIPE_THRESHOLD) {
      setOffset(maxSwipe);
    } else {
      setOffset(0);
    }
  };

  const hasActions = visibleActionsWidth > 0;

  if (!hasActions) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div
      className={cn('relative overflow-hidden rounded-m3-medium', className)}
      style={{ touchAction: 'pan-y' }}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
    >
      {/* Background M3 swipe actions */}
      <div
        className={cn(
          'absolute inset-y-0 flex items-stretch overflow-hidden',
          isRtl ? 'left-0 rounded-l-m3-medium' : 'right-0 rounded-r-m3-medium',
        )}
      >
        {onDone && (
          <button
            type="button"
            data-haptic="complete"
            onClick={(e) => {
              e.stopPropagation();
              setOffset(0);
              onDone();
            }}
            className="flex min-h-12 min-w-[84px] items-center justify-center gap-1.5 bg-m3-primary px-3 text-m3-label-large text-m3-on-primary active:opacity-80 outline-none border-0"
          >
            <Check size={16} />
            {t('common.done')}
          </button>
        )}
        {onWontDo && (
          <button
            type="button"
            data-haptic="selection"
            onClick={(e) => {
              e.stopPropagation();
              setOffset(0);
              onWontDo();
            }}
            className="flex min-h-12 min-w-[88px] items-center justify-center gap-1.5 bg-m3-surface-container-highest px-3 text-m3-label-large text-m3-on-surface active:opacity-80 outline-none border-0"
          >
            <CircleSlash2 size={16} />
            {t('common.wontDo')}
          </button>
        )}
        {showPostpone && onPostpone && (
          <button
            type="button"
            data-haptic="selection"
            onClick={(e) => {
              e.stopPropagation();
              setOffset(0);
              onPostpone();
            }}
            className="flex min-h-12 min-w-[72px] items-center justify-center gap-1.5 bg-m3-tertiary-container px-3 text-m3-label-large text-m3-on-tertiary-container active:opacity-80 outline-none border-0"
          >
            <Clock size={16} />
            +1h
          </button>
        )}
      </div>

      {/* Foreground M3 surface card */}
      <div
        className="relative z-10 overflow-hidden rounded-m3-medium border border-m3-outline-variant bg-m3-surface-container-low transition-transform duration-150 ease-out"
        style={{ transform: `translateX(${isRtl ? offset : -offset}px)` }}
      >
        {children}
      </div>
    </div>
  );
}
