import type { ReactNode } from 'react';
import { clsx } from 'clsx';
import { ArrowLeft } from 'lucide-react';

/** 48dp icon-button target used inside the app bar. */
export const APP_BAR_BUTTON =
  'flex size-12 shrink-0 items-center justify-center rounded-m3-full touch-manipulation active:bg-m3-on-surface/10';

interface TopAppBarProps {
  title: string;
  /** True when content is scrolled under the bar: the container takes the surface-container colour. */
  scrolled: boolean;
  /** Shows the leading back arrow when set. */
  onBack?: () => void;
  actions?: ReactNode;
}

/** M3 small top app bar: 64dp plus the status-bar inset. */
export function TopAppBar({ title, scrolled, onBack, actions }: TopAppBarProps) {
  return (
    <header
      data-scrolled={scrolled}
      className={clsx(
        'shrink-0 z-30 text-m3-on-surface transition-colors duration-200',
        scrolled ? 'bg-m3-surface-container' : 'bg-m3-surface',
      )}
      style={{ paddingTop: 'var(--safe-area-inset-top)' }}
    >
      <div className="flex h-16 items-center gap-1 px-1">
        {onBack && (
          <button type="button" onClick={onBack} aria-label="Back" className={APP_BAR_BUTTON}>
            <ArrowLeft size={24} className="rtl:-scale-x-100" aria-hidden />
          </button>
        )}
        <h1 className={clsx('min-w-0 flex-1 truncate text-m3-title-large', !onBack && 'ps-3')}>{title}</h1>
        {actions}
      </div>
    </header>
  );
}
