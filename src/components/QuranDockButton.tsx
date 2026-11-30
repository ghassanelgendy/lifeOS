import { useRef } from 'react';
import { Pause, Play } from 'lucide-react';
import { clsx } from 'clsx';
import type { QuranDock } from '../stores/useQuranDockStore';

const LONG_PRESS_MS = 450;
const RING = 2 * Math.PI * 29;

/**
 * The round button beside the bottom bar on the Quran screen. Tap plays or pauses; press and hold
 * opens the player. The ring shows how far through the selected range playback is.
 */
export function QuranDockButton({ dock, className }: { dock: QuranDock; className?: string }) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);

  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  return (
    <button
      type="button"
      data-haptic="selection"
      aria-label={dock.isPlaying ? 'إيقاف مؤقت (اضغط مطولاً لخيارات الصوت)' : 'تشغيل (اضغط مطولاً لخيارات الصوت)'}
      onPointerDown={() => {
        held.current = false;
        cancel();
        timer.current = setTimeout(() => {
          held.current = true;
          dock.openPlayer();
        }, LONG_PRESS_MS);
      }}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => {
        // The click that ends a long press must not also toggle playback.
        if (held.current) {
          held.current = false;
          return;
        }
        dock.toggle();
      }}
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
        <Play size={24} className="ml-0.5 fill-current" aria-hidden />
      )}
    </button>
  );
}
