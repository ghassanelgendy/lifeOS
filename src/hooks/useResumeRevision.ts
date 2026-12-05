import { useEffect, useMemo, useState } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { format } from 'date-fns';

/** Re-renders when the app returns to the foreground and just after midnight. Nothing polls. */
export function useResumeRevision(): number {
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    // A sleeping phone delays timers, so every wake-up arms the midnight timer again.
    const arm = () => {
      clearTimeout(timer);
      const now = new Date();
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
      timer = setTimeout(bump, midnight.getTime() - now.getTime());
    };
    const bump = () => {
      setRevision((r) => r + 1);
      arm();
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') bump();
    };
    arm();
    document.addEventListener('visibilitychange', onVisible);
    const resume = CapacitorApp.addListener('resume', bump);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
      void Promise.resolve(resume).then((l) => l?.remove());
    };
  }, []);

  return revision;
}

/** The current local date. The same object until the day changes. */
export function useToday(): Date {
  useResumeRevision();
  const day = format(new Date(), 'yyyy-MM-dd');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => new Date(), [day]);
}
