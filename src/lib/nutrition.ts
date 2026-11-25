/** Pure rules for meals built from foods. */
import type { Food, MealItem, PlanMeal, TrainingPlan } from '../types/bioPlan';

type Portion = { food: Food; amount: number };

export function portionMacros(portions: Portion[]) {
  const sum = (key: 'kcal' | 'protein_g' | 'carbs_g' | 'fat_g') =>
    Math.round(portions.reduce((total, p) => total + (p.food[key] * p.amount) / p.food.per_amount, 0));
  return { kcal: sum('kcal'), protein_g: sum('protein_g'), carbs_g: sum('carbs_g'), fat_g: sum('fat_g') };
}

/** "150 g Chicken breast, 2 piece Egg" */
export const describePortions = (portions: Portion[]) =>
  portions.map((p) => `${p.amount} ${p.food.unit} ${p.food.name}`).join(', ');

/** A meal with foods takes its text and macros from them; others keep what was typed. */
export function withFoods(meal: PlanMeal): PlanMeal {
  const items: MealItem[] = meal.meal_items ?? [];
  if (items.length === 0) return meal;
  return { ...meal, items: describePortions(items), ...portionMacros(items) };
}

export const planWithFoods = (plan: TrainingPlan): TrainingPlan => ({
  ...plan,
  plan_meals: plan.plan_meals.map(withFoods),
});
