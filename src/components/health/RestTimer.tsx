/** The countdown between sets: a buzz when it ends, and a notification if the app is away. */
import { useEffect, useState } from 'react';
import { triggerHaptics } from '../../lib/nativeBridge';
import { cancelRestAlert, scheduleRestAlert } from '../../lib/restAlert';
import { Button } from '../ui/Button';

export interface Rest {
  /** Null when no timer is shown. */
  endsAt: number | null;
  /** Whole seconds left; 0 once the rest is over. */
  left: number;
  start: (seconds: number, exercise: string) => void;
  stop: () => void;
}

const secondsTo = (end: number) => Math.max(0, Math.ceil((end - Date.now()) / 1000));

export function useRestTimer(): Rest {
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [left, setLeft] = useState(0);

  useEffect(() => {
    if (endsAt === null) return;
    // Measured against the clock, so time spent in the background counts.
    const timer = setInterval(() => {
      const next = secondsTo(endsAt);
      setLeft(next);
      if (next === 0) {
        clearInterval(timer);
        void triggerHaptics('success');
      }
    }, 250);
    return () => clearInterval(timer);
  }, [endsAt]);

  return {
    endsAt,
    left,
    start: (seconds, exercise) => {
      const end = Date.now() + seconds * 1000;
      setLeft(seconds);
      setEndsAt(end);
      void scheduleRestAlert(new Date(end), exercise);
    },
    stop: () => {
      setEndsAt(null);
      void cancelRestAlert();
    },
  };
}

export function RestBar({ rest }: { rest: Rest }) {
  if (rest.endsAt === null) return null;
  const clock = `${Math.floor(rest.left / 60)}:${String(rest.left % 60).padStart(2, '0')}`;
  return (
    <div className="mt-3 flex items-center justify-between gap-3 rounded-card bg-sunken p-3">
      <p role="timer" className="text-body font-semibold tabular-nums text-ink">
        {rest.left > 0 ? <><span>Resting</span> <span dir="ltr">{clock}</span></> : 'Rest over'}
      </p>
      <Button type="button" variant="ghost" onClick={rest.stop}>{rest.left > 0 ? 'Stop rest' : 'Close'}</Button>
    </div>
  );
}
