/** The plan habits' view of one date, for the Health screen. */
import { useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { mealsComplete, planSourceOf, type PlanSource } from '../lib/planHabits';
import { useAuth } from './useAuth';
import { useHabits, useLogHabit } from './useHabits';
import { usePlanLogs } from './usePlanHabits';

export function usePlanDay(date: string) {
  const { user } = useAuth();
  const { data: habits } = useHabits();
  const anchors = (habits ?? []).filter((h) => planSourceOf(h));
  const logs = usePlanLogs(date, date, anchors.length > 0);
  const log = useLogHabit();
  const queryClient = useQueryClient();
  const today = format(new Date(), 'yyyy-MM-dd');

  const anchor = (source: PlanSource) => anchors.find((h) => planSourceOf(h) === source);
  const done = (source: PlanSource) => {
    const id = anchor(source)?.id;
    return !!id && !!logs.data?.some((l) => l.habit_id === id && l.date === date && l.completed);
  };
  /** Records the item on this date. Does nothing when it is not switched on or the date is ahead. */
  const mark = (source: PlanSource, completed: boolean) => {
    const habit = anchor(source);
    if (!habit || date > today || completed === done(source)) return;
    log.mutate({ habitId: habit.id, date, completed, skipPlanMirror: true });
  };
  /** After a meal tick: the Meals habit is done when every planned meal is. */
  const mirrorMeals = (planned: string[]) => {
    // Read from the cache, which holds every tick made so far, not from this render.
    mark('meals', mealsComplete(planned, queryClient.getQueryData<string[]>(['bio-meal-logs', user?.id, date]) ?? []));
  };

  return { anchor, done, mark, mirrorMeals, failed: log.isError, ready: logs.data !== undefined };
}
