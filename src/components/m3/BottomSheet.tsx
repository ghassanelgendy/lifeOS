import type { ReactNode } from 'react';
import { Drawer } from 'vaul';
import { useBackLayer } from '../../lib/backStack';

interface BottomSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
}

/**
 * M3 modal bottom sheet (extra-large top corners, drag handle, scrim). vaul provides drag to
 * dismiss, the focus trap and Escape.
 */
export function BottomSheet({ open, onOpenChange, title, children }: BottomSheetProps) {
  useBackLayer(open, () => onOpenChange(false));

  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-[270] bg-m3-scrim/32" />
        <Drawer.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-[280] mx-auto flex max-h-[85dvh] max-w-[640px] flex-col rounded-t-m3-extra-large bg-m3-surface-container-low text-m3-on-surface outline-none"
        >
          <div className="mx-auto my-4 h-1 w-8 shrink-0 rounded-m3-full bg-m3-on-surface-variant/40" aria-hidden />
          <Drawer.Title className="shrink-0 px-6 pb-2 text-m3-title-small text-m3-on-surface-variant">
            {title}
          </Drawer.Title>
          <div
            className="min-h-0 overflow-y-auto overscroll-contain px-3"
            style={{ paddingBottom: 'calc(var(--safe-area-inset-bottom) + 12px)' }}
          >
            {children}
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
