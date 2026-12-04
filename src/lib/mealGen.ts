import { FOOD_STARTER_CATALOG } from '../data/foodCatalog';
import type { Allergen, PoolFood, Role, Slot } from '../data/foodDb';
import type { MealTemplate } from '../data/mealTemplates';
import type { Food } from '../types/bioPlan';
import { portionMacros } from './nutrition';

export interface Target {
  kcal: number;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
}

export interface Portion {
  food: PoolFood;
  amount: number;
  existing?: Food;
}

export interface MealOption {
  templateId: string | null;
  name: string;
  nameAr?: string;
  portions: Portion[];
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

export interface Bounds {
  min: number;
  max: number;
  step: number;
}

interface Macros {
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

const GRAM_BOUNDS: Record<Role, Bounds> = {
  protein: { min: 50, max: 300, step: 5 },
  carb: { min: 30, max: 350, step: 5 },
  fat: { min: 5, max: 40, step: 5 },
  vegetable: { min: 50, max: 300, step: 5 },
  fruit: { min: 50, max: 300, step: 5 },
  dairy: { min: 50, max: 350, step: 5 },
  drink: { min: 30, max: 500, step: 10 },
};

const HERB = { min: 5, max: 30, step: 5 };

/** Eaten as a garnish or condiment, not as a side dish; and powders measured by the scoop. */
const OWN_BOUNDS: Record<string, Bounds> = {
  'usda-parsley': HERB,
  'usda-dill': HERB,
  'usda-coriander': HERB,
  'starter-garlic': { min: 3, max: 20, step: 1 },
  'starter-tomato-paste': { min: 10, max: 60, step: 5 },
  'starter-whey': { min: 15, max: 60, step: 5 },
};

export function bounds(food: Pick<PoolFood, 'unit' | 'role'> & { id?: string }): Bounds {
  if (food.id && Object.hasOwn(OWN_BOUNDS, food.id)) return OWN_BOUNDS[food.id];
  if (food.unit === 'piece') return { min: 1, max: 4, step: 0.5 };
  if (food.unit === 'cup') return { min: 0.5, max: 3, step: 0.5 };
  if (food.unit === 'loaf') return { min: 0.5, max: 2, step: 0.5 };
  return GRAM_BOUNDS[food.role];
}

function rawMacros(portions: Portion[]): Macros {
  let kcal = 0;
  let protein_g = 0;
  let carbs_g = 0;
  let fat_g = 0;
  for (const p of portions) {
    const ratio = p.amount / p.food.per_amount;
    kcal += p.food.kcal * ratio;
    protein_g += p.food.protein_g * ratio;
    carbs_g += p.food.carbs_g * ratio;
    fat_g += p.food.fat_g * ratio;
  }
  return { kcal, protein_g, carbs_g, fat_g };
}

function macroError(macros: Macros, target: Target): number {
  let err = (4 * Math.abs(macros.kcal - target.kcal)) / target.kcal;
  if (target.protein_g !== null) {
    err += (2 * Math.abs(macros.protein_g - target.protein_g)) / Math.max(target.protein_g, 10);
  }
  if (target.carbs_g !== null) {
    err += (0.5 * Math.abs(macros.carbs_g - target.carbs_g)) / Math.max(target.carbs_g, 10);
  }
  if (target.fat_g !== null) {
    err += (0.5 * Math.abs(macros.fat_g - target.fat_g)) / Math.max(target.fat_g, 5);
  }
  return err;
}

function snapAndClamp(value: number, b: Bounds): number {
  const snapped = Math.round(value / b.step) * b.step;
  return Math.min(b.max, Math.max(b.min, snapped));
}

function fit(foods: PoolFood[], target: Target): Portion[] {
  const foodBounds = foods.map((f) => bounds(f));
  const initialAmounts = foodBounds.map((b) => (b.min + b.max) / 2);
  const initialPortions: Portion[] = foods.map((food, i) => ({
    food,
    amount: initialAmounts[i],
  }));

  const currentKcal = rawMacros(initialPortions).kcal;
  const factor = currentKcal > 0 ? target.kcal / currentKcal : 1;

  const portions: Portion[] = foods.map((food, i) => ({
    food,
    amount: snapAndClamp(initialAmounts[i] * factor, foodBounds[i]),
  }));

  let bestErr = macroError(rawMacros(portions), target);

  for (let iter = 0; iter < 200; iter++) {
    let bestIdx = -1;
    let bestAmount = 0;
    let iterBestErr = bestErr;

    for (let i = 0; i < portions.length; i++) {
      const b = foodBounds[i];
      const orig = portions[i].amount;

      for (const delta of [-b.step, b.step]) {
        const next = orig + delta;
        if (next < b.min || next > b.max) continue;
        portions[i].amount = next;
        const err = macroError(rawMacros(portions), target);
        if (err < iterBestErr - 1e-12) {
          iterBestErr = err;
          bestIdx = i;
          bestAmount = next;
        }
      }

      portions[i].amount = orig;
    }

    if (bestIdx === -1) break;
    portions[bestIdx].amount = bestAmount;
    bestErr = iterBestErr;
  }

  return portions;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  const rand = mulberry32(seed);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function generateMeals(
  target: Target,
  slot: Slot,
  templates: MealTemplate[],
  pool: PoolFood[],
  exclusions: Allergen[],
  seed: number,
  count = 6,
  skipIds: string[] = [],
): MealOption[] {
  if (target.kcal <= 0 || count <= 0) return [];

  const poolById = new Map<string, PoolFood>(pool.map((f) => [f.id, f]));
  const excludedSet = new Set<Allergen>(exclusions);

  const eligible: { template: MealTemplate; foods: PoolFood[] }[] = [];
  for (const template of templates) {
    if (!template.slots.includes(slot)) continue;
    const foods: PoolFood[] = [];
    let ok = true;
    for (const item of template.items) {
      const food = poolById.get(item.foodId);
      if (!food || food.allergens.some((a) => excludedSet.has(a))) {
        ok = false;
        break;
      }
      foods.push(food);
    }
    if (ok && foods.length > 0) {
      eligible.push({ template, foods });
    }
  }

  const shuffled = shuffle(eligible, seed);
  const skipSet = new Set<string>(skipIds);
  const tolerance = 0.05 * target.kcal;
  const fresh = shuffled.filter((e) => !skipSet.has(e.template.id));
  const shown = shuffled.filter((e) => skipSet.has(e.template.id));

  /** Fits in shuffled order until `wanted` templates land within the calorie tolerance. */
  const collect = (from: typeof eligible, wanted: number) => {
    const found: { option: MealOption; err: number }[] = [];
    for (const { template, foods } of from) {
      if (found.length >= wanted) break;
      const portions = fit(foods, target);
      const macros = portionMacros(portions);
      if (Math.abs(macros.kcal - target.kcal) > tolerance) continue;
      const option: MealOption = {
        templateId: template.id, name: template.name, nameAr: template.nameAr, portions, ...macros,
      };
      found.push({ option, err: macroError(option, target) });
    }
    return found.sort((a, b) => a.err - b.err);
  };

  // A wider sample than needed, so the closest macros win while the seed still varies the list.
  const kept = collect(fresh, count * 3).slice(0, count);
  if (kept.length < count) kept.push(...collect(shown, count).slice(0, count - kept.length));

  kept.sort((a, b) => a.err - b.err);
  return kept.map((k) => k.option);
}

export function swapOptions(
  portion: Portion,
  pool: PoolFood[],
  exclusions: Allergen[],
  excludeIds: string[],
  limit = 10,
  reference?: { kcal: number; protein_g: number; carbs_g: number; fat_g: number },
  slot?: Slot,
): Portion[] {
  if (limit <= 0) return [];

  const excludedAllergens = new Set<Allergen>(exclusions);
  const excludedIds = new Set<string>(excludeIds);

  const origRatio = portion.amount / portion.food.per_amount;
  const origGrams = (portion.amount * portion.food.grams_per_unit) / portion.food.per_amount;
  const origKcal = reference ? reference.kcal : portion.food.kcal * origRatio;
  const origP = reference ? reference.protein_g : portion.food.protein_g * origRatio;
  const origC = reference ? reference.carbs_g : portion.food.carbs_g * origRatio;
  const origF = reference ? reference.fat_g : portion.food.fat_g * origRatio;
  // Vegetables and drinks are swapped weight for weight; their calories hardly matter.
  const byWeight = portion.food.role === 'vegetable' || portion.food.role === 'drink';
  const isGarnish = Object.hasOwn(OWN_BOUNDS, portion.food.id) && portion.food.role === 'vegetable';

  const ranked: { portion: Portion; diff: number }[] = [];

  for (const cand of pool) {
    if (cand.role !== portion.food.role) continue;
    if (cand.id === portion.food.id) continue;
    if (excludedIds.has(cand.id)) continue;
    if (cand.allergens.some((a) => excludedAllergens.has(a))) continue;

    let rawAmount: number;
    if (byWeight) {
      if (cand.grams_per_unit <= 0) continue;
      rawAmount = (origGrams * cand.per_amount) / cand.grams_per_unit;
    } else {
      if (cand.kcal <= 0) continue;
      rawAmount = (origKcal * cand.per_amount) / cand.kcal;
    }

    const b = bounds(cand);
    // A spoon of paste or a clove of garlic can become the smallest normal serving of something else.
    const snapped = isGarnish
      ? snapAndClamp(rawAmount, b)
      : Math.round(rawAmount / b.step) * b.step;
    if (snapped < b.min || snapped > b.max) continue;

    const candRatio = snapped / cand.per_amount;
    const candKcal = cand.kcal * candRatio;
    if (!byWeight) {
      if (origKcal > 0) {
        if (Math.abs(candKcal - origKcal) > 0.15 * origKcal) continue;
      } else if (candKcal > 0) {
        continue;
      }
    }

    const diff =
      Math.abs(cand.protein_g * candRatio - origP) +
      Math.abs(cand.carbs_g * candRatio - origC) +
      Math.abs(cand.fat_g * candRatio - origF);

    ranked.push({ portion: { food: cand, amount: snapped }, diff });
  }

  ranked.sort((a, b) => a.diff - b.diff || a.portion.food.name.localeCompare(b.portion.food.name));
  const filtered = slot ? ranked.filter((r) => r.portion.food.slots.includes(slot)) : ranked;
  const finalRanked = slot && filtered.length > 0 ? filtered : ranked;
  return finalRanked.slice(0, limit).map((r) => r.portion);
}

export function slotOf(meal: { time_label: string }): Slot {
  const label = meal.time_label.toLowerCase();
  if (label.includes('breakfast') || label.includes('suhoor')) return 'breakfast';
  if (label.includes('snack')) return 'snack';
  return 'main';
}

/**
 * Lower-cased names from FOOD_STARTER_CATALOG mapped to the closest USDA pool id
 * of the same food and role. Raw/cooked differences are allowed except for vegetables.
 */
const NAME_ALIASES: Record<string, string> = {
  'whole egg (large)': 'usda-egg-boiled',
  'egg, whole, raw': 'usda-egg-boiled',
  'egg white, raw': 'usda-egg-white-raw',
  'chicken breast, raw': 'usda-chicken-breast-roasted',
  'chicken breast, grilled/cooked': 'usda-chicken-breast-grilled',
  'chicken thigh, skinless, cooked': 'usda-chicken-thigh-roasted',
  'beef, lean minced (90/10), raw': 'usda-beef-mince-90',
  'beef liver, raw': 'usda-beef-liver-fried',
  'tilapia fish, cooked': 'usda-tilapia',
  'tuna, canned in water (drained)': 'usda-tuna-water',
  'salmon, cooked': 'usda-salmon',
  'greek yogurt (plain, 2%)': 'usda-greek-yogurt-nonfat',
  'milk, semi-skimmed (1.5%)': 'usda-milk-low-fat',
  'lentils, cooked (عدس)': 'usda-lentils',
  'red/brown lentils, dry': 'usda-lentils',
  'chickpeas, cooked (حمص)': 'usda-chickpeas',
  'white rice, cooked': 'usda-rice-white',
  'white rice, dry/uncooked': 'usda-rice-white',
  'rolled oats, dry (شوفان)': 'usda-oats-dry',
  'potato, raw/boiled (بطاطس)': 'usda-potato-boiled',
  'sweet potato (بطاطا)': 'usda-sweet-potato',
  'pasta, dry/uncooked (مكرونة)': 'usda-pasta',
  'tomatoes, raw (طماطم)': 'usda-tomato',
  'onion, raw (بصل)': 'usda-onion',
  'bell pepper, raw (فلفل رومي)': 'usda-pepper-red',
  'broccoli, raw/steamed': 'usda-broccoli',
  'banana, medium (موز)': 'usda-banana',
  'dates, medjool/dry (تمر)': 'usda-dates-medjool',
  'apple, raw (تفاح)': 'usda-apple',
  'olive oil (زيت زيتون)': 'usda-olive-oil',
  'olive oil (1 tbsp / 14g)': 'usda-olive-oil',
  'ghee / clarified butter (سمنة بلدي)': 'usda-ghee',
  'tahini (طحينة)': 'usda-tahini',
  'peanuts, roasted (فول سوداني)': 'usda-peanuts',
  'peanut butter (زبدة فول سوداني)': 'usda-peanut-butter',
  'almonds, raw (لوز)': 'usda-almonds',
  'honey (عسل نحل)': 'usda-honey',
};

export function toPoolPortion(
  item: { amount: number; food: { name: string; unit: string } },
  pool: PoolFood[],
): Portion | null {
  const normalizedName = item.food.name
    .trim()
    .toLowerCase()
    .replace(/\s+\((?:usda|starter)\)(?:\s+\d+)?$/, '')
    .trim();

  let poolFood = pool.find((f) => f.name.toLowerCase() === normalizedName);
  if (!poolFood) {
    const aliasId = NAME_ALIASES[normalizedName];
    if (aliasId) {
      poolFood = pool.find((f) => f.id === aliasId);
    }
  }
  if (!poolFood) return null;

  const itemUnit = item.food.unit.trim().toLowerCase();
  if (itemUnit === poolFood.unit) {
    return { food: poolFood, amount: item.amount };
  }

  const liquid = poolFood.role === 'dairy' || poolFood.role === 'drink';
  const effectiveUnit = itemUnit === 'ml' && liquid ? 'g' : itemUnit;
  if (effectiveUnit === poolFood.unit) {
    return { food: poolFood, amount: item.amount };
  }

  if (effectiveUnit === 'g' && poolFood.unit !== 'g') {
    return {
      food: poolFood,
      amount: (item.amount * poolFood.per_amount) / poolFood.grams_per_unit,
    };
  }

  const starterEntry = FOOD_STARTER_CATALOG.find(
    (entry) =>
      entry.name.toLowerCase() === normalizedName &&
      entry.unit.trim().toLowerCase() === itemUnit &&
      entry.grams_per_unit != null &&
      entry.grams_per_unit > 0 &&
      entry.per_amount > 0,
  );
  if (starterEntry && poolFood.grams_per_unit > 0) {
    const grams = (item.amount * starterEntry.grams_per_unit!) / starterEntry.per_amount;
    return {
      food: poolFood,
      amount: (grams * poolFood.per_amount) / poolFood.grams_per_unit,
    };
  }

  return null;
}
