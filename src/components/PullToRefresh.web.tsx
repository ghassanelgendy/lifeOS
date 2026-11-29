import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { cn } from '../lib/utils';
import { Spinner } from './ui/Spinner';
import { useHaptics } from '../hooks/useHaptics';
import { isAndroidNative } from '../lib/androidAuth';

interface PullToRefreshProps {
    children: React.ReactNode;
}

export function PullToRefresh({ children }: PullToRefreshProps) {
    const location = useLocation();
    const queryClient = useQueryClient();
    const haptic = useHaptics();
    const isFixedLayout = location.pathname === '/tasks' || location.pathname === '/notes';
    const [startY, setStartY] = useState<number | null>(null);
    const [pullDistance, setPullDistance] = useState(0);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    const THRESHOLD = 80; // Pixels to pull to trigger refresh
    const MAX_PULL = 120; // Max visual pull distance

    const refresh = useCallback(async () => {
        setIsRefreshing(true);
        setPullDistance(THRESHOLD); // Snap to threshold

        try {
            // Haptic feedback if available (the APK goes through the system-aware helper)
            if (isAndroidNative()) haptic('selection');
            else if (navigator.vibrate) navigator.vibrate(50);

            // Invalidate all queries
            await queryClient.invalidateQueries();
            // Artificial delay to show the spinner
            await new Promise(resolve => setTimeout(resolve, 800));
        } finally {
            setIsRefreshing(false);
            setPullDistance(0);
        }
    }, [queryClient, THRESHOLD, haptic]);

    useEffect(() => {
        // Add non-passive touch listeners to handle prevention of default scroll
        const container = containerRef.current;
        if (!container) return;

        const handleTouchStart = (e: TouchEvent) => {
            // Don't trigger when touching a dialog/modal (e.g. pulling dialog down to close)
            const target = e.target as Node;
            if (target && document.body.contains(target) && (target as Element).closest?.('[data-lifeos-modal]')) {
                return;
            }
            // Only enable pull if at the top of the container
            if (container.scrollTop <= 0) {
                setStartY(e.touches[0].clientY);
            }
        };

        const handleTouchMove = (e: TouchEvent) => {
            if (startY === null) return;
            if (isRefreshing) return;

            const currentY = e.touches[0].clientY;
            const diff = currentY - startY;

            // Only handle downward pull and if we are at the top
            if (diff > 0 && container.scrollTop <= 0) {
                // Prevent document/body overscroll so the LifeOS header doesn't get dragged (iOS)
                if (e.cancelable) {
                    e.preventDefault();
                }

                const resistance = diff * 0.5;
                setPullDistance(Math.min(resistance, MAX_PULL));
            }
        };

        const handleTouchEnd = () => {
            if (pullDistance > THRESHOLD) {
                refresh();
            } else {
                setPullDistance(0);
            }
            setStartY(null);
        };

        container.addEventListener('touchstart', handleTouchStart, { passive: true });
        container.addEventListener('touchmove', handleTouchMove, { passive: false });
        container.addEventListener('touchend', handleTouchEnd);

        return () => {
            container.removeEventListener('touchstart', handleTouchStart);
            container.removeEventListener('touchmove', handleTouchMove);
            container.removeEventListener('touchend', handleTouchEnd);
        };
    }, [startY, pullDistance, isRefreshing, refresh]);

    return (
        <div
            ref={containerRef}
            data-lifeos-scroll-root
            className="h-full min-h-0 overflow-auto relative no-scrollbar overscroll-contain"
        >
            {/* Refresh indicator in fixed top area - content does NOT move */}
            <div
                className="absolute top-0 left-0 right-0 flex justify-center items-center pointer-events-none z-50 h-12"
                style={{ transform: `translateY(${Math.min(pullDistance, 48) - 48}px)` }}
            >
                <div className={cn(
                    "border rounded-full p-2 shadow-sm flex items-center justify-center transition-opacity",
                    isAndroidNative()
                      ? "bg-m3-surface-container-high border-m3-outline-variant text-m3-primary"
                      : "bg-card border-border",
                    pullDistance > 10 ? "opacity-100" : "opacity-0"
                )}>
                    {isRefreshing ? (
                        <Spinner size="sm" decorative />
                    ) : (
                        <div
                            aria-hidden="true"
                            className="size-5 rounded-full border-2 border-primary/20 border-t-primary"
                            style={{ transform: `rotate(${pullDistance * 2}deg)` }}
                        />
                    )}
                </div>
            </div>

            {/* Content: on Tasks/Notes, h-full constrains to viewport so sidebar/columns span to bottom; elsewhere min-h-full allows scroll */}
            <div className={cn("relative", isFixedLayout ? "h-full" : "min-h-full")}>
                {children}
            </div>
        </div>
    );
}
