import { describe, expect, it } from 'vitest';
import type { PoolFood } from '../data/foodDb';
import type { Food } from '../types/bioPlan';
import { planFoods } from './foodMatch';

const chickenPool: PoolFood = {
  id: 'usda-chicken-breast-grilled',
  name: 'Chicken breast',
  per_amount: 100,
  unit: 'g',
  grams_per_unit: 100,
  kcal: 165,
  protein_g: 31,
  carbs_g: 0,
  fat_g: 3.6,
  role: 'protein',
  slots: ['main'],
  allergens: [],
  source: 'USDA',
};

const eggPool: PoolFood = {
  id: 'usda-egg',
  name: 'Egg',
  per_amount: 1,
  unit: 'piece',
  grams_per_unit: 50,
  kcal: 72,
  protein_g: 6.3,
  carbs_g: 0.4,
  fat_g: 4.8,
  role: 'protein',
  slots: ['breakfast'],
  allergens: ['egg'],
  source: 'USDA',
};

const makeFood = (overrides: Partial<Food> = {}): Food => ({
  id: 'f1',
  name: 'Chicken breast',
  per_amount: 100,
  unit: 'g',
  kcal: 165,
  protein_g: 31,
  carbs_g: 0,
  fat_g: 3.6,
  image_url: null,
  ...overrides,
});

describe('planFoods', () => {
  it('creates a food when missing and rounds amount to 2 decimals', () => {
    const plan = planFoods([{ food: chickenPool, amount: 150.126 }], []);
    expect(plan.reuse).toEqual([]);
    expect(plan.create).toEqual([
      {
        food: {
          name: 'Chicken breast',
          per_amount: 100,
          unit: 'g',
          kcal: 165,
          protein_g: 31,
          carbs_g: 0,
          fat_g: 3.6,
          image_url: null,
        },
        amount: 150.13,
      },
    ]);
  });

  it('reuses an existing row when name, unit, and per-unit macros match', () => {
    const existing = makeFood({
      id: 'f-existing',
      name: '  chicken breast  ',
      per_amount: 50,
      unit: 'G',
      kcal: 83,
      protein_g: 15.5,
      carbs_g: 0.2,
      fat_g: 1.8,
    });
    const plan = planFoods([{ food: chickenPool, amount: 150 }], [existing]);
    expect(plan.create).toEqual([]);
    expect(plan.reuse).toEqual([{ food: existing, amount: 150 }]);
  });

  it('creates with "(USDA)" suffix when an existing row has different macros', () => {
    const different = makeFood({ id: 'f-diff', kcal: 240, fat_g: 12 });
    const plan = planFoods([{ food: chickenPool, amount: 120 }], [different]);
    expect(plan.reuse).toEqual([]);
    expect(plan.create).toHaveLength(1);
    expect(plan.create[0].food.name).toBe('Chicken breast (USDA)');
  });

  it('reuses an existing "(USDA)" row when the base name collides', () => {
    const different = makeFood({ id: 'f-diff', kcal: 240, fat_g: 12 });
    const usdaRow = makeFood({ id: 'f-usda', name: 'Chicken breast (USDA)' });
    const plan = planFoods([{ food: chickenPool, amount: 180 }], [different, usdaRow]);
    expect(plan.create).toEqual([]);
    expect(plan.reuse).toEqual([{ food: usdaRow, amount: 180 }]);
  });

  it('creates a suffixed food when the existing row has a different unit', () => {
    const eggInGrams = makeFood({
      id: 'f-egg-g',
      name: 'Egg',
      per_amount: 100,
      unit: 'g',
      kcal: 143,
      protein_g: 12.6,
      carbs_g: 0.7,
      fat_g: 9.5,
    });
    const plan = planFoods([{ food: eggPool, amount: 2 }], [eggInGrams]);
    expect(plan.reuse).toEqual([]);
    expect(plan.create).toHaveLength(1);
    expect(plan.create[0].food.name).toBe('Egg (USDA)');
  });
});
