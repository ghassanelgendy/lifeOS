import { describe, expect, it } from 'vitest';
import foodList from '../../scripts/food-list.json';
import { FOOD_STARTER_CATALOG } from './foodCatalog';
import { FOOD_POOL, type Allergen, type Role, type Slot } from './foodDb';

const SLOTS: Slot[] = ['breakfast', 'main', 'snack'];
const ALLERGENS: Allergen[] = [
  'dairy', 'egg', 'fish', 'shellfish', 'nuts', 'peanut', 'gluten', 'redmeat', 'soy', 'sesame',
];
const MINIMUM: Record<Role, number> = { protein: 20, carb: 20, vegetable: 20, fat: 10, fruit: 10, dairy: 10, drink: 5 };
const FORBIDDEN = /\b(pork|bacon|ham|lard|salami|pepperoni|gelatin|gelatine|alcohol|alcoholic|wine|beer|rum|liqueur|vodka|whiskey)\b/i;

describe('food pool', () => {
  it('has at least 140 USDA foods and matches the food list', () => {
    const usda = FOOD_POOL.filter((f) => f.source === 'USDA');
    expect(usda.length).toBeGreaterThanOrEqual(140);
    // Fails when food-list.json was edited without rebuilding foodDb.json.
    const listed = foodList.map(({ id, name, nameAr, role, slots, allergens }) => ({
      id, name, nameAr, role, slots, allergens,
    }));
    expect(
      usda.map(({ id, name, nameAr, role, slots, allergens }) => ({ id, name, nameAr, role, slots, allergens })),
    ).toEqual(listed);
  });

  it('has unique ids and names', () => {
    expect(new Set(FOOD_POOL.map((f) => f.id)).size).toBe(FOOD_POOL.length);
    expect(new Set(FOOD_POOL.map((f) => f.name.toLowerCase())).size).toBe(FOOD_POOL.length);
  });

  it('has finite, non-negative macros and positive units', () => {
    for (const f of FOOD_POOL) {
      for (const value of [f.kcal, f.protein_g, f.carbs_g, f.fat_g]) {
        expect(Number.isFinite(value) && value >= 0, f.id).toBe(true);
      }
      expect(f.per_amount, f.id).toBeGreaterThan(0);
      expect(f.grams_per_unit, f.id).toBeGreaterThan(0);
      expect(['g', 'piece', 'loaf', 'cup'], f.id).toContain(f.unit);
    }
  });

  it('gives every food an allergens array and at least one slot', () => {
    for (const f of FOOD_POOL) {
      expect(Array.isArray(f.allergens), f.id).toBe(true);
      expect(f.allergens.every((a) => ALLERGENS.includes(a)), f.id).toBe(true);
      expect(f.slots.length, f.id).toBeGreaterThan(0);
      expect(f.slots.every((s) => SLOTS.includes(s)), f.id).toBe(true);
    }
  });

  it('covers every role', () => {
    for (const [role, minimum] of Object.entries(MINIMUM)) {
      expect(FOOD_POOL.filter((f) => f.role === role).length, role).toBeGreaterThanOrEqual(minimum);
    }
    expect(FOOD_POOL.every((f) => f.role in MINIMUM)).toBe(true);
  });

  it('includes the three Egyptian starter staples unchanged', () => {
    for (const id of ['starter-ful', 'starter-baladi-bread', 'starter-quraish']) {
      const starter = FOOD_STARTER_CATALOG.find((f) => f.id === id)!;
      const pooled = FOOD_POOL.find((f) => f.id === id)!;
      expect(pooled).toMatchObject({
        name: starter.name,
        per_amount: starter.per_amount,
        unit: starter.unit,
        grams_per_unit: starter.grams_per_unit,
        kcal: starter.kcal,
      });
    }
  });

  it('contains no forbidden foods', () => {
    for (const f of FOOD_POOL) expect(f.name).not.toMatch(FORBIDDEN);
    for (const f of foodList) expect(f.expect).not.toMatch(FORBIDDEN);
  });

  it('marks the obvious allergens', () => {
    const rules: [RegExp, Allergen][] = [
      [/\b(milk|cheese|yogurt|butter(?!milk)|buttermilk|ghee|kefir|ricotta|mozzarella)\b/i, 'dairy'],
      [/\begg\b/i, 'egg'],
      [/\b(beef|veal|lamb|goat meat|rabbit)\b/i, 'redmeat'],
      [/\b(fish|tilapia|mullet|salmon|tuna|sardines|mackerel|herring|cod)\b/i, 'fish'],
      [/\b(shrimp|crab|cuttlefish)\b/i, 'shellfish'],
      [/\b(bread|pasta|bulgur|couscous|oats|wheat|barley)\b/i, 'gluten'],
      [/\b(tahini|sesame|hummus)\b/i, 'sesame'],
      [/\b(almonds|walnuts|cashews|pistachios|hazelnuts)\b/i, 'nuts'],
      [/\bpeanuts?\b/i, 'peanut'],
      [/\b(tofu|edamame)\b/i, 'soy'],
    ];
    // "Peanut butter" is not dairy.
    for (const f of FOOD_POOL) {
      const name = f.name.replace(/peanut butter/i, 'peanut spread');
      for (const [pattern, allergen] of rules) {
        if (pattern.test(name)) expect(f.allergens, f.name).toContain(allergen);
      }
    }
  });

  it('has kcal roughly consistent with its macros', () => {
    // 4/4/9 overstates high-fibre foods (USDA uses food-specific factors), hence the wide margin.
    for (const f of FOOD_POOL) {
      const estimate = 4 * f.protein_g + 4 * f.carbs_g + 9 * f.fat_g;
      expect(Math.abs(estimate - f.kcal), `${f.id}: ${f.kcal} vs ${estimate}`).toBeLessThanOrEqual(
        Math.max(25, 0.2 * f.kcal),
      );
      expect(f.protein_g + f.carbs_g + f.fat_g, f.id).toBeLessThanOrEqual(f.grams_per_unit * 1.01);
    }
  });
});
