import { describe, expect, it } from 'vitest';
import { fillFromNeeds, periodFactor, scaled, totalPrice, weeklyNeeds } from './grocery';
import type { DayMeal, Food, PlanMeal, TrainingPlan } from '../types/bioPlan';
import type { GroceryItem } from '../types/grocery';

const rice: Food = { id: 'r', name: 'Rice', per_amount: 100, unit: 'g', kcal: 130, protein_g: 3, carbs_g: 28, fat_g: 0 };

const meal = (day_kind: 'fasting' | 'normal', amount: number): PlanMeal => ({
  id: day_kind, plan_id: 'p', day_kind, sort_order: 1, time_label: '', items: '',
  kcal: null, protein_g: null, carbs_g: null, fat_g: null,
  meal_items: [{ food_id: rice.id, amount, food: rice }],
});

// Fasts on Mondays only
const plan: TrainingPlan = {
  id: 'p', fasting_weekdays: [1], fast_white_days: false, hijri_offset: 0,
  gym_time_normal: '08:00', gym_time_fasting: '20:00',
  target_kcal: null, target_protein_g: null, target_carbs_g: null, target_fat_g: null,
  plan_days: [], plan_meals: [meal('normal', 100), meal('fasting', 250)],
};

const item: GroceryItem = { id: '1', name: 'rice', quantity: 500, unit: 'g', price_egp: 20 };
const start = new Date(2026, 10, 28); // Saturday, outside Ramadan and Eid

describe('grocery', () => {
  it('scales by the days in the period', () => {
    expect(periodFactor(start, 'weekly')).toBe(1);
    expect(periodFactor(start, 'biweekly')).toBe(2);
    expect(periodFactor(new Date(2027, 1, 1), 'monthly')).toBe(4);
    expect(scaled(21, periodFactor(new Date(2026, 11, 1), 'monthly'))).toBe(93);
    expect(scaled(12, 30 / 7)).toBe(52);
    expect(scaled(1.5, 30 / 7)).toBe(6.43);
  });

  it('totals only priced items', () => {
    expect(totalPrice([item, { ...item, id: '2', price_egp: null }], 2)).toBe(40);
    expect(totalPrice([{ ...item, price_egp: null }], 1)).toBeNull();
  });

  it('adds up a week of meals by day kind and day changes', () => {
    expect(weeklyNeeds(plan, start)).toEqual([{ name: 'Rice', unit: 'g', quantity: 850 }]);
    const override = { id: 'o', date: '2026-11-30', fasting: false, workout_type: null, gym_time: null };
    expect(weeklyNeeds(plan, start, [override])[0].quantity).toBe(700);
  });

  it('applies a day meal with other foods to that date only', () => {
    const oats: Food = {
      id: 'o', name: 'Oats', per_amount: 100, unit: 'g', kcal: 389, protein_g: 17, carbs_g: 66, fat_g: 7,
    };
    const swap: DayMeal = {
      id: 'dm1',
      date: '2026-11-29',
      meal_id: 'normal',
      source: 'swap',
      items: '80 g Oats',
      kcal: 311,
      protein_g: 14,
      carbs_g: 53,
      fat_g: 6,
      foods: [{ food_id: oats.id, amount: 80, food: oats }],
    };
    expect(weeklyNeeds(plan, start, [], [swap])).toEqual([
      { name: 'Rice', unit: 'g', quantity: 750 },
      { name: 'Oats', unit: 'g', quantity: 80 },
    ]);
  });

  it('keeps the price per amount when refilling, and drops it when the unit changes', () => {
    expect(fillFromNeeds([{ name: 'Rice', unit: 'g', quantity: 750 }], [item]))
      .toEqual([{ name: 'rice', unit: 'g', quantity: 750, price_egp: 30 }]);
    expect(fillFromNeeds([{ name: 'Rice', unit: 'cup', quantity: 4 }], [item])[0].price_egp).toBeNull();
  });
});
