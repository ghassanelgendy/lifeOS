import { describe, expect, it } from 'vitest';
import { FOOD_STARTER_CATALOG } from '../data/foodCatalog';
import { FOOD_POOL } from '../data/foodDb';
import { bounds, swapOptions, toPoolPortion } from './mealGen';

describe('staples that used to have no alternatives', () => {
  it.each([
    ['starter-whey', 30],
    ['starter-coffee', 1],
    ['starter-garlic', 5],
    ['starter-tomato-paste', 30],
    ['starter-salad', 150],
  ])('%s can be swapped', (id, amount) => {
    const food = FOOD_STARTER_CATALOG.find((f) => f.id === id)!;
    const portion = toPoolPortion({ amount, food: { name: `${food.name} (Starter)`, unit: food.unit } }, FOOD_POOL)!;
    expect(portion.food.id).toBe(id);
    const options = swapOptions(portion, FOOD_POOL, [], [id]);
    expect(options.length).toBeGreaterThan(0);
    for (const o of options) {
      expect(o.food.role).toBe(portion.food.role);
      expect(o.amount).toBeGreaterThanOrEqual(bounds(o.food).min);
      expect(o.amount).toBeLessThanOrEqual(bounds(o.food).max);
    }
  });

  it('reads coffee measured in ml', () => {
    const portion = toPoolPortion({ amount: 240, food: { name: 'Espresso', unit: 'ml' } }, FOOD_POOL);
    expect(portion?.amount).toBe(240);
  });
});
