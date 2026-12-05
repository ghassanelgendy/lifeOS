/**
 * Plan habits (gym, meals, fasting): whether the database supports them, their rows, and switching
 * them on and off.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format, parseISO, subDays, addDays } from 'date-fns';
import {
  dateRange, DEFAULT_PLAN_PREFS, PLAN_FUTURE_DAYS, PLAN_WEEK_SENTINEL, planHabitId, planPrefs,
  type PlanEntry, type PlanPrefs, type PlanSource,
} from '../lib/planHabits';
import { planHabitIds, syncPlanSchedules } from '../lib/planSync';
import { supabase } from '../lib/supabase';
import type { Habit, HabitLog } from '../types/schema';
import { useAuth } from './useAuth';

const COLUMN_MISSING = ['42703', 'PGRST204'];

/** False until the `plan_schedule` migration is applied; the feature stays hidden until then. */
export function usePlanSupport(): boolean {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['plan-support', user?.id],
    queryFn: async () => {
      const { error } = await supabase.from('habits').select('plan_schedule').limit(1);
      if (!error) return true;
      if (COLUMN_MISSING.includes(error.code ?? '')) return false;
      throw error;
    },
    enabled: !!user?.id,
    staleTime: 60 * 60_000,
  }).data === true;
}

/** The user's plan habits, switched-off ones included. */
export function usePlanAnchors(enabled: boolean) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['habits', 'plan-anchors', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase.from('habits').select('*').in('id', planHabitIds(user!.id));
      if (error) throw error;
      return (data ?? []) as Habit[];
    },
    enabled: enabled && !!user?.id,
  });
}

/** Logs of the plan habits between two yyyy-MM-dd dates (at most three rows a day). */
export function usePlanLogs(from: string, to: string, enabled: boolean) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['habit-logs', 'plan', user?.id, from, to],
    queryFn: async () => {
      const { data, error } = await supabase.from('habit_logs')
        .select('habit_id, date, completed, note')
        .in('habit_id', planHabitIds(user!.id))
        .gte('date', from)
        .lte('date', to)
        .order('date', { ascending: false });
      if (error) throw error;
      return (data ?? []) as HabitLog[];
    },
    enabled: enabled && !!user?.id,
  });
}

const NEW_ROW: Record<PlanSource, { title: string; color: string }> = {
  gym: { title: 'Gym', color: '#f97316' },
  meals: { title: 'Meals', color: '#22c55e' },
  fasting: { title: 'Fasting', color: '#8b5cf6' },
};

export interface PlanHabitChange {
  source: PlanSource;
  enabled?: boolean;
  surface?: 'habit' | 'task';
  remind?: boolean;
  notifyTime?: string;
  prefs?: Partial<PlanPrefs>;
}

export async function setPlanHabit(userId: string, change: PlanHabitChange): Promise<void> {
  const { source } = change;
  const id = planHabitId(userId, source);
  const found = await supabase.from('habits').select('*').eq('id', id).maybeSingle();
  if (found.error) throw found.error;
  let row = found.data as Habit | null;

  if (!row) {
    if (!change.enabled) return;
    row = {
      id,
      user_id: userId,
      ...NEW_ROW[source],
      description: '',
      frequency: 'Weekly',
      week_days: [...PLAN_WEEK_SENTINEL],
      target_count: 1,
      adherence_weight: 1,
      habit_type: 'standard',
      points_value: 0,
      notify_enabled: false,
      notify_time: source === 'meals' ? '21:00' : null,
      show_in_tasks: false,
      is_archived: false,
      plan_schedule: { prefs: DEFAULT_PLAN_PREFS },
    } as unknown as Habit;
    const { error } = await supabase.from('habits').insert(row);
    // Another device made it first: carry on and apply the choice to that row.
    if (error && error.code !== '23505') throw error;
  }

  const fields: Record<string, unknown> = {};
  if (change.enabled !== undefined) fields.is_archived = !change.enabled;
  if (change.surface) fields.show_in_tasks = change.surface === 'task';
  if (change.remind !== undefined) fields.notify_enabled = change.remind;
  if (change.notifyTime) fields.notify_time = change.notifyTime;
  if (Object.keys(fields).length > 0) {
    const { error } = await supabase.from('habits').update(fields).eq('id', id);
    if (error) throw error;
  }

  const switched = change.enabled !== undefined && change.enabled === Boolean(row.is_archived);
  if (change.prefs || switched) {
    const prefs: PlanPrefs = { ...planPrefs(row), ...change.prefs };
    const set: Record<string, PlanEntry | PlanPrefs> = {};
    const now = new Date();
    const today = format(now, 'yyyy-MM-dd');
    const off = (from: string, to: string) => dateRange(from, to).forEach((date) => (set[date] = { due: false }));
    if (switched && !change.enabled) {
      prefs.disabledOn = today;
      off(today, format(addDays(now, PLAN_FUTURE_DAYS), 'yyyy-MM-dd'));
    } else if (switched) {
      // The days it was off are not due, so they neither count as missed nor break a streak.
      const since = prefs.disabledOn ?? (row.updated_at ? format(parseISO(row.updated_at), 'yyyy-MM-dd') : today);
      off(since, format(subDays(now, 1), 'yyyy-MM-dd'));
      delete prefs.disabledOn;
    }
    const { error } = await supabase.rpc('merge_plan_schedule', { p_habit_id: id, p_set: { ...set, prefs }, p_fill: {} });
    if (error) throw error;
  }
  await syncPlanSchedules(userId);
}

export function useSetPlanHabit() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (change: PlanHabitChange) => {
      if (!user?.id) throw new Error('Not signed in');
      await setPlanHabit(user.id, change);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['habits'] }),
  });
}
