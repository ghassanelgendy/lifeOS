import { useQuery } from '@tanstack/react-query';
import { DAY_MEAL_KEY, keepHistory } from '../lib/mealHistory';
import { supabase } from '../lib/supabase';
import { useAuth } from './useAuth';
import { PLAN_KEY, usePlanWrite } from './useBioPlan';
import type { Food, PlanMeal } from '../types/bioPlan';

export const FOOD_KEY = ['bio-foods'];
const MEAL_LOG_KEY = ['bio-meal-logs'];

export function useFoods() {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...FOOD_KEY, user?.id],
    queryFn: async () => {
      const { data, error } = await supabase.from('foods')
        .select('id, name, per_amount, unit, kcal, protein_g, carbs_g, fat_g, image_url, image_credit')
        .eq('user_id', user!.id).order('name');
      if (error) throw error;
      return (data ?? []) as Food[];
    },
    enabled: !!user?.id,
  });
}

export type FoodInput = Omit<Food, 'id'> & { id?: string };

// Editing a food changes the meals built from it, so the plan is refetched too.
// `sameNutrition` is set by an edit that cannot change any total (a new photo).
export const useSaveFood = () =>
  usePlanWrite<FoodInput & { sameNutrition?: boolean }>([FOOD_KEY, PLAN_KEY, DAY_MEAL_KEY], async (
    { id, sameNutrition, ...food }, user_id) => {
    if (!id) return supabase.from('foods').insert({ ...food, user_id });
    if (!sameNutrition) {
      const kept = await keepHistory('snapshot_food_history', { p_food_id: id });
      if (kept.error) return kept;
    }
    return supabase.from('foods').update(food).eq('id', id);
  });

export const useDeleteFood = () =>
  usePlanWrite<string>([FOOD_KEY], (id) => supabase.from('foods').delete().eq('id', id));

export type MealInput = Omit<PlanMeal, 'id' | 'meal_items'> & {
  id?: string;
  /** Set by an edit that cannot change any total (a new time or order). */
  sameNutrition?: boolean;
  foods: { food_id: string; amount: number }[];
};

/**
 * Saves a meal, then its foods. Foods are upserted before the others are removed,
 * so a failure part-way never empties a meal. A new meal's id is chosen by the caller,
 * which lets a retry update the same meal instead of adding a second one.
 */
export const useSaveMeal = () =>
  usePlanWrite<MealInput & { id: string }>([PLAN_KEY, DAY_MEAL_KEY], async (
    { foods, sameNutrition, ...meal }, user_id) => {
    if (!sameNutrition) {
      const kept = await keepHistory('snapshot_meal_history', { p_meal_id: meal.id });
      if (kept.error) return kept;
    }
    const saved = await supabase.from('plan_meals').upsert({ ...meal, user_id });
    if (saved.error) return saved;
    if (foods.length > 0) {
      const added = await supabase.from('meal_items').upsert(
        foods.map((f) => ({ ...f, meal_id: meal.id, user_id })), { onConflict: 'meal_id,food_id' });
      if (added.error) return added;
    }
    const stale = supabase.from('meal_items').delete().eq('meal_id', meal.id);
    return foods.length > 0 ? stale.not('food_id', 'in', `(${foods.map((f) => f.food_id).join(',')})`) : stale;
  });

/** Ids of the meals ticked off on one date. */
export function useMealLogs(date: string) {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...MEAL_LOG_KEY, user?.id, date],
    queryFn: async () => {
      const { data, error } = await supabase.from('meal_logs').select('meal_id')
        .eq('user_id', user!.id).eq('date', date);
      if (error) throw error;
      return (data ?? []).map((row) => row.meal_id as string);
    },
    enabled: !!user?.id,
  });
}

export const useToggleMeal = () =>
  usePlanWrite<{ date: string; meal_id: string; eaten: boolean }>([MEAL_LOG_KEY], ({ date, meal_id, eaten }, user_id) =>
    eaten
      ? supabase.from('meal_logs').upsert({ user_id, date, meal_id }, { onConflict: 'user_id,date,meal_id' })
      : supabase.from('meal_logs').delete().eq('user_id', user_id).eq('date', date).eq('meal_id', meal_id));
