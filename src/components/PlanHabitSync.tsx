/**
 * Keeps plan habits current and applies what was pressed on their reminders. It runs on start, on a
 * new day, after a plan change and on returning after a while. Nothing polls. Renders nothing.
 */
import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { useAuth } from '../hooks/useAuth';
import { useHabits, useLogHabit } from '../hooks/useHabits';
import { useResumeRevision } from '../hooks/useResumeRevision';
import { isOnline } from '../lib/offlineSync';
import { pendingPlanActions, PLAN_ACTION, removePlanAction } from '../lib/planActions';
import { planSourceOf } from '../lib/planHabits';
import { PLAN_CHANGED } from '../lib/planEvents';
import { requestPlanSync, syncPlanSchedules } from '../lib/planSync';
import { supabase } from '../lib/supabase';
import { useUIStore } from '../stores/useUIStore';

const AWAY_MS = 5 * 60_000;
/** Lets a skip or a change settle before the schedules are rewritten. */
const SETTLE_MS = 800;

function Sync({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const { data: habits } = useHabits();
  const logHabit = useLogHabit();
  const ready = useUIStore((s) => s.isRemoteUiSettingsReady);
  const skipped = useUIStore((s) => s.skippedWorkoutDays).join();
  const offDays = useUIStore((s) => s.offWorkoutDays).join();
  const place = useUIStore((s) => `${s.prayerLatitude},${s.prayerLongitude}`);
  const resumed = useResumeRevision();
  const today = format(new Date(), 'yyyy-MM-dd');
  const anchors = (habits ?? []).filter(planSourceOf).map((h) => h.id).join();

  const [changes, setChanges] = useState(0);
  const [presses, setPresses] = useState(0);
  const lastRun = useRef(0);

  useEffect(() => {
    const changed = () => setChanges((n) => n + 1);
    const pressed = () => setPresses((n) => n + 1);
    window.addEventListener(PLAN_CHANGED, changed);
    window.addEventListener('online', changed);
    window.addEventListener(PLAN_ACTION, pressed);
    return () => {
      window.removeEventListener(PLAN_CHANGED, changed);
      window.removeEventListener('online', changed);
      window.removeEventListener(PLAN_ACTION, pressed);
    };
  }, []);

  useEffect(() => {
    if (resumed && Date.now() - lastRun.current >= AWAY_MS) setChanges((n) => n + 1);
  }, [resumed]);

  useEffect(() => {
    if (!ready || !anchors) return;
    const timer = setTimeout(() => {
      lastRun.current = Date.now();
      void syncPlanSchedules(userId)
        .then((wrote) => (wrote ? queryClient.invalidateQueries({ queryKey: ['habits'] }) : undefined))
        .catch((error) => console.warn('Plan habits were not updated', error));
    }, SETTLE_MS);
    return () => clearTimeout(timer);
  }, [userId, ready, anchors, today, skipped, offDays, place, changes, queryClient]);

  const draining = useRef(false);
  const log = useRef(logHabit.mutateAsync);
  useEffect(() => {
    log.current = logHabit.mutateAsync;
  });

  useEffect(() => {
    // Before the settings arrive, a skip would be overwritten by the server copy.
    if (!ready || !habits || draining.current) return;
    draining.current = true;
    void (async () => {
      for (const press of pendingPlanActions(userId)) {
        if (!habits.some((h) => h.id === press.habitId)) continue;
        try {
          if (press.action === 'skip') {
            const done = isOnline()
              ? await supabase.from('habit_logs').select('completed').eq('habit_id', press.habitId).eq('date', press.date).maybeSingle()
              : null;
            const store = useUIStore.getState();
            // A day already done cannot be skipped.
            if (!done?.data?.completed && !store.skippedWorkoutDays.includes(press.date)) {
              store.skipWorkoutDay(press.date);
              requestPlanSync(userId, { kind: 'skip', date: press.date });
            }
          } else {
            await log.current({ habitId: press.habitId, date: press.date, completed: true });
          }
          removePlanAction(press);
        } catch (error) {
          // Kept for the next resume or reconnect.
          console.warn('A reminder action was not applied', error);
        }
      }
    })().finally(() => {
      draining.current = false;
    });
  }, [userId, ready, habits, presses, changes, resumed]);

  return null;
}

export function PlanHabitSync() {
  const { user } = useAuth();
  return user ? <Sync key={user.id} userId={user.id} /> : null;
}
