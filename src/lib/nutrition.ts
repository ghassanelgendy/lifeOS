/** Pure rules for meals built from foods and composed recipes with cooked-weight yield math. */
import type { DayMeal, Food, MealItem, PlanMeal, TrainingPlan } from '../types/bioPlan';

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

/** Overlay per-date swaps or snapshots onto the resolved meals for `date`. */
export function applyDayMeals(date: string, meals: PlanMeal[], rows: DayMeal[]): PlanMeal[] {
  return meals.map((meal) => {
    const row = rows.find((r) => r.date === date && r.meal_id === meal.id);
    if (!row) return meal;
    return {
      ...meal,
      items: row.items,
      kcal: row.kcal,
      protein_g: row.protein_g,
      carbs_g: row.carbs_g,
      fat_g: row.fat_g,
      meal_items: row.foods ?? [],
      image_url: null,
      note: null,
    };
  });
}

export interface RecipeIngredientInput {
  name: string;
  amount: number;
  unit: string;
  per_amount: number;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  /** Optional gram weight for `per_amount` of non-gram units (e.g. 50g for 1 large egg). */
  grams_per_unit?: number;
}

export interface MacroSummary {
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Estimate raw weight in grams of an ingredient line for cooked-yield defaults. */
export function estimateIngredientGrams(ing: RecipeIngredientInput): number {
  const u = ing.unit.trim().toLowerCase();
  if (u === 'g') return Math.max(0, ing.amount);
  if (u === 'kg') return Math.max(0, ing.amount * 1000);
  if (u === 'ml') return Math.max(0, ing.amount);
  if (u === 'l') return Math.max(0, ing.amount * 1000);
  if (u === 'tsp') return Math.max(0, ing.amount * 5);
  if (u === 'cup') return Math.max(0, ing.amount * 240);
  if (ing.grams_per_unit && ing.per_amount > 0) {
    return Math.max(0, (ing.grams_per_unit * ing.amount) / ing.per_amount);
  }
  return 0;
}

/** Sum raw ingredient macros and estimated raw weight (g) for a composed dish (e.g. Shakshuka). */
export function recipeTotals(ingredients: RecipeIngredientInput[]): MacroSummary & { raw_grams: number } {
  let kcal = 0;
  let protein_g = 0;
  let carbs_g = 0;
  let fat_g = 0;
  let raw_grams = 0;

  for (const ing of ingredients) {
    if (ing.per_amount <= 0 || ing.amount <= 0) continue;
    const ratio = ing.amount / ing.per_amount;
    kcal += ing.kcal * ratio;
    protein_g += ing.protein_g * ratio;
    carbs_g += ing.carbs_g * ratio;
    fat_g += ing.fat_g * ratio;
    raw_grams += estimateIngredientGrams(ing);
  }

  return {
    kcal: round1(kcal),
    protein_g: round1(protein_g),
    carbs_g: round1(carbs_g),
    fat_g: round1(fat_g),
    raw_grams: Math.round(raw_grams),
  };
}

/**
 * The cooked-weight trick: cooking evaporates (or absorbs) water without changing total macros.
 * Dividing the whole pot's raw macros by the final cooked weight gives accurate per-100g values.
 */
export function cookedPer100g(totals: MacroSummary, cookedWeightGrams: number): MacroSummary {
  if (cookedWeightGrams <= 0) {
    return { kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0 };
  }
  const factor = 100 / cookedWeightGrams;
  return {
    kcal: round1(totals.kcal * factor),
    protein_g: round1(totals.protein_g * factor),
    carbs_g: round1(totals.carbs_g * factor),
    fat_g: round1(totals.fat_g * factor),
  };
}

/** Divide a composed recipe's total macros evenly across N servings. */
export function perServingMacros(totals: MacroSummary, servings: number): MacroSummary {
  if (servings <= 0) {
    return { kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0 };
  }
  return {
    kcal: round1(totals.kcal / servings),
    protein_g: round1(totals.protein_g / servings),
    carbs_g: round1(totals.carbs_g / servings),
    fat_g: round1(totals.fat_g / servings),
  };
}
