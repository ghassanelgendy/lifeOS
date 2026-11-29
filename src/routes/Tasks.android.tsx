import { useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import clsx from 'clsx';
import { useI18n } from '../lib/i18n';
import TasksWeb from './Tasks.web';

/**
 * Android (M3) Tasks screen: wraps the shared Tasks workspace with M3 token mapping, swipeable
 * haptic rows (SwipeableRow.android.tsx), and a Material 3 Extended FAB that collapses to icon-only
 * on downward scroll and expands again on upward scroll.
 */
export default function Tasks() {
  const { t } = useI18n();
  const hostRef = useRef<HTMLDivElement>(null);
  const lastScrollTop = useRef(0);
  const [extended, setExtended] = useState(true);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const onScroll = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (!target || typeof target.scrollTop !== 'number') return;
      const top = target.scrollTop;
      const delta = top - lastScrollTop.current;
      if (top <= 16) setExtended(true);
      else if (delta > 12) setExtended(false);
      else if (delta < -12) setExtended(true);
      lastScrollTop.current = top;
    };
    host.addEventListener('scroll', onScroll, true);
    return () => host.removeEventListener('scroll', onScroll, true);
  }, []);

  return (
    <div ref={hostRef} data-m3-page="tasks" className="relative flex h-full min-h-0 flex-col">
      <TasksWeb />
      <button
        type="button"
        data-haptic="selection"
        data-m3-tasks-fab
        aria-label={t('tasks.newTask')}
        onClick={() => window.dispatchEvent(new CustomEvent('lifeos:openNewTask'))}
        style={{ bottom: 'calc(80px + var(--safe-area-inset-bottom) + 16px)' }}
        className={clsx(
          'fixed end-4 z-[95] inline-flex h-14 items-center justify-center gap-2 rounded-m3-large',
          'bg-m3-primary-container text-m3-on-primary-container shadow-lg',
          'transition-all duration-200 ease-m3-standard active:scale-95',
          extended ? 'px-5' : 'w-14 px-0',
        )}
      >
        <Plus className="size-6 shrink-0" aria-hidden />
        {extended && <span className="text-m3-label-large whitespace-nowrap">{t('tasks.newTask')}</span>}
      </button>
    </div>
  );
}
