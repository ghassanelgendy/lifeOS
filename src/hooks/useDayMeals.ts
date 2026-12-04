import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { planFoods } from '../lib/foodMatch';
import type { Portion } from '../lib/mealGen';
import { describePortions, portionMacros } from '../lib/nutrition';
import { supabase } from '../lib/supabase';
import type { DayMeal, Food, MealItem } from '../types/bioPlan';
import { useAuth } from './useAuth';
import { PLAN_KEY, usePlanWrite } from './useBioPlan';
import { FOOD_KEY } from './useFood';

export const DAY_MEAL_KEY = ['bio-day-meals'];

const MISSING_TABLE_CODES = new Set(['PGRST205', '42P01', 'PGRST202']);
const FOOD_COLUMNS = 'id, name, per_amount, unit, kcal, protein_g, carbs_g, fat_g, image_url';
const round2 = (n: number) => Math.round(n * 100) / 100;
const norm = (s: string) => s.trim().toLowerCase();

export const isMissingTable = (e: unknown): boolean => {
  if (typeof e !== 'object' || e === null || !('code' in e)) return false;
  const code = (e as { code?: unknown }).code;
  return typeof code === 'string' && MISSING_TABLE_CODES.has(code);
};

async function ensureFoods(portions: Portion[], userId: string): Promise<MealItem[]> {
  const { data, error } = await supabase
    .from('foods')
    .select(FOOD_COLUMNS)
    .eq('user_id', userId);
  if (error) throw error;

  const rows = (data ?? []) as Food[];
  const plan = planFoods(portions, rows);

  let allFoods = rows;
  if (plan.create.length > 0) {
    const { data: inserted, error: insertError } = await supabase
      .from('foods')
      .insert(plan.create.map(({ food }) => ({ ...food, user_id: userId })))
      .select(FOOD_COLUMNS);
    if (insertError) throw insertError;

    const byName = new Map<string, Food>(
      ((inserted ?? []) as Food[]).map((f) => [norm(f.name), f]),
    );
    const createdRows = plan.create.map(({ food }) => {
      const match = byName.get(norm(food.name));
      if (!match) throw new Error(`Created food not returned: ${food.name}`);
      return match;
    });
    allFoods = [...rows, ...createdRows];
  }

  const resolved = plan.create.length > 0 ? planFoods(portions, allFoods).reuse : plan.reuse;
  const items: MealItem[] = [];
  const indexById = new Map<string, number>();
  for (const { food, amount } of resolved) {
    const idx = indexById.get(food.id);
    if (idx !== undefined) {
      items[idx] = { ...items[idx], amount: round2(items[idx].amount + amount) };
    } else {
      indexById.set(food.id, items.length);
      items.push({ food_id: food.id, amount, food });
    }
  }
  return items;
}

/** Per-date meal swaps and snapshots between two yyyy-MM-dd dates, inclusive. */
export function useDayMeals(from: string, to: string) {
  const { user } = useAuth();
  return useQuery<{ available: boolean; rows: DayMeal[] }>({
    queryKey: [...DAY_MEAL_KEY, user?.id, from, to],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('day_meals')
        .select('*')
        .eq('user_id', user!.id)
        .gte('date', from)
        .lte('date', to);
      if (error) {
        if (isMissingTable(error)) return { available: false, rows: [] };
        throw error;
      }
      return { available: true, rows: (data ?? []) as DayMeal[] };
    },
    enabled: !!user?.id,
  });
}

export function useSaveDayMeal() {
  return usePlanWrite<{ date: string; meal_id: string; portions: Portion[] }>(
    [DAY_MEAL_KEY, FOOD_KEY],
    async ({ date, meal_id, portions }, user_id) => {
      const foods = await ensureFoods(portions, user_id);
      const items = describePortions(foods);
      const macros = portionMacros(foods);
      return supabase
        .from('day_meals')
        .upsert(
          { user_id, date, meal_id, source: 'swap', items, ...macros, foods },
          { onConflict: 'user_id,date,meal_id' },
        );
    },
  );
}

export function useResetDayMeal() {
  return usePlanWrite<{ date: string; meal_id: string }>(
    [DAY_MEAL_KEY],
    ({ date, meal_id }, user_id) =>
      supabase
        .from('day_meals')
        .delete()
        .eq('user_id', user_id)
        .eq('date', date)
        .eq('meal_id', meal_id)
        .eq('source', 'swap'),
  );
}

export function useReplacePlanMeal() {
  return usePlanWrite<{ meal_id: string; portions: Portion[] }>(
    [PLAN_KEY, DAY_MEAL_KEY, FOOD_KEY],
    async ({ meal_id, portions }, user_id) => {
      const foods = await ensureFoods(portions, user_id);
      const items = describePortions(foods);
      const macros = portionMacros(foods);
      return supabase.rpc('replace_plan_meal', {
        p_meal_id: meal_id,
        p_today: format(new Date(), 'yyyy-MM-dd'),
        p_items: items,
        p_kcal: macros.kcal,
        p_protein_g: macros.protein_g,
        p_carbs_g: macros.carbs_g,
        p_fat_g: macros.fat_g,
        p_foods: foods.map(({ food_id, amount }) => ({ food_id, amount })),
      });
    },
  );
}
