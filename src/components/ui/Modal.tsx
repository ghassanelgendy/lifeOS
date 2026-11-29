import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useUIStore } from '../../stores/useUIStore';
import { Capacitor } from '@capacitor/core';
import {
  Dialog,
  DialogSurface,
  DialogTitle,
  DialogBody,
  DialogContent,
  Button as FluentButton,
} from '@fluentui/react-components';
import { Dismiss24Regular } from '@fluentui/react-icons';
import { useBackLayer } from '../../lib/backStack';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  className?: string;
  panelStyle?: React.CSSProperties;
  swipeToClose?: boolean;
}

export function Modal({ isOpen, onClose, title, children, className, panelStyle, swipeToClose = true }: ModalProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const pointerDownOnBackdropRef = useRef(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const scrollPositionRef = useRef<number>(0);
  const touchStartYRef = useRef<number | null>(null);
  const [dragY, setDragY] = useState(0);
  const [sheetVisible, setSheetVisible] = useState(false);
  // ponytail: svh already excludes iOS keyboard — no JS tracking needed
  useBackLayer(isOpen, onClose); // Android system back

  const platformUIOverride = useUIStore((s) => s.platformUIOverride) || 'auto';
  const isPake = import.meta.env.MODE === 'pake' && (platformUIOverride === 'pake' || platformUIOverride === 'auto');

  const isIOS = import.meta.env.MODE === 'ios' || (typeof window !== 'undefined' && Capacitor.getPlatform() === 'ios');

  useEffect(() => {
    if (!isOpen || isPake || isIOS) return;
    const timer = window.setTimeout(() => {
      const root = panelRef.current;
      if (!root) return;
      const preferred = root.querySelector<HTMLElement>('[data-autofocus="true"], input[autofocus], textarea[autofocus]');
      const firstField = root.querySelector<HTMLElement>(
        'input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), select:not([disabled])'
      );
      const target = preferred ?? firstField;
      target?.focus();
    }, 120);

    return () => window.clearTimeout(timer);
  }, [isOpen, isPake, isIOS]);


  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };

    if (isOpen && !isPake) {
      setSheetVisible(false);
      document.addEventListener('keydown', handleEscape);

      // Only lock scroll on mobile (< 640px). On desktop, html/body already have
      // `overflow: hidden` from index.css and the scrollable area is a child container
      // (data-lifeos-scroll-root). Toggling overflow on body causes the OS scrollbar
      // to disappear/reappear, creating a ~15px layout jiggle — skip it on desktop.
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
          const scrollRootCleanup = document.querySelector('[data-lifeos-scroll-root]') as HTMLElement | null;
          if (scrollRootCleanup) {
            scrollRootCleanup.style.overflow = '';
            scrollRootCleanup.scrollTop = scrollPositionRef.current;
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

    return () => {
      document.removeEventListener('keydown', handleEscape);
    };
    // `onClose` is intentionally excluded: most callers pass an inline arrow function
    // that gets a new identity on every render, and this effect must only re-run when
    // the modal actually opens/closes (or platform mode changes) — not on every
    // unrelated re-render of the parent while the modal is open, which previously
    // tore down and replayed the open animation (sheet flashing hidden/visible).
  }, [isOpen, isPake]);

  if (!isOpen) return null;

  if (isPake) {
    const pakeDialog = (
      <Dialog open={isOpen} onOpenChange={(_, data) => { if (!data.open) onClose(); }}>
        <DialogSurface style={{ maxWidth: '600px', width: '100%', padding: '16px' }} className="font-sans text-foreground bg-card border border-border shadow-2xl">
          <DialogBody>
            <DialogTitle
              action={
                <FluentButton
                  appearance="subtle"
                  aria-label="close"
                  icon={<Dismiss24Regular />}
                  onClick={onClose}
                />
              }
            >
              {title}
            </DialogTitle>
            <DialogContent style={{ padding: '12px 0 0 0' }}>
              {children}
            </DialogContent>
          </DialogBody>
        </DialogSurface>
      </Dialog>
    );
    return createPortal(pakeDialog, document.body);
  }

  return createPortal(
    <div
      ref={overlayRef}
      data-lifeos-modal
      className={cn(
        'fixed inset-0 z-[110] font-sans text-foreground transition-opacity duration-200 flex flex-col justify-end sm:justify-center sm:items-center sm:p-4',
        isIOS ? 'bg-black/40' : 'bg-black/50 backdrop-blur-sm',
        sheetVisible ? 'opacity-100' : 'opacity-0'
      )}
      style={{
        height: '100%',
        overscrollBehavior: 'contain',
        paddingTop: 'calc(var(--safe-area-inset-top, env(safe-area-inset-top, 0px)) + 8px)',
      }}
      onMouseDown={(e) => {
        pointerDownOnBackdropRef.current = e.target === overlayRef.current;
      }}
      onClick={(e) => {
        // Only close when both press and release happen on the backdrop so text-selection drags don't dismiss the modal.
        const startedOnBackdrop = pointerDownOnBackdropRef.current;
        pointerDownOnBackdropRef.current = false;
        if (startedOnBackdrop && e.target === overlayRef.current) onClose();
      }}
    >
      <div
        ref={panelRef}
        className={cn(
          'w-full max-w-lg mx-auto flex flex-col min-h-0 overflow-hidden isolate sm:relative sm:bottom-auto sm:max-h-[85vh]',
          isIOS
            ? 'rounded-t-[28px] sm:rounded-[28px] ios-sheet'
            : 'shadow-2xl rounded-t-[24px] sm:rounded-2xl bg-card border border-border',
          className
        )}
        style={{
          position: 'relative',
          bottom: 'var(--keyboard-height, 0px)',
          maxHeight: 'calc(100% - var(--keyboard-height, 0px))',
          paddingBottom: isIOS ? 0 : 'var(--modal-safe-bottom, env(safe-area-inset-bottom, 0px))',
          transform: (typeof window !== 'undefined' && window.innerWidth >= 640)
            ? (sheetVisible ? 'none' : 'scale(0.96)')
            : (dragY > 0
              ? `translateY(${dragY}px)`
              : sheetVisible
                ? 'none'
                : 'translateY(100%)'),
          opacity: (typeof window !== 'undefined' && window.innerWidth >= 640)
            ? (sheetVisible ? 1 : 0)
            : 1,
          transition: (dragY > 0)
            ? 'none'
            : (typeof window !== 'undefined' && window.innerWidth >= 640)
              ? 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.2s ease-out'
              : 'transform 0.3s cubic-bezier(0.32, 0.72, 0, 1)',
          willChange: 'auto',
          ...panelStyle,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="shrink-0 sticky top-0 z-10"
          onTouchStart={(e) => {
            if (!swipeToClose || window.innerWidth >= 640) return;
            touchStartYRef.current = e.touches[0].clientY;
          }}
          onTouchMove={(e) => {
            if (!swipeToClose || window.innerWidth >= 640 || touchStartYRef.current == null) return;
            const delta = e.touches[0].clientY - touchStartYRef.current;
            setDragY(Math.max(0, delta));
          }}
          onTouchEnd={() => {
            if (!swipeToClose || window.innerWidth >= 640) return;
            const shouldClose = dragY > 90;
            setDragY(0);
            touchStartYRef.current = null;
            if (shouldClose) onClose();
          }}
          onTouchCancel={() => {
            setDragY(0);
            touchStartYRef.current = null;
          }}
          style={{ touchAction: 'none' }}
        >
          <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-muted-foreground/40 sm:hidden" />
          <div className={cn(
            'flex items-center justify-between p-4',
            isIOS ? 'border-b border-border bg-transparent' : 'border-b border-border bg-card'
          )}>
            <h2 className={cn('font-semibold truncate pr-8', isIOS ? 'text-[17px]' : 'text-lg')}>{title}</h2>
            <button
              onClick={onClose}
              aria-label="Close"
              className={cn(
                'rounded-full transition-all touch-manipulation absolute active:scale-95',
                isIOS
                  ? 'right-1 top-1 size-11 flex items-center justify-center text-muted-foreground active:opacity-60'
                  : 'p-1 right-3 top-3 hover:bg-secondary text-foreground'
              )}
            >
              <X size={20} />
            </button>
          </div>
        </div>
        <div
          className="flex flex-1 flex-col overflow-y-auto overflow-x-hidden min-h-0 overscroll-contain overscroll-y-auto min-w-0"
          style={{
            WebkitOverflowScrolling: 'touch',
            touchAction: 'pan-y',
            padding: '1rem',
            paddingBottom: 'calc(1rem + var(--modal-safe-bottom, env(safe-area-inset-bottom, 0px)))',
          }}
        >
          <div className="min-w-0">
            {children}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
