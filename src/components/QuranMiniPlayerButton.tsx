import { Pause, Play } from 'lucide-react';
import { clsx } from 'clsx';
import { useQuranPlayer } from '../../lib/quran-memorizer/src/player/QuranPlayerProvider';
import { usePressOrHold } from './QuranDockButton';
import { APP_BAR_BUTTON } from './m3/TopAppBar';

export type QuranMiniPlayerVariant = 'web-mobile' | 'web-desktop' | 'ios' | 'android';

const MINI_RING = 2 * Math.PI * 16;

function MiniRing({
  isPlaying,
  progress,
  sizeClass = 'size-9',
  iconSize = 14,
}: {
  isPlaying: boolean;
  progress: number;
  sizeClass?: string;
  iconSize?: number;
}) {
  const clamped = Math.min(1, Math.max(0, progress));
  return (
    <span
      className={clsx(
        'relative inline-flex shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white shadow-xs',
        sizeClass,
      )}
    >
      <svg viewBox="0 0 36 36" className="absolute inset-0 size-full -rotate-90" aria-hidden>
        <circle cx="18" cy="18" r="16" fill="none" strokeWidth="2.5" className="stroke-white/25" />
        <circle
          cx="18"
          cy="18"
          r="16"
          fill="none"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray={MINI_RING}
          strokeDashoffset={MINI_RING * (1 - clamped)}
          className="stroke-white transition-[stroke-dashoffset] duration-300"
        />
      </svg>
      {isPlaying ? (
        <Pause size={iconSize} className="fill-current" aria-hidden />
      ) : (
        <Play size={iconSize} className="ms-0.5 fill-current" aria-hidden />
      )}
    </span>
  );
}

/**
 * Compact persistent Quran player button shown in the brain-dump slot while a playback session
 * exists. Tap/click plays or pauses; long-press or desktop right-click opens the player sheet.
 */
export function QuranMiniPlayerButton({
  variant = 'web-mobile',
  collapsed = false,
  className,
}: {
  variant?: QuranMiniPlayerVariant;
  collapsed?: boolean;
  className?: string;
}) {
  const player = useQuranPlayer();
  const handlers = usePressOrHold(player.audio.togglePlayPause, player.openPlayerSheet, true);

  if (!player.sessionActive) return null;

  const { isPlaying, rangeProgress, surahMeta, audio } = player;
  const label = isPlaying
    ? `إيقاف مؤقت: سورة ${surahMeta.name} آية ${audio.currentAyahIndex}`
    : `تشغيل: سورة ${surahMeta.name} آية ${audio.currentAyahIndex}`;
  const hint =
    variant === 'web-desktop'
      ? `${label} · Right-click or hold for controls`
      : `${label} (اضغط مطولاً لخيارات الصوت)`;

  if (variant === 'web-desktop') {
    return (
      <button
        type="button"
        data-quran-mini-player
        data-ds
        aria-label={label}
        title={hint}
        {...handlers}
        className={clsx(
          'ds-t w-full flex items-center gap-2.5 rounded-control px-2.5 min-h-10 text-label font-medium select-none',
          'bg-sunken text-ink hover:bg-hover touch-manipulation cursor-pointer',
          collapsed && 'justify-center px-0 w-10 mx-auto',
          className,
        )}
      >
        <MiniRing isPlaying={isPlaying} progress={rangeProgress} sizeClass="size-7" iconSize={12} />
        {!collapsed && (
          <div className="min-w-0 flex-1 text-start">
            <span dir="rtl" className="block truncate font-arabic-title text-xs font-bold leading-tight">
              سورة {surahMeta.name} · آية {audio.currentAyahIndex}
            </span>
          </div>
        )}
      </button>
    );
  }

  if (variant === 'android') {
    return (
      <button
        type="button"
        data-quran-mini-player
        data-haptic="selection"
        aria-label={label}
        title={hint}
        {...handlers}
        className={clsx(APP_BAR_BUTTON, 'select-none active:scale-95 transition-transform', className)}
      >
        <MiniRing isPlaying={isPlaying} progress={rangeProgress} sizeClass="size-9" iconSize={15} />
      </button>
    );
  }

  if (variant === 'ios') {
    return (
      <button
        type="button"
        data-quran-mini-player
        data-haptic="selection"
        aria-label={label}
        title={hint}
        {...handlers}
        className={clsx(
          'w-9 h-9 flex items-center justify-center rounded-full select-none active:scale-95 transition-transform touch-manipulation',
          className,
        )}
      >
        <MiniRing isPlaying={isPlaying} progress={rangeProgress} sizeClass="size-9" iconSize={15} />
      </button>
    );
  }

  // web-mobile
  return (
    <button
      type="button"
      data-quran-mini-player
      aria-label={label}
      title={hint}
      {...handlers}
      className={clsx(
        'p-0.5 rounded-full select-none active:scale-95 transition-transform touch-manipulation flex items-center justify-center cursor-pointer',
        className,
      )}
    >
      <MiniRing isPlaying={isPlaying} progress={rangeProgress} sizeClass="size-8" iconSize={14} />
    </button>
  );
}
