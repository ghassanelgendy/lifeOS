import type { ElementType, ReactNode } from 'react';
import { clsx } from 'clsx';
import { Link } from 'react-router-dom';

/** M3 navigation bar: 80dp plus the gesture/navigation-bar inset. */
export function NavigationBar({ children }: { children: ReactNode }) {
  return (
    <nav
      aria-label="Main"
      data-tour="mobile-nav"
      className="shrink-0 bg-m3-surface-container"
      style={{ paddingBottom: 'var(--safe-area-inset-bottom)' }}
    >
      <ul className="flex h-20 items-stretch gap-2">{children}</ul>
    </nav>
  );
}

interface NavigationBarItemProps {
  label: string;
  icon: ElementType;
  active: boolean;
  /** Renders a link when set, otherwise a button. */
  to?: string;
  onClick?: () => void;
  badge?: boolean;
  /** For the item that opens a sheet. */
  expanded?: boolean;
  tourId?: string;
}

export function NavigationBarItem({ label, icon: Icon, active, to, onClick, badge, expanded, tourId }: NavigationBarItemProps) {
  const className = 'group flex h-full w-full select-none flex-col items-center justify-center gap-1 touch-manipulation';
  const content = (
    <>
      <span
        data-indicator
        className={clsx(
          'relative flex h-8 w-16 items-center justify-center rounded-m3-full transition-colors duration-200',
          active
            ? 'bg-m3-secondary-container text-m3-on-secondary-container'
            : 'text-m3-on-surface-variant group-active:bg-m3-on-surface/10',
        )}
      >
        <Icon size={24} strokeWidth={active ? 2.4 : 2} aria-hidden />
        {badge && (
          <span data-badge className="absolute end-4 top-1 size-1.5 rounded-m3-full bg-m3-error" aria-hidden />
        )}
      </span>
      <span
        className={clsx(
          'max-w-full truncate text-m3-label-medium',
          active ? 'text-m3-on-surface' : 'text-m3-on-surface-variant',
        )}
      >
        {label}
      </span>
    </>
  );

  return (
    <li className="min-w-0 flex-1">
      {to ? (
        <Link
          to={to}
          onClick={onClick}
          aria-current={active ? 'page' : undefined}
          data-haptic={active ? undefined : 'selection'}
          className={className}
          data-tour={tourId}
        >
          {content}
        </Link>
      ) : (
        <button
          type="button"
          data-haptic="selection"
          onClick={onClick}
          aria-haspopup="dialog"
          aria-expanded={expanded}
          aria-current={active ? 'true' : undefined}
          className={className}
          data-tour={tourId}
        >
          {content}
        </button>
      )}
    </li>
  );
}
