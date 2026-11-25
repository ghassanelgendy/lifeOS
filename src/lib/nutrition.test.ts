import { describe, expect, it } from 'vitest';
import { portionMacros, withFoods } from './nutrition';
import type { Food, PlanMeal } from '../types/bioPlan';

const rice: Food = { id: 'r', name: 'Rice', per_amount: 100, unit: 'g', kcal: 130, protein_g: 2.7, carbs_g: 28, fat_g: 0.3 };
const egg: Food = { id: 'e', name: 'Egg', per_amount: 1, unit: 'piece', kcal: 72, protein_g: 6.3, carbs_g: 0.4, fat_g: 4.8 };
const typed: PlanMeal = {
  id: 'm', plan_id: 'p', day_kind: 'normal', sort_order: 1, time_label: 'Lunch', items: 'Typed text',
  kcal: 500, protein_g: null, carbs_g: null, fat_g: null,
};

describe('nutrition', () => {
  it('scales each food by its own base amount and rounds the total', () => {
    expect(portionMacros([{ food: rice, amount: 200 }, { food: egg, amount: 2 }]))
      .toEqual({ kcal: 404, protein_g: 18, carbs_g: 57, fat_g: 10 });
  });

  it('keeps typed values for a meal without foods', () => {
    expect(withFoods(typed)).toBe(typed);
    expect(withFoods({ ...typed, meal_items: [] }).kcal).toBe(500);
  });

  it('builds text and macros from foods', () => {
    const meal = withFoods({ ...typed, meal_items: [{ food_id: 'e', amount: 2, food: egg }] });
    expect(meal).toMatchObject({ items: '2 piece Egg', kcal: 144, protein_g: 13 });
  });
});
