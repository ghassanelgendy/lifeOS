/** Pure rules for the grocery list. The database creates the task; these drive the preview and "fill from meals". */
import { addDays, addMonths, differenceInCalendarDays, format } from 'date-fns';
import { resolveDay } from './bioPlan';
import { applyDayMeals } from './nutrition';
import type { DayMeal, DayOverride, TrainingPlan } from '../types/bioPlan';
import type { GroceryItem, GroceryItemInput, GroceryPeriod } from '../types/grocery';

const round2 = (n: number) => Math.round(n * 100) / 100;

/** First day not covered. Matches create_grocery_list in the database. */
export function periodEnd(start: Date, period: GroceryPeriod): Date {
  if (period === 'monthly') return addMonths(start, 1);
  return addDays(start, period === 'weekly' ? 7 : 14);
}

/** How many weeks of food the period holds. */
export const periodFactor = (start: Date, period: GroceryPeriod) =>
  differenceInCalendarDays(periodEnd(start, period), start) / 7;

/** A whole weekly amount stays whole, rounded up: nobody buys part of an egg. */
export function scaled(weekly: number, factor: number) {
  const amount = round2(weekly * factor);
  return Number.isInteger(weekly) ? Math.ceil(amount) : amount;
}

/** null when no item has a price. */
export function totalPrice(items: GroceryItem[], factor: number): number | null {
  const priced = items.filter((i) => i.price_egp != null);
  if (priced.length === 0) return null;
  return Math.round(priced.reduce((sum, i) => sum + i.price_egp! * factor, 0));
}

/** Foods eaten by the meals of the seven days from `start`, following fasting rules and day changes. */
export function weeklyNeeds(
  plan: TrainingPlan,
  start: Date,
  overrides: DayOverride[] = [],
  dayMeals: DayMeal[] = [],
) {
  const needs = new Map<string, { name: string; unit: string; quantity: number }>();
  for (let i = 0; i < 7; i++) {
    const date = addDays(start, i);
    const isoDate = format(date, 'yyyy-MM-dd');
    const override = overrides.find((o) => o.date === isoDate);
    const meals = applyDayMeals(isoDate, resolveDay(date, plan, override).meals, dayMeals);
    for (const meal of meals) {
      for (const { food, amount } of meal.meal_items ?? []) {
        const need = needs.get(food.id) ?? { name: food.name, unit: food.unit, quantity: 0 };
        need.quantity = round2(need.quantity + amount);
        needs.set(food.id, need);
      }
    }
  }
  return [...needs.values()];
}

/**
 * Rows to write when filling from meals. Items matched by name keep their price,
 * scaled to the new quantity; a changed unit clears it. Other items are untouched.
 */
export function fillFromNeeds(
  needs: ReturnType<typeof weeklyNeeds>,
  items: GroceryItem[],
): GroceryItemInput[] {
  return needs.map((need) => {
    const old = items.find((i) => i.name.toLowerCase() === need.name.toLowerCase());
    const price = old?.price_egp != null && old.unit === need.unit
      ? round2((old.price_egp * need.quantity) / old.quantity)
      : null;
    return { ...need, name: old?.name ?? need.name, price_egp: price };
  });
}
