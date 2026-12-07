import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useAuth } from './useAuth';
import { planWithFoods } from '../lib/nutrition';
import { announcePlanChanged } from '../lib/planEvents';
import type { DayOverride, PlanDay, TrainingPlan } from '../types/bioPlan';

export const PLAN_KEY = ['bio-plan'];
const OVERRIDE_KEY = ['bio-day-overrides'];

/** The whole plan in one request (egress budget). null = no plan yet. */
export function useTrainingPlan() {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...PLAN_KEY, user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('training_plans')
        .select('*, plan_days(*), plan_meals(*, meal_items(food_id, amount, food:foods(*)))')
        .eq('user_id', user!.id)
        .maybeSingle();
      if (error) throw error;
      return data && planWithFoods(data as TrainingPlan);
    },
    enabled: !!user?.id,
  });
}

/** Overrides between two yyyy-MM-dd dates, inclusive. */
export function useDayOverrides(from: string, to: string) {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...OVERRIDE_KEY, user?.id, from, to],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('day_overrides')
        .select('*')
        .eq('user_id', user!.id)
        .gte('date', from)
        .lte('date', to);
      if (error) throw error;
      return (data ?? []) as DayOverride[];
    },
    enabled: !!user?.id,
  });
}

type PlanFields = Partial<Omit<TrainingPlan, 'id' | 'plan_days' | 'plan_meals'>>;

/** One Supabase write, then refetch the queries it changed. */
export function usePlanWrite<T>(keys: string[][], write: (input: T, userId: string) => PromiseLike<{ error: unknown }>) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: T) => {
      if (!user?.id) throw new Error('Not signed in');
      const { error } = await write(input, user.id);
      if (error) throw error;
    },
    onSuccess: () => {
      // Plan habits are rewritten from the changed plan.
      announcePlanChanged();
      return Promise.all(keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
    },
  });
}

export const useSavePlan = () =>
  usePlanWrite<PlanFields>([PLAN_KEY], (fields, user_id) =>
    supabase
      .from('training_plans')
      .upsert({ ...fields, user_id, updated_at: new Date().toISOString() }, { onConflict: 'user_id' }));

export const useSavePlanDay = () =>
  usePlanWrite<Omit<PlanDay, 'id'>>([PLAN_KEY], (day, user_id) =>
    supabase.from('plan_days').upsert({ ...day, user_id }, { onConflict: 'plan_id,weekday' }));

export const useDeleteMeal = () =>
  usePlanWrite<string>([PLAN_KEY], (id) => supabase.from('plan_meals').delete().eq('id', id));

export const useSaveOverride = () =>
  usePlanWrite<Omit<DayOverride, 'id'>>([OVERRIDE_KEY], (override, user_id) =>
    supabase.from('day_overrides').upsert({ ...override, user_id }, { onConflict: 'user_id,date' }));

export const useClearOverride = () =>
  usePlanWrite<string>([OVERRIDE_KEY], (date, user_id) =>
    supabase.from('day_overrides').delete().eq('user_id', user_id).eq('date', date));
