import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useAuth } from './useAuth';
import type { DayOverride, PlanDay, PlanMeal, TrainingPlan } from '../types/bioPlan';

const PLAN_KEY = ['bio-plan'];
const OVERRIDE_KEY = ['bio-day-overrides'];

/** The whole plan in one request (egress budget). null = no plan yet. */
export function useTrainingPlan() {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...PLAN_KEY, user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('training_plans')
        .select('*, plan_days(*), plan_meals(*)')
        .eq('user_id', user!.id)
        .maybeSingle();
      if (error) throw error;
      return data as TrainingPlan | null;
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
export type MealInput = Omit<PlanMeal, 'id'> & { id?: string };

/** One Supabase write, then refetch the query it changed. */
export function usePlanWrite<T>(key: string[], write: (input: T, userId: string) => PromiseLike<{ error: unknown }>) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: T) => {
      if (!user?.id) throw new Error('Not signed in');
      const { error } = await write(input, user.id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: key }),
  });
}

export const useSavePlan = () =>
  usePlanWrite<PlanFields>(PLAN_KEY, (fields, user_id) =>
    supabase
      .from('training_plans')
      .upsert({ ...fields, user_id, updated_at: new Date().toISOString() }, { onConflict: 'user_id' }));

export const useSavePlanDay = () =>
  usePlanWrite<Omit<PlanDay, 'id'>>(PLAN_KEY, (day, user_id) =>
    supabase.from('plan_days').upsert({ ...day, user_id }, { onConflict: 'plan_id,weekday' }));

export const useSaveMeal = () =>
  usePlanWrite<MealInput>(PLAN_KEY, ({ id, ...meal }, user_id) =>
    id
      ? supabase.from('plan_meals').update(meal).eq('id', id)
      : supabase.from('plan_meals').insert({ ...meal, user_id }));

export const useDeleteMeal = () =>
  usePlanWrite<string>(PLAN_KEY, (id) => supabase.from('plan_meals').delete().eq('id', id));

export const useSaveOverride = () =>
  usePlanWrite<Omit<DayOverride, 'id'>>(OVERRIDE_KEY, (override, user_id) =>
    supabase.from('day_overrides').upsert({ ...override, user_id }, { onConflict: 'user_id,date' }));

export const useClearOverride = () =>
  usePlanWrite<string>(OVERRIDE_KEY, (date, user_id) =>
    supabase.from('day_overrides').delete().eq('user_id', user_id).eq('date', date));
