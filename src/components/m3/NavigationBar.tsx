import { useState, type ElementType, type ReactNode } from 'react';
import { clsx } from 'clsx';
import { Link } from 'react-router-dom';

/**
 * M3 floating pill navigation bar (64dp height) centered above the gesture/navigation-bar inset.
 * When `action` is supplied (the circular `+` button), the pill narrows and the button grows in
 * beside it on the same centered row; both animate back when the screen has nothing to add.
 */
export function NavigationBar({ children, action }: { children: ReactNode; action?: ReactNode }) {
  // Kept after `action` goes away, so the button can animate out.
  const [shown, setShown] = useState(action);
  if (action && action !== shown) setShown(action);

  return (
    <div
      className="shrink-0 w-full bg-m3-surface px-3 pt-1.5"
      style={{ paddingBottom: 'calc(var(--safe-area-inset-bottom) + 10px)' }}
    >
      <div className="mx-auto flex w-full max-w-[420px] items-center justify-center">
        <nav
          aria-label="Main"
          data-tour="mobile-nav"
          className={clsx(
            'h-16 min-w-0 flex-1 rounded-full border border-m3-outline-variant/60 bg-m3-surface-container-high px-1.5 shadow-md',
            'transition-[max-width] duration-300 ease-m3-standard motion-reduce:transition-none',
            action ? 'max-w-[330px]' : 'max-w-[396px]',
          )}
        >
          <ul className="flex h-full items-stretch gap-0.5">{children}</ul>
        </nav>
        <div
          data-nav-action={action ? 'open' : 'closed'}
          inert={!action}
          className={clsx(
            'flex shrink-0 justify-end transition-[width] duration-300 ease-m3-standard motion-reduce:transition-none',
            action ? 'w-[74px]' : 'pointer-events-none w-0',
          )}
        >
          {/* Spins on its own fixed-size box, so the pivot stays put while the slot changes width. */}
          <div
            className={clsx(
              'flex size-16 shrink-0 transition-[scale,rotate,opacity] motion-reduce:transition-none',
              action
                ? 'scale-100 rotate-0 opacity-100 duration-500 ease-[cubic-bezier(0.34,1.4,0.64,1)]'
                : 'scale-0 -rotate-180 opacity-0 duration-300 ease-m3-standard',
            )}
          >
            {shown}
          </div>
        </div>
      </div>
    </div>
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
  const className = 'group flex h-full w-full select-none flex-col items-center justify-center gap-0.5 touch-manipulation';
  const content = (
    <>
      <span
        data-indicator
        className={clsx(
          'relative flex h-7 w-12 items-center justify-center rounded-m3-full transition-colors duration-200',
          active
            ? 'bg-m3-secondary-container text-m3-on-secondary-container'
            : 'text-m3-on-surface-variant group-active:bg-m3-on-surface/10',
        )}
      >
        <Icon size={21} strokeWidth={active ? 2.4 : 2} aria-hidden />
        {badge && (
          <span data-badge className="absolute end-2.5 top-0.5 size-1.5 rounded-m3-full bg-m3-error" aria-hidden />
        )}
      </span>
      <span
        className={clsx(
          'max-w-full truncate px-0.5 text-[11px] font-medium leading-tight',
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
