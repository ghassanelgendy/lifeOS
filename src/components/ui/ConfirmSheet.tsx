import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils';
import { Button } from './Button';
import { Capacitor } from '@capacitor/core';
import { useBackLayer } from '../../lib/backStack';

interface ConfirmSheetProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: 'default' | 'destructive' | 'outline' | 'ghost' | 'secondary';
  onConfirm: () => void;
  onCancel: () => void;
  isLoading?: boolean;
  children?: ReactNode;
}

export function ConfirmSheet({
  isOpen,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  confirmVariant = 'destructive',
  onConfirm,
  onCancel,
  isLoading = false,
  children,
}: ConfirmSheetProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const pointerDownOnBackdropRef = useRef(false);
  const scrollPositionRef = useRef<number>(0);
  const touchStartYRef = useRef<number | null>(null);
  const [dragY, setDragY] = useState(0);
  const [sheetVisible, setSheetVisible] = useState(false);

  const onCancelRef = useRef(onCancel);
  onCancelRef.current = onCancel;
  // Android system back: consumed while loading, otherwise the same as Cancel.
  useBackLayer(isOpen, () => {
    if (!isLoading) onCancel();
  });

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancelRef.current();
    };

    if (isOpen) {
      setSheetVisible(false);
      document.addEventListener('keydown', handleEscape);

      // Only lock scroll on mobile (< 640px). On desktop, html/body already have
      // `overflow: hidden` from index.css, so toggling it causes the OS scrollbar
      // to disappear/reappear, creating a ~15px layout jiggle.
      const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 640;
      const scrollRoot = document.querySelector('[data-lifeos-scroll-root]') as HTMLElement | null;

      if (!isDesktop) {
        if (scrollRoot) {
          scrollPositionRef.current = scrollRoot.scrollTop;
          scrollRoot.style.overflow = 'hidden';
        } else {
          scrollPositionRef.current = window.scrollY || document.documentElement.scrollTop;
          const body = document.body;
          const html = document.documentElement;
          body.style.overflow = 'hidden';
          html.style.overflow = 'hidden';
        }
      }

      const t = requestAnimationFrame(() => {
        requestAnimationFrame(() => setSheetVisible(true));
      });

      return () => {
        cancelAnimationFrame(t);
        document.removeEventListener('keydown', handleEscape);
        if (!isDesktop) {
          if (scrollRoot) {
            scrollRoot.style.overflow = '';
            scrollRoot.scrollTop = scrollPositionRef.current;
          } else {
            const body = document.body;
            const html = document.documentElement;
            body.style.overflow = '';
            html.style.overflow = '';
            requestAnimationFrame(() => window.scrollTo(0, scrollPositionRef.current));
          }
        }
      };
    }
    setSheetVisible(false);
    return () => document.removeEventListener('keydown', handleEscape);
    // `onCancel` intentionally excluded — see Modal.tsx for why depending on an
    // inline callback here causes the sheet to flash hidden/visible on unrelated
    // parent re-renders.
  }, [isOpen]);

  const isIOS = import.meta.env.MODE === 'ios' || (typeof window !== 'undefined' && Capacitor.getPlatform() === 'ios');

  if (!isOpen) return null;

  const sheetContent = (
    <div
      ref={overlayRef}
      data-lifeos-modal
      data-lifeos-confirm-sheet
      className={cn(
        'fixed inset-0 z-[110] transition-opacity duration-300 font-sans text-foreground',
        'flex flex-col justify-end sm:justify-center sm:items-center sm:p-4',
        isIOS ? 'bg-black/30 backdrop-blur-md' : 'bg-black/50 backdrop-blur-sm',
        sheetVisible ? 'opacity-100' : 'opacity-0'
      )}
      style={{
        height: '100%',
        overscrollBehavior: 'contain',
        paddingTop: 'calc(var(--safe-area-inset-top, env(safe-area-inset-top, 0px)) + 12px)',
      }}
      onMouseDown={(e) => {
        pointerDownOnBackdropRef.current = e.target === overlayRef.current;
      }}
      onClick={(e) => {
        const startedOnBackdrop = pointerDownOnBackdropRef.current;
        pointerDownOnBackdropRef.current = false;
        if (startedOnBackdrop && e.target === overlayRef.current && !isLoading) onCancel();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-sheet-title"
    >
      <div
        className={cn(
          'w-full max-w-lg mx-auto flex flex-col min-h-0 sm:relative sm:max-w-md',
          'rounded-t-[24px] sm:rounded-2xl',
          isIOS
            ? 'ios-sheet rounded-t-[28px] sm:rounded-[28px] overflow-hidden isolate'
            : 'border border-border bg-card shadow-2xl overflow-hidden isolate'
        )}
        style={{
          position: 'relative',
          maxHeight: '100%',
          paddingBottom: 'var(--modal-safe-bottom, env(safe-area-inset-bottom, 0px))',
          transform: (typeof window !== 'undefined' && window.innerWidth >= 640)
            ? (sheetVisible ? 'none' : 'scale(0.96)')
            : (dragY > 0
              ? `translateY(${dragY}px)`
              : sheetVisible
                ? 'translateY(0)'
                : 'translateY(100%)'),
          opacity: (typeof window !== 'undefined' && window.innerWidth >= 640)
            ? (sheetVisible ? 1 : 0)
            : 1,
          transition: (dragY > 0)
            ? 'none'
            : (typeof window !== 'undefined' && window.innerWidth >= 640)
              ? 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.2s ease-out'
              : 'transform 0.4s cubic-bezier(0.32, 0.72, 0, 1), opacity 0.3s ease-out',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <header
          className={cn(
            "sticky top-0 z-10 flex items-center justify-between min-h-[56px] px-4 shrink-0 border-b",
            isIOS ? "bg-transparent border-border" : "bg-card border-border"
          )}
          onTouchStart={(e) => {
            if (window.innerWidth >= 640) return;
            touchStartYRef.current = e.touches[0].clientY;
          }}
          onTouchMove={(e) => {
            if (window.innerWidth >= 640) return;
            if (touchStartYRef.current == null) return;
            const delta = e.touches[0].clientY - touchStartYRef.current;
            setDragY(Math.max(0, delta));
          }}
          onTouchEnd={() => {
            if (window.innerWidth >= 640) return;
            const shouldClose = dragY > 90;
            setDragY(0);
            touchStartYRef.current = null;
            if (shouldClose && !isLoading) onCancel();
          }}
          onTouchCancel={() => {
            setDragY(0);
            touchStartYRef.current = null;
          }}
          style={{ touchAction: 'none' }}
        >
          <button
            type="button"
            onClick={() => !isLoading && onCancel()}
            className={cn(
              "min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg transition-colors touch-manipulation -ms-1 active:scale-95",
              isIOS ? "text-muted-foreground hover:text-foreground hover:bg-white/10" : "hover:bg-secondary text-foreground"
            )}
            aria-label="Close"
          >
            <X size={22} />
          </button>
          <h2 id="confirm-sheet-title" className={cn("font-semibold text-foreground truncate absolute left-1/2 -translate-x-1/2 px-12", isIOS ? "text-[17px]" : "text-lg")}>
            {title}
          </h2>
          <div className="min-w-[44px]" />
        </header>

        <div className="p-4 space-y-4">
          <p className={cn(isIOS ? "text-[15px] text-center" : "text-sm", "text-muted-foreground")}>{message}</p>
          {children}
          {isIOS ? (
            <div className="space-y-2">
              <button
                type="button"
                onClick={onConfirm}
                disabled={isLoading}
                className={cn(
                  "w-full min-h-[50px] rounded-2xl bg-card text-[17px] font-semibold disabled:opacity-50",
                  confirmVariant === 'destructive' ? "text-destructive" : "text-primary"
                )}
              >
                {confirmLabel}
              </button>
              <button
                type="button"
                onClick={onCancel}
                disabled={isLoading}
                className="w-full min-h-[50px] rounded-2xl bg-card text-[17px] font-semibold text-primary disabled:opacity-50"
              >
                {cancelLabel}
              </button>
            </div>
          ) : (
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onCancel} disabled={isLoading}>
              {cancelLabel}
            </Button>
            <Button
              type="button"
              variant={confirmVariant}
              onClick={onConfirm}
              disabled={isLoading}
              data-haptic={confirmVariant === 'destructive' ? 'destructive' : undefined}
            >
              {confirmLabel}
            </Button>
          </div>
          )}
        </div>
      </div>
    </div>
  );

  return createPortal(sheetContent, document.body);
}
