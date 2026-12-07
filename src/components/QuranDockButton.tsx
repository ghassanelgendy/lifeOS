import { useEffect, useRef, type MouseEvent, type PointerEvent } from 'react';
import { Pause, Play } from 'lucide-react';
import { clsx } from 'clsx';
import type { QuranDock } from '../stores/useQuranDockStore';

export const LONG_PRESS_MS = 450;
const RING = 2 * Math.PI * 29;

/**
 * Shared tap / long-press (and optional desktop right-click) gesture handler for the Quran
 * playback controls button. Tap toggles playback; holding past LONG_PRESS_MS opens the sheet
 * without firing the subsequent click toggle.
 */
export function usePressOrHold(onTap: () => void, onHold: () => void, openOnContextMenu = false) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);
  const pointerTypeRef = useRef<string>('mouse');

  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  useEffect(() => cancel, []);

  return {
    onPointerDown: (e: PointerEvent) => {
      pointerTypeRef.current = e.pointerType || 'mouse';
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      held.current = false;
      cancel();
      timer.current = setTimeout(() => {
        held.current = true;
        onHold();
      }, LONG_PRESS_MS);
    },
    onPointerUp: cancel,
    onPointerLeave: cancel,
    onPointerCancel: cancel,
    onContextMenu: (e: MouseEvent) => {
      e.preventDefault();
      if (openOnContextMenu && pointerTypeRef.current !== 'touch' && !held.current) {
        cancel();
        onHold();
      }
    },
    onClick: () => {
      // The click that ends a long press must not also toggle playback.
      if (held.current) {
        held.current = false;
        return;
      }
      onTap();
    },
  };
}

/**
 * The round button beside the bottom bar on the Quran screen. Tap plays or pauses; press and hold
 * opens the player. The ring shows how far through the selected range playback is.
 */
export function QuranDockButton({ dock, className }: { dock: QuranDock; className?: string }) {
  const handlers = usePressOrHold(dock.toggle, dock.openPlayer);

  return (
    <button
      type="button"
      data-haptic="selection"
      aria-label={dock.isPlaying ? 'إيقاف مؤقت (اضغط مطولاً لخيارات الصوت)' : 'تشغيل (اضغط مطولاً لخيارات الصوت)'}
      {...handlers}
      className={clsx(
        'relative flex size-16 shrink-0 select-none items-center justify-center rounded-full bg-emerald-600 text-white shadow-md',
        'touch-manipulation transition-transform duration-150 active:scale-95',
        className,
      )}
    >
      <svg viewBox="0 0 64 64" className="absolute inset-0 size-full -rotate-90" aria-hidden>
        <circle cx="32" cy="32" r="29" fill="none" strokeWidth="3" className="stroke-white/25" />
        <circle
          cx="32"
          cy="32"
          r="29"
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={RING}
          strokeDashoffset={RING * (1 - Math.min(1, Math.max(0, dock.progress)))}
          className="stroke-white transition-[stroke-dashoffset] duration-300"
        />
      </svg>
      {dock.isPlaying ? (
        <Pause size={24} className="fill-current" aria-hidden />
      ) : (
        <Play size={24} className="ms-0.5 fill-current" aria-hidden />
      )}
    </button>
  );
}
