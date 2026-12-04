import { describe, expect, it } from 'vitest';
import {
  applyDayMeals,
  cookedPer100g,
  perServingMacros,
  portionMacros,
  recipeTotals,
  withFoods,
} from './nutrition';
import {
  parseOpenFoodFactsResponse,
  parseUsdaSearchResponse,
} from './nutritionLookup';
import { searchLocalFoodCatalog } from '../data/foodCatalog';
import { searchExerciseCatalog } from '../data/exerciseCatalog';
import type { DayMeal, Food, PlanMeal } from '../types/bioPlan';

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

  it('applyDayMeals replaces only the matching date and meal, clears note/image, and keeps id', () => {
    const m1: PlanMeal = {
      ...typed,
      id: 'm1',
      note: 'Original note',
      image_url: 'https://example.com/meal.jpg',
      meal_items: [{ food_id: rice.id, amount: 100, food: rice }],
    };
    const m2: PlanMeal = {
      ...typed,
      id: 'm2',
      note: 'Keep me',
      image_url: 'https://example.com/m2.jpg',
    };
    const swap: DayMeal = {
      id: 'dm1',
      date: '2026-12-04',
      meal_id: 'm1',
      source: 'swap',
      items: '2 piece Egg',
      kcal: 144,
      protein_g: 13,
      carbs_g: 1,
      fat_g: 10,
      foods: [{ food_id: egg.id, amount: 2, food: egg }],
    };
    const otherDate: DayMeal = { ...swap, id: 'dm2', date: '2026-12-05', meal_id: 'm2' };

    const result = applyDayMeals('2026-12-04', [m1, m2], [swap, otherDate]);

    expect(result[0]).toMatchObject({
      id: 'm1',
      items: '2 piece Egg',
      kcal: 144,
      protein_g: 13,
      carbs_g: 1,
      fat_g: 10,
      meal_items: swap.foods,
      note: null,
      image_url: null,
    });
    expect(result[1]).toBe(m2);
    expect(m1.note).toBe('Original note');
    expect(m1.image_url).toBe('https://example.com/meal.jpg');
  });

  it('computes composed dish macros and cooked-weight per-100g values (Shakshuka)', () => {
    const totals = recipeTotals([
      { name: 'Whole Egg', amount: 2, unit: 'piece', per_amount: 1, grams_per_unit: 50, kcal: 72, protein_g: 6.3, carbs_g: 0.4, fat_g: 4.8 },
      { name: 'Tomatoes', amount: 200, unit: 'g', per_amount: 100, grams_per_unit: 100, kcal: 18, protein_g: 0.9, carbs_g: 3.9, fat_g: 0.2 },
      { name: 'Olive Oil', amount: 14, unit: 'g', per_amount: 100, grams_per_unit: 100, kcal: 884, protein_g: 0, carbs_g: 0, fat_g: 100 },
    ]);
    expect(totals).toEqual({
      kcal: 303.8,
      protein_g: 14.4,
      carbs_g: 8.6,
      fat_g: 24,
      raw_grams: 314,
    });

    // Cooking evaporates water down to 250g cooked -> denser per 100g
    expect(cookedPer100g(totals, 250)).toEqual({
      kcal: 121.5,
      protein_g: 5.8,
      carbs_g: 3.4,
      fat_g: 9.6,
    });

    // Split across 2 servings
    expect(perServingMacros(totals, 2)).toEqual({
      kcal: 151.9,
      protein_g: 7.2,
      carbs_g: 4.3,
      fat_g: 12,
    });
  });
});

describe('nutritionLookup & exerciseCatalog', () => {
  it('parses USDA FoodData Central search results per 100g', () => {
    const parsed = parseUsdaSearchResponse({
      foods: [
        {
          fdcId: 171287,
          description: 'EGG, WHOLE, RAW, FRESH',
          foodNutrients: [
            { nutrientId: 1008, value: 143 },
            { nutrientId: 1003, value: 12.56 },
            { nutrientId: 1005, value: 0.72 },
            { nutrientId: 1004, value: 9.51 },
          ],
        },
      ],
    });
    expect(parsed).toHaveLength(1);
    expect(parsed[0]).toMatchObject({
      name: 'Egg, whole, raw, fresh',
      per_amount: 100,
      unit: 'g',
      kcal: 143,
      protein_g: 12.6,
      carbs_g: 0.7,
      fat_g: 9.5,
      source: 'USDA',
    });
  });

  it('parses Open Food Facts product responses', () => {
    const parsed = parseOpenFoodFactsResponse({
      products: [
        {
          code: '6221234567890',
          product_name: 'Greek Yogurt Plain',
          brands: 'Juhayna',
          nutriments: {
            'energy-kcal_100g': 75,
            proteins_100g: 10,
            carbohydrates_100g: 4,
            fat_100g: 2,
          },
        },
      ],
    });
    expect(parsed).toHaveLength(1);
    expect(parsed[0]).toMatchObject({
      name: 'Greek Yogurt Plain',
      brand: 'Juhayna',
      kcal: 75,
      protein_g: 10,
      source: 'Open Food Facts',
    });
  });

  it('searches local Egyptian & gym starter foods and exercise catalog by muscle', () => {
    expect(searchLocalFoodCatalog('قريش').length).toBeGreaterThan(0);
    expect(searchLocalFoodCatalog('tomato').length).toBeGreaterThan(0);

    const chest = searchExerciseCatalog('', 'Chest');
    expect(chest.length).toBeGreaterThanOrEqual(4);
    expect(chest.every((e) => e.image_urls.length === 2 && e.instructions.length > 0)).toBe(true);

    const rdl = searchExerciseCatalog('romanian', 'Hamstrings');
    expect(rdl.map((e) => e.slug)).toContain('romanian-deadlift');
  });
});
