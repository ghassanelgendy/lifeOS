import { describe, expect, it } from 'vitest';
import { FOOD_POOL, type Allergen, type Slot } from '../data/foodDb';
import { MEAL_TEMPLATES } from '../data/mealTemplates';
import {
  bounds,
  generateAllMeals,
  generateMeals,
  slotOf,
  swapOptions,
  toPoolPortion,
  toSwapPortion,
  type Target,
} from './mealGen';

const poolById = new Map(FOOD_POOL.map((f) => [f.id, f]));
const SLOTS: Slot[] = ['breakfast', 'main', 'snack'];

describe('MEAL_TEMPLATES integrity', () => {
  it('has at least 80 templates and at least 28 per slot', () => {
    expect(MEAL_TEMPLATES.length).toBeGreaterThanOrEqual(80);
    for (const slot of SLOTS) {
      const count = MEAL_TEMPLATES.filter((t) => t.slots.includes(slot)).length;
      expect(count).toBeGreaterThanOrEqual(28);
    }
  });

  it('uses only valid FOOD_POOL ids with matching roles, unique ids/names/food-sets, and 2–5 items', () => {
    const ids = new Set<string>();
    const names = new Set<string>();
    const foodSets = new Set<string>();

    for (const tpl of MEAL_TEMPLATES) {
      expect(ids.has(tpl.id)).toBe(false);
      ids.add(tpl.id);

      expect(names.has(tpl.name)).toBe(false);
      names.add(tpl.name);

      expect(tpl.items.length).toBeGreaterThanOrEqual(2);
      expect(tpl.items.length).toBeLessThanOrEqual(5);

      const itemIds = new Set<string>();
      for (const item of tpl.items) {
        expect(itemIds.has(item.foodId)).toBe(false);
        itemIds.add(item.foodId);

        const food = poolById.get(item.foodId);
        expect(food, `Missing foodId ${item.foodId} in template ${tpl.id}`).toBeDefined();
        expect(item.role, `Role mismatch for ${item.foodId} in template ${tpl.id}`).toBe(food!.role);
      }

      const key = [...itemIds].sort().join('|');
      expect(foodSets.has(key), `Duplicate food set in template ${tpl.id}`).toBe(false);
      foodSets.add(key);
    }
  });

  it('meets variety, snack macro, high-calorie carb+fat, and allergen-free quotas', () => {
    const mainTemplates = MEAL_TEMPLATES.filter((t) => t.slots.includes('main'));
    const mainProteins = new Set<string>();
    const mainCarbs = new Set<string>();
    for (const tpl of mainTemplates) {
      for (const item of tpl.items) {
        if (item.role === 'protein') mainProteins.add(item.foodId);
        if (item.role === 'carb') mainCarbs.add(item.foodId);
      }
    }
    expect(mainProteins.size).toBeGreaterThanOrEqual(15);
    expect(mainCarbs.size).toBeGreaterThanOrEqual(10);

    const snackTemplates = MEAL_TEMPLATES.filter((t) => t.slots.includes('snack'));
    for (const tpl of snackTemplates) {
      const hasCarbOrFat = tpl.items.some((i) => i.role === 'carb' || i.role === 'fat');
      expect(hasCarbOrFat, `Snack ${tpl.id} must include a carb or fat item`).toBe(true);
    }

    const restricted: Allergen[] = ['dairy', 'egg', 'gluten'];
    for (const slot of SLOTS) {
      const slotTemplates = MEAL_TEMPLATES.filter((t) => t.slots.includes(slot));

      const carbAndFatCount = slotTemplates.filter(
        (t) =>
          t.items.some((i) => i.role === 'carb') &&
          t.items.some((i) => i.role === 'fat'),
      ).length;
      expect(carbAndFatCount).toBeGreaterThanOrEqual(10);

      const allergenFreeCount = slotTemplates.filter((t) =>
        t.items.every((i) => {
          const food = poolById.get(i.foodId)!;
          return !food.allergens.some((a) => restricted.includes(a));
        }),
      ).length;
      expect(allergenFreeCount).toBeGreaterThanOrEqual(6);
    }
  });
});

describe('generateMeals', () => {
  it('returns empty array when target kcal <= 0', () => {
    const target: Target = { kcal: 0, protein_g: null, carbs_g: null, fat_g: null };
    expect(generateMeals(target, 'main', MEAL_TEMPLATES, FOOD_POOL, [], 1)).toEqual([]);
    expect(generateMeals({ ...target, kcal: -200 }, 'breakfast', MEAL_TEMPLATES, FOOD_POOL, [], 1)).toEqual([]);
  });

  it('produces at least 6 distinct in-tolerance options for 300, 500, 700, 900 kcal across every slot', () => {
    const kcals = [300, 500, 700, 900];
    for (const slot of SLOTS) {
      for (const kcal of kcals) {
        const target: Target = { kcal, protein_g: null, carbs_g: null, fat_g: null };
        const options = generateMeals(target, slot, MEAL_TEMPLATES, FOOD_POOL, [], 1);

        expect(options.length, `slot=${slot} kcal=${kcal}`).toBeGreaterThanOrEqual(6);

        const templateIds = new Set(options.map((o) => o.templateId));
        expect(templateIds.size).toBe(options.length);

        for (const opt of options) {
          expect(
            Math.abs(opt.kcal - kcal),
            `slot=${slot} kcal=${kcal} tpl=${opt.templateId} got=${opt.kcal}`,
          ).toBeLessThanOrEqual(0.05 * kcal);

          for (const p of opt.portions) {
            const b = bounds(p.food);
            expect(p.amount).toBeGreaterThanOrEqual(b.min);
            expect(p.amount).toBeLessThanOrEqual(b.max);
          }
        }
      }
    }
  });

  it('never includes excluded allergens (dairy, egg)', () => {
    const exclusions: Allergen[] = ['dairy', 'egg'];
    for (const slot of SLOTS) {
      const target: Target = { kcal: 500, protein_g: null, carbs_g: null, fat_g: null };
      const options = generateMeals(target, slot, MEAL_TEMPLATES, FOOD_POOL, exclusions, 1);
      expect(options.length).toBeGreaterThan(0);

      for (const opt of options) {
        for (const p of opt.portions) {
          expect(p.food.allergens).not.toContain('dairy');
          expect(p.food.allergens).not.toContain('egg');
        }
      }
    }
  });

  it('is deterministic for the same seed and avoids skipIds when alternatives exist', () => {
    const target: Target = { kcal: 600, protein_g: 40, carbs_g: 60, fat_g: 20 };
    const first = generateMeals(target, 'main', MEAL_TEMPLATES, FOOD_POOL, [], 42);
    const repeat = generateMeals(target, 'main', MEAL_TEMPLATES, FOOD_POOL, [], 42);
    expect(repeat).toEqual(first);

    const firstIds = first.map((o) => o.templateId).filter((id): id is string => id !== null);
    const second = generateMeals(target, 'main', MEAL_TEMPLATES, FOOD_POOL, [], 42, 6, firstIds);
    const secondIds = second.map((o) => o.templateId);

    expect(second.length).toBe(6);
    for (const id of secondIds) {
      expect(firstIds).not.toContain(id);
    }
  });
});

describe('swapOptions', () => {
  it('returns valid protein swaps within 15% kcal for 150 g grilled chicken breast', () => {
    const chicken = poolById.get('usda-chicken-breast-grilled')!;
    const origPortion = { food: chicken, amount: 150 };
    const origKcal = (chicken.kcal * origPortion.amount) / chicken.per_amount;

    const swaps = swapOptions(origPortion, FOOD_POOL, [], []);
    expect(swaps.length).toBeGreaterThan(0);

    for (const s of swaps) {
      expect(s.food.role).toBe('protein');
      expect(s.food.id).not.toBe(chicken.id);
      const b = bounds(s.food);
      expect(s.amount).toBeGreaterThanOrEqual(b.min);
      expect(s.amount).toBeLessThanOrEqual(b.max);

      const swapKcal = (s.food.kcal * s.amount) / s.food.per_amount;
      expect(Math.abs(swapKcal - origKcal)).toBeLessThanOrEqual(0.15 * origKcal);
    }
  });

  it('uses reference macros when provided and filters by slot with fallback', () => {
    const rice = poolById.get('usda-rice-white')!;
    const origPortion = { food: rice, amount: 250 };
    const reference = { kcal: 150, protein_g: 4, carbs_g: 30, fat_g: 1 };

    const swaps = swapOptions(origPortion, FOOD_POOL, [], [], 10, reference);
    expect(swaps.length).toBeGreaterThan(0);
    for (const s of swaps) {
      const swapKcal = (s.food.kcal * s.amount) / s.food.per_amount;
      expect(Math.abs(swapKcal - 150)).toBeLessThanOrEqual(0.15 * 150);
    }

    const mainSwaps = swapOptions(origPortion, FOOD_POOL, [], [], 10, reference, 'main');
    expect(mainSwaps.length).toBeGreaterThan(0);
    for (const s of mainSwaps) {
      expect(s.food.slots).toContain('main');
      const swapKcal = (s.food.kcal * s.amount) / s.food.per_amount;
      expect(Math.abs(swapKcal - 150)).toBeLessThanOrEqual(0.15 * 150);
    }

    const nonMainCarbs = FOOD_POOL.filter((f) => f.role === 'carb' && !f.slots.includes('main'));
    const fallback = swapOptions(origPortion, nonMainCarbs, [], [], 10, reference, 'main');
    expect(fallback.length).toBeGreaterThan(0);
  });
});

describe('slotOf', () => {
  it('classifies meal labels into breakfast, snack, or main', () => {
    expect(slotOf({ time_label: 'Suhoor' })).toBe('breakfast');
    expect(slotOf({ time_label: 'Snack' })).toBe('snack');
    expect(slotOf({ time_label: 'Iftar' })).toBe('main');
    expect(slotOf({ time_label: '' })).toBe('main');
  });
});

describe('toPoolPortion', () => {
  it('matches exact names, strips (USDA) suffixes, handles starter aliases, and rejects unknown names or unsupported units', () => {
    const exact = toPoolPortion(
      { amount: 150, food: { name: 'Chicken breast, grilled', unit: 'g' } },
      FOOD_POOL,
    );
    expect(exact).not.toBeNull();
    expect(exact!.food.id).toBe('usda-chicken-breast-grilled');
    expect(exact!.amount).toBe(150);

    const usdaSuffix = toPoolPortion(
      { amount: 100, food: { name: 'Chicken breast, grilled (USDA)', unit: 'g' } },
      FOOD_POOL,
    );
    expect(usdaSuffix).not.toBeNull();
    expect(usdaSuffix!.food.id).toBe('usda-chicken-breast-grilled');
    expect(usdaSuffix!.amount).toBe(100);

    const usdaNumbered = toPoolPortion(
      { amount: 100, food: { name: 'White rice, long-grain, cooked (USDA) 168878', unit: 'g' } },
      FOOD_POOL,
    );
    expect(usdaNumbered).not.toBeNull();
    expect(usdaNumbered!.food.id).toBe('usda-rice-white');

    const dairyMl = toPoolPortion(
      { amount: 200, food: { name: 'Milk, semi-skimmed (1.5%)', unit: 'ml' } },
      FOOD_POOL,
    );
    expect(dairyMl).not.toBeNull();
    expect(dairyMl!.food.id).toBe('usda-milk-low-fat');
    expect(dairyMl!.amount).toBe(200);

    const baladiGrams = toPoolPortion(
      { amount: 90, food: { name: 'Egyptian Baladi Bread (عيش بلدي)', unit: 'g' } },
      FOOD_POOL,
    );
    expect(baladiGrams).not.toBeNull();
    expect(baladiGrams!.food.id).toBe('starter-baladi-bread');
    expect(baladiGrams!.amount).toBe(1);

    expect(
      toPoolPortion({ amount: 100, food: { name: 'Completely Unknown Dish', unit: 'g' } }, FOOD_POOL),
    ).toBeNull();

    expect(
      toPoolPortion({ amount: 1, food: { name: 'Milk, whole', unit: 'cup' } }, FOOD_POOL),
    ).toBeNull();
  });

  it('strips (Starter) suffixes and converts starter piece units to pool units', () => {
    const starterSuffix = toPoolPortion(
      { amount: 1, food: { name: 'Egyptian Baladi Bread (عيش بلدي) (Starter)', unit: 'loaf' } },
      FOOD_POOL,
    );
    expect(starterSuffix).not.toBeNull();
    expect(starterSuffix!.food.id).toBe('starter-baladi-bread');
    expect(starterSuffix!.amount).toBe(1);

    const starterNumbered = toPoolPortion(
      { amount: 150, food: { name: 'White Rice, cooked (Starter) 2', unit: 'g' } },
      FOOD_POOL,
    );
    expect(starterNumbered).not.toBeNull();
    expect(starterNumbered!.food.id).toBe('usda-rice-white');
    expect(starterNumbered!.amount).toBe(150);

    const bananaPiece = toPoolPortion(
      { amount: 1, food: { name: 'Banana, medium (موز)', unit: 'piece' } },
      FOOD_POOL,
    );
    expect(bananaPiece).not.toBeNull();
    expect(bananaPiece!.food.id).toBe('usda-banana');
    expect(bananaPiece!.amount).toBe(118);

    const wholeEggPiece = toPoolPortion(
      { amount: 2, food: { name: 'Whole Egg (large)', unit: 'piece' } },
      FOOD_POOL,
    );
    expect(wholeEggPiece).not.toBeNull();
    expect(wholeEggPiece!.food.id).toBe('usda-egg-boiled');
    expect(wholeEggPiece!.amount).toBe(100);
  });
});

describe('meal quality', () => {
  it('keeps herbs to a garnish', () => {
    for (const seed of [1, 2, 3, 4]) {
      for (const meal of generateMeals({ kcal: 900, protein_g: 60, carbs_g: null, fat_g: null }, 'main', MEAL_TEMPLATES, FOOD_POOL, [], seed)) {
        for (const p of meal.portions) {
          if (/parsley|dill|coriander/.test(p.food.id)) expect(p.amount, meal.name).toBeLessThanOrEqual(30);
        }
      }
    }
  });

  it('prefers options close to the protein target', () => {
    const meals = generateMeals({ kcal: 700, protein_g: 55, carbs_g: null, fat_g: null }, 'main', MEAL_TEMPLATES, FOOD_POOL, [], 1);
    expect(meals).toHaveLength(6);
    for (const meal of meals) expect(meal.protein_g, meal.name).toBeGreaterThanOrEqual(40);
  });

  it('generateAllMeals provides >= 20 distinct alternatives across normal, high-kcal, low-kcal, and allergen-restricted meals', () => {
    const main600 = generateAllMeals({ kcal: 600, protein_g: 45, carbs_g: 60, fat_g: 15 }, 'main', MEAL_TEMPLATES, FOOD_POOL, [], 1);
    expect(main600.length).toBeGreaterThanOrEqual(40);

    const breakfast400 = generateAllMeals({ kcal: 400, protein_g: 25, carbs_g: 45, fat_g: 12 }, 'breakfast', MEAL_TEMPLATES, FOOD_POOL, [], 1);
    expect(breakfast400.length).toBeGreaterThanOrEqual(30);

    const snack200 = generateAllMeals({ kcal: 200, protein_g: null, carbs_g: null, fat_g: null }, 'snack', MEAL_TEMPLATES, FOOD_POOL, [], 1);
    expect(snack200.length).toBeGreaterThanOrEqual(25);

    const iftar1600 = generateAllMeals({ kcal: 1600, protein_g: 90, carbs_g: 160, fat_g: 50 }, 'main', MEAL_TEMPLATES, FOOD_POOL, [], 1);
    expect(iftar1600.length).toBeGreaterThanOrEqual(20);

    const restrictedBreakfast = generateAllMeals({ kcal: 500, protein_g: 30, carbs_g: null, fat_g: null }, 'breakfast', MEAL_TEMPLATES, FOOD_POOL, ['gluten', 'dairy'], 1);
    expect(restrictedBreakfast.length).toBeGreaterThanOrEqual(20);
  });

  it('infers macro role for custom/external foods via toSwapPortion and returns swaps', () => {
    const customProtein = toSwapPortion(
      {
        amount: 150,
        food: {
          id: 'custom-fish',
          name: 'Grilled Hammour Fillet',
          unit: 'g',
          per_amount: 100,
          kcal: 120,
          protein_g: 23,
          carbs_g: 0,
          fat_g: 2.5,
        },
      },
      FOOD_POOL,
    );
    expect(customProtein).not.toBeNull();
    expect(customProtein!.food.role).toBe('protein');

    const swaps = swapOptions(customProtein!, FOOD_POOL, [], [], 40, undefined, 'main', true);
    expect(swaps.length).toBeGreaterThanOrEqual(15);
  });
});
