import { useRef, useState } from 'react';
import { Check, Clock, CircleSlash2 } from 'lucide-react';
import { cn } from '../lib/utils';
import { triggerHaptics } from '../lib/nativeBridge';

const SWIPE_THRESHOLD = 64;
const DONE_WIDTH = 82;
const WONT_DO_WIDTH = 92;
const POSTPONE_WIDTH = 74;

interface SwipeableRowProps {
  children: React.ReactNode;
  onDone?: () => void;
  onWontDo?: () => void;
  onPostpone?: () => void;
  onDelete?: () => void;
  showPostpone?: boolean;
  className?: string;
  flat?: boolean;
}

/**
 * Silky 60fps Android Material 3 SwipeableRow:
 * - Axis-locked so vertical scrolling never triggers accidental sideways jitter
 * - Zero transition lag while actively dragging (direct 1:1 GPU translate3d)
 * - Elastic resistance beyond action drawer width + haptic tick when crossing snap threshold
 * - Smooth M3 emphasized-decelerate spring snap on release
 */
export function SwipeableRow({
  children,
  onDone,
  onWontDo,
  onPostpone,
  showPostpone = true,
  className,
  flat = false,
}: SwipeableRowProps) {
  const [offset, setOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const startOffsetRef = useRef(0);
  const lockedAxisRef = useRef<'x' | 'y' | null>(null);
  const crossedThresholdRef = useRef(false);

  const visibleActionsWidth =
    (onDone ? DONE_WIDTH : 0) +
    (onWontDo ? WONT_DO_WIDTH : 0) +
    (showPostpone && onPostpone ? POSTPONE_WIDTH : 0);

  const maxSwipe = Math.max(visibleActionsWidth, SWIPE_THRESHOLD);

  const handleTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    startXRef.current = t.clientX;
    startYRef.current = t.clientY;
    startOffsetRef.current = offset;
    lockedAxisRef.current = null;
    crossedThresholdRef.current = offset >= SWIPE_THRESHOLD;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    const t = e.touches[0];
    const dx = startXRef.current - t.clientX; // positive = swiping left
    const dy = Math.abs(t.clientY - startYRef.current);

    if (lockedAxisRef.current === null) {
      if (Math.abs(dx) < 8 && dy < 8) return;
      if (Math.abs(dx) > dy * 1.25) {
        lockedAxisRef.current = 'x';
        setIsDragging(true);
      } else {
        lockedAxisRef.current = 'y';
        return;
      }
    }

    if (lockedAxisRef.current !== 'x') return;

    const raw = startOffsetRef.current + dx;
    let next: number;
    if (raw <= 0) {
      next = 0;
    } else if (raw <= maxSwipe) {
      next = raw;
    } else {
      // Soft rubber-band resistance beyond the action buttons
      next = maxSwipe + Math.pow(raw - maxSwipe, 0.65);
    }

    if (next >= SWIPE_THRESHOLD && !crossedThresholdRef.current) {
      crossedThresholdRef.current = true;
      void triggerHaptics('selection');
    } else if (next < SWIPE_THRESHOLD && crossedThresholdRef.current) {
      crossedThresholdRef.current = false;
    }

    setOffset(next);
  };

  const handleTouchEnd = () => {
    if (lockedAxisRef.current !== 'x') {
      lockedAxisRef.current = null;
      return;
    }
    lockedAxisRef.current = null;
    setIsDragging(false);

    if (offset >= SWIPE_THRESHOLD) {
      setOffset(maxSwipe);
    } else {
      setOffset(0);
    }
  };

  if (visibleActionsWidth <= 0) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div
      className={cn(
        flat ? 'relative overflow-hidden' : 'relative overflow-hidden rounded-m3-large',
        className
      )}
      style={{ touchAction: 'pan-y' }}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
    >
      {/* Revealed Material 3 action buttons */}
      <div
        className={cn(
          'absolute inset-y-0 right-0 flex items-stretch overflow-hidden',
          flat ? '' : 'rounded-r-m3-large',
          offset <= 1 ? 'opacity-0 pointer-events-none' : 'opacity-100'
        )}
        style={{ transition: isDragging ? 'none' : 'opacity 160ms ease-out' }}
      >
        {onDone && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              void triggerHaptics('success');
              setOffset(0);
              onDone();
            }}
            className="flex flex-col items-center justify-center gap-0.5 px-3 bg-emerald-600 text-white font-medium text-xs min-w-[82px] active:brightness-90 outline-none border-0"
          >
            <Check size={18} strokeWidth={2.4} />
            <span>Done</span>
          </button>
        )}
        {onWontDo && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              void triggerHaptics('medium');
              setOffset(0);
              onWontDo();
            }}
            className="flex flex-col items-center justify-center gap-0.5 px-3 bg-m3-surface-variant text-m3-on-surface-variant font-medium text-xs min-w-[92px] active:brightness-90 outline-none border-0"
          >
            <CircleSlash2 size={18} />
            <span>Skip</span>
          </button>
        )}
        {showPostpone && onPostpone && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              void triggerHaptics('light');
              setOffset(0);
              onPostpone();
            }}
            className="flex flex-col items-center justify-center gap-0.5 px-3 bg-amber-600 text-white font-medium text-xs min-w-[74px] active:brightness-90 outline-none border-0"
          >
            <Clock size={18} />
            <span>+1h</span>
          </button>
        )}
      </div>

      {/* Sliding foreground content */}
      <div
        className={cn(
          'relative z-10 overflow-hidden',
          flat
            ? offset > 0
              ? 'bg-m3-surface-container-low'
              : 'bg-transparent'
            : 'bg-m3-surface-container-low border border-m3-outline-variant/45 rounded-m3-large'
        )}
        style={{
          transform: `translate3d(-${offset}px, 0, 0)`,
          transition: isDragging ? 'none' : 'transform 260ms cubic-bezier(0.05, 0.7, 0.1, 1)',
          willChange: isDragging || offset > 0 ? 'transform' : 'auto',
        }}
      >
        {children}
      </div>
    </div>
  );
}
