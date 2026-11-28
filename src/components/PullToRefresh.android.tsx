import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { cn } from '../lib/utils';
import { triggerHaptics } from '../lib/nativeBridge';

interface PullToRefreshProps {
  children: React.ReactNode;
}

const THRESHOLD = 68;
const MAX_PULL = 104;

/**
 * Material 3 Pull-to-Refresh for Android:
 * - Drops an elevated circular M3 surface-container-high indicator instead of shifting the whole page awkwardly
 * - Uses native rubber-band curve + zero-lag direct finger tracking
 * - Fires a crisp haptic tick the moment you cross the refresh threshold
 */
export function PullToRefresh({ children }: PullToRefreshProps) {
  const location = useLocation();
  const queryClient = useQueryClient();
  const isFixedLayout = location.pathname === '/tasks' || location.pathname === '/notes' || location.pathname === '/azkar';
  const [pullDistance, setPullDistance] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const startYRef = useRef<number | null>(null);
  const startXRef = useRef<number | null>(null);
  const pullRef = useRef(0);
  const crossedThresholdRef = useRef(false);
  const refreshingRef = useRef(false);

  const refresh = useCallback(async () => {
    refreshingRef.current = true;
    setIsRefreshing(true);
    setPullDistance(THRESHOLD);
    pullRef.current = THRESHOLD;

    try {
      void triggerHaptics('medium');
      await queryClient.invalidateQueries();
      await new Promise((resolve) => setTimeout(resolve, 650));
      void triggerHaptics('light');
    } finally {
      refreshingRef.current = false;
      setIsRefreshing(false);
      setPullDistance(0);
      pullRef.current = 0;
    }
  }, [queryClient]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isAnyParentScrolled = (target: EventTarget | null) => {
      let el = target as HTMLElement | null;
      while (el && el !== container) {
        const style = window.getComputedStyle(el);
        const overflowY = style.overflowY;
        if ((overflowY === 'auto' || overflowY === 'scroll') && el.scrollTop > 0.5) {
          return true;
        }
        el = el.parentElement;
      }
      return false;
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (refreshingRef.current || location.pathname === '/azkar') return;
      const target = e.target as Element | null;
      if (target?.closest?.('[data-lifeos-modal], [data-no-pull-refresh], [data-hscroll]')) {
        return;
      }
      if (!isAnyParentScrolled(e.target) && container.scrollTop <= 0.5) {
        startYRef.current = e.touches[0].clientY;
        startXRef.current = e.touches[0].clientX;
        crossedThresholdRef.current = false;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (startYRef.current === null || startXRef.current === null || refreshingRef.current) return;
      if (document.querySelector('[data-context-menu="true"]')) return;

      const currentY = e.touches[0].clientY;
      const currentX = e.touches[0].clientX;
      const dy = currentY - startYRef.current;
      const dx = Math.abs(currentX - startXRef.current);

      // Cancel pull if user is swiping horizontally
      if (pullRef.current === 0 && dx > Math.abs(dy) && dx > 10) {
        startYRef.current = null;
        return;
      }

      if (dy > 4 && !isAnyParentScrolled(e.target) && container.scrollTop <= 0.5) {
        if (e.cancelable) e.preventDefault();
        setIsDragging(true);
        // Smooth rubber-band damping curve
        const damped = Math.min(Math.pow(dy, 0.82) * 1.45, MAX_PULL);
        pullRef.current = damped;
        setPullDistance(damped);

        if (damped >= THRESHOLD && !crossedThresholdRef.current) {
          crossedThresholdRef.current = true;
          void triggerHaptics('selection');
        } else if (damped < THRESHOLD && crossedThresholdRef.current) {
          crossedThresholdRef.current = false;
        }
      } else if (pullRef.current > 0) {
        pullRef.current = 0;
        setPullDistance(0);
      }
    };

    const handleTouchEnd = () => {
      if (startYRef.current === null) return;
      setIsDragging(false);
      startYRef.current = null;
      startXRef.current = null;

      if (pullRef.current >= THRESHOLD && !refreshingRef.current) {
        void refresh();
      } else {
        pullRef.current = 0;
        setPullDistance(0);
      }
    };

    container.addEventListener('touchstart', handleTouchStart, { passive: true });
    container.addEventListener('touchmove', handleTouchMove, { passive: false });
    container.addEventListener('touchend', handleTouchEnd, { passive: true });
    container.addEventListener('touchcancel', handleTouchEnd, { passive: true });

    return () => {
      container.removeEventListener('touchstart', handleTouchStart);
      container.removeEventListener('touchmove', handleTouchMove);
      container.removeEventListener('touchend', handleTouchEnd);
      container.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, [refresh, location.pathname]);

  const progress = Math.min(pullDistance / THRESHOLD, 1);
  const indicatorY = isRefreshing ? 16 : Math.max(-48, pullDistance - 44);
  const showIndicator = isRefreshing || pullDistance > 4;

  return (
    <div
      ref={containerRef}
      data-lifeos-scroll-root
      className="h-full min-h-0 overflow-auto relative no-scrollbar overscroll-contain"
    >
      {/* Material 3 circular elevated refresh indicator */}
      <div
        className="fixed left-0 right-0 flex justify-center pointer-events-none z-40"
        style={{
          top: 'calc(3.5rem + var(--safe-area-inset-top))',
          opacity: showIndicator ? Math.min(1, progress * 1.25) : 0,
          transform: `translate3d(0, ${indicatorY}px, 0) scale(${isRefreshing ? 1 : 0.72 + progress * 0.28})`,
          transition: isDragging
            ? 'none'
            : 'transform 320ms cubic-bezier(0.05, 0.7, 0.1, 1), opacity 200ms ease-out',
          willChange: showIndicator ? 'transform, opacity' : 'auto',
        }}
      >
        <div className="size-10 rounded-full bg-m3-surface-container-high border border-m3-outline-variant/40 shadow-md flex items-center justify-center text-m3-primary">
          <RefreshCw
            size={20}
            strokeWidth={2.4}
            className={cn(isRefreshing && 'animate-spin')}
            style={
              isRefreshing
                ? undefined
                : { transform: `rotate(${Math.round(pullDistance * 4.2)}deg)` }
            }
          />
        </div>
      </div>

      {/* Subtle elastic content glide */}
      <div
        className={cn('relative origin-top', isFixedLayout ? 'h-full' : 'min-h-full')}
        style={{
          transform: pullDistance > 0 && !isRefreshing ? `translate3d(0, ${Math.round(pullDistance * 0.22)}px, 0)` : 'none',
          transition: isDragging ? 'none' : 'transform 320ms cubic-bezier(0.05, 0.7, 0.1, 1)',
        }}
      >
        {children}
      </div>
    </div>
  );
}
