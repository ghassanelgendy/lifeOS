import { forwardRef } from 'react';
import { cn } from '../../lib/utils';
import { triggerHaptics } from '../../lib/nativeBridge';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'secondary' | 'destructive' | 'ghost' | 'outline' | 'glass';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  haptic?: boolean;
}

/**
 * Material 3 Android Button: high-contrast WCAG AA filled/outlined/tonal variants,
 * touch-friendly targets, tactile press scale, ripple, and optional haptic feedback.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'default', size = 'md', haptic = true, children, disabled, onClick, ...props }, ref) => {
    const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
      if (haptic && !disabled) {
        void triggerHaptics(variant === 'destructive' ? 'medium' : 'light');
      }
      onClick?.(e);
    };

    return (
      <button
        ref={ref}
        disabled={disabled}
        onClick={handleClick}
        className={cn(
          'm3-ripple inline-flex items-center justify-center gap-2 text-center font-semibold rounded-full select-none touch-manipulation',
          'transition-[transform,background-color,box-shadow,opacity] duration-150 ease-m3-standard',
          'focus-visible:outline-none',
          'disabled:opacity-45 disabled:pointer-events-none active:scale-[0.96]',
          {
            // High-contrast Material 3 Filled / Tonal / Destructive / Outlined / Ghost variants
            'bg-primary text-primary-foreground shadow-xs active:brightness-90': variant === 'default',
            'bg-m3-surface-container-high text-m3-on-surface border border-m3-outline-variant/50 active:brightness-95':
              variant === 'secondary',
            'bg-destructive text-destructive-foreground shadow-xs active:brightness-90': variant === 'destructive',
            'bg-transparent text-m3-on-surface active:bg-m3-on-surface/10': variant === 'ghost',
            'border border-m3-outline bg-transparent text-m3-on-surface active:bg-m3-on-surface/10':
              variant === 'outline',
            'bg-m3-surface-container-high text-m3-on-surface border border-m3-outline-variant/60 active:bg-m3-surface-container-highest':
              variant === 'glass',
            // Touch-friendly Material 3 sizes. Heights are minimums: a label that wraps at a large
            // system font size grows the button instead of spilling out of it.
            'min-h-[40px] h-fit px-4 py-1.5 text-xs': size === 'sm',
            'min-h-[44px] h-fit px-5 py-2 text-sm': size === 'md',
            'min-h-[48px] h-fit px-6 py-2.5 text-base': size === 'lg',
            'min-h-[48px] min-w-[48px] h-12 w-12 p-0': size === 'icon',
          },
          className
        )}
        {...props}
      >
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
