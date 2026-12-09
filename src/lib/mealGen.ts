import { FOOD_STARTER_CATALOG } from '../data/foodCatalog';
import type { Allergen, PoolFood, Role, Slot } from '../data/foodDb';
import type { MealTemplate } from '../data/mealTemplates';
import type { Food } from '../types/bioPlan';
import { portionMacros } from './nutrition';

export type MealCategory = 'poultry' | 'beef_lamb' | 'seafood' | 'eggs_dairy' | 'plant' | 'other';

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

export function bounds(food: Pick<PoolFood, 'unit' | 'role'> & { id?: string }, highKcalScale = 1): Bounds {
  if (food.id && Object.hasOwn(OWN_BOUNDS, food.id)) return OWN_BOUNDS[food.id];
  if (food.unit === 'piece') return { min: 1, max: highKcalScale > 1 ? 6 : 4, step: 0.5 };
  if (food.unit === 'cup') return { min: 0.5, max: highKcalScale > 1 ? 4 : 3, step: 0.5 };
  if (food.unit === 'loaf') return { min: 0.5, max: highKcalScale > 1 ? 3 : 2, step: 0.5 };
  const base = GRAM_BOUNDS[food.role];
  if (highKcalScale <= 1) return base;
  return {
    min: base.min,
    max: Math.round((base.max * highKcalScale) / base.step) * base.step,
    step: base.step,
  };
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

function fit(foods: PoolFood[], target: Target, highKcalScale = 1): Portion[] {
  const foodBounds = foods.map((f) => bounds(f, highKcalScale));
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

export function categorizeMeal(option: Pick<MealOption, 'portions'>): MealCategory {
  const ids = option.portions.map((p) => p.food.id);
  const names = option.portions.map((p) => p.food.name.toLowerCase()).join(' ');
  const hasAllergen = (a: Allergen) => option.portions.some((p) => p.food.allergens.includes(a));

  if (/(chicken|turkey|duck|pigeon|quail)/.test(names) || ids.some((id) => /chicken|turkey|duck|pigeon|quail/.test(id))) {
    return 'poultry';
  }
  if (hasAllergen('redmeat') || /(beef|lamb|veal|goat)/.test(names)) {
    return 'beef_lamb';
  }
  if (
    hasAllergen('fish') ||
    hasAllergen('shellfish') ||
    /(tilapia|salmon|tuna|sardine|mackerel|mullet|sea bass|grouper|sole|cod|herring|shrimp|crab|cuttlefish)/.test(names)
  ) {
    return 'seafood';
  }
  if (hasAllergen('egg') || hasAllergen('dairy')) {
    return 'eggs_dairy';
  }
  if (option.portions.some((p) => p.food.role === 'protein' || p.food.role === 'carb' || p.food.role === 'fruit')) {
    return 'plant';
  }
  return 'other';
}

function composeDynamicMeals(
  target: Target,
  slot: Slot,
  pool: PoolFood[],
  excludedSet: Set<Allergen>,
  existingFoodKeys: Set<string>,
  seed: number,
  highKcalScale: number,
  needed: number,
): MealOption[] {
  if (needed <= 0) return [];
  const safe = pool.filter(
    (f) => f.slots.includes(slot) && !f.allergens.some((a) => excludedSet.has(a)),
  );
  const proteins = shuffle(safe.filter((f) => f.role === 'protein' || f.role === 'dairy'), seed);
  const carbs = shuffle(safe.filter((f) => f.role === 'carb'), seed + 7);
  const fruits = shuffle(safe.filter((f) => f.role === 'fruit'), seed + 13);
  const fats = shuffle(safe.filter((f) => f.role === 'fat'), seed + 19);
  const vegs = shuffle(safe.filter((f) => f.role === 'vegetable'), seed + 23);

  const combos: PoolFood[][] = [];
  const carbOrFruit = slot === 'snack' ? [...fruits, ...carbs] : carbs;
  const maxP = Math.min(proteins.length, 8);
  const maxC = Math.min(carbOrFruit.length, 6);
  const maxF = Math.min(fats.length, 4);

  for (let pi = 0; pi < maxP; pi++) {
    for (let ci = 0; ci < maxC; ci++) {
      const p = proteins[pi];
      const c = carbOrFruit[ci];
      if (p.id === c.id) continue;
      if (fats.length > 0) {
        const f = fats[(pi + ci) % maxF];
        const v = vegs.length > 0 && slot !== 'snack' ? vegs[(pi + ci) % vegs.length] : null;
        combos.push(v ? [p, c, f, v] : [p, c, f]);
      } else {
        combos.push([p, c]);
      }
    }
  }
  if (slot === 'snack' && fruits.length > 0 && fats.length > 0) {
    for (let fi = 0; fi < Math.min(fruits.length, 6); fi++) {
      for (let fai = 0; fai < Math.min(fats.length, 4); fai++) {
        combos.push([fruits[fi], fats[fai]]);
      }
    }
  }

  const tolerance = 0.1 * target.kcal;
  const results: { option: MealOption; err: number }[] = [];
  for (let i = 0; i < combos.length && results.length < needed * 2; i++) {
    const foods = combos[i];
    const key = foods.map((f) => f.id).sort().join('|');
    if (existingFoodKeys.has(key)) continue;
    existingFoodKeys.add(key);

    const portions = fit(foods, target, highKcalScale);
    const macros = portionMacros(portions);
    if (Math.abs(macros.kcal - target.kcal) > tolerance) continue;

    const name = foods.map((f) => f.name.split(',')[0].trim()).join(' + ');
    const nameAr = foods.map((f) => (f.nameAr ?? f.name.split(',')[0]).trim()).join(' + ');
    const option: MealOption = {
      templateId: `dyn-${slot}-${i + 1}`,
      name,
      nameAr,
      portions,
      ...macros,
    };
    results.push({ option, err: macroError(option, target) });
  }
  return results
    .sort((a, b) => a.err - b.err)
    .slice(0, needed)
    .map((r) => r.option);
}

/**
 * Generates all matching meal options for a slot & macro target across the full template catalog,
 * using wider bounds / 10% tolerance / dynamic combinations only as fallback when strict matches are scarce.
 */
export function generateAllMeals(
  target: Target,
  slot: Slot,
  templates: MealTemplate[],
  pool: PoolFood[],
  exclusions: Allergen[],
  seed = 1,
): MealOption[] {
  if (target.kcal <= 0) return [];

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

  const ordered = seed > 1 ? shuffle(eligible, seed) : eligible;
  const highKcalScale = target.kcal > 950 ? Math.min(1.6, target.kcal / 850) : 1;
  const strictTol = 0.05 * target.kcal;
  const relaxedTol = 0.1 * target.kcal;

  const strict: { option: MealOption; err: number }[] = [];
  const relaxedCandidates: { template: MealTemplate; foods: PoolFood[] }[] = [];
  const usedFoodKeys = new Set<string>();

  for (const entry of ordered) {
    const portions = fit(entry.foods, target, highKcalScale);
    const macros = portionMacros(portions);
    if (Math.abs(macros.kcal - target.kcal) <= strictTol) {
      const option: MealOption = {
        templateId: entry.template.id,
        name: entry.template.name,
        nameAr: entry.template.nameAr,
        portions,
        ...macros,
      };
      strict.push({ option, err: macroError(option, target) });
      usedFoodKeys.add(entry.foods.map((f) => f.id).sort().join('|'));
    } else {
      relaxedCandidates.push(entry);
    }
  }

  // Deterministic macro ranking when seed === 1; when shuffled (seed > 1), vary order among close macro matches.
  if (seed > 1) {
    const rand = mulberry32(seed);
    strict.sort((a, b) => a.err + rand() * 0.25 - (b.err + rand() * 0.25));
  } else {
    strict.sort((a, b) => a.err - b.err);
  }
  const allOptions = strict.map((s) => s.option);

  if (allOptions.length < 25) {
    const relaxed: { option: MealOption; err: number }[] = [];
    for (const entry of relaxedCandidates) {
      const portions = fit(entry.foods, target, Math.max(highKcalScale, 1.35));
      const macros = portionMacros(portions);
      if (Math.abs(macros.kcal - target.kcal) <= relaxedTol) {
        const option: MealOption = {
          templateId: entry.template.id,
          name: entry.template.name,
          nameAr: entry.template.nameAr,
          portions,
          ...macros,
        };
        relaxed.push({ option, err: macroError(option, target) });
        usedFoodKeys.add(entry.foods.map((f) => f.id).sort().join('|'));
      }
    }
    relaxed.sort((a, b) => a.err - b.err);
    allOptions.push(...relaxed.map((r) => r.option));
  }

  if (allOptions.length < 25) {
    const composed = composeDynamicMeals(
      target,
      slot,
      pool,
      excludedSet,
      usedFoodKeys,
      seed,
      Math.max(highKcalScale, 1.35),
      25 - allOptions.length,
    );
    allOptions.push(...composed);
  }

  return allOptions;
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
  limit = 40,
  reference?: { kcal: number; protein_g: number; carbs_g: number; fat_g: number },
  slot?: Slot,
  allowRelaxed = false,
  extraFoods: Food[] = [],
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

  const poolNames = new Set(pool.map((p) => p.name.toLowerCase()));
  const extraPool: PoolFood[] = [];
  for (const uf of extraFoods) {
    if (poolNames.has(uf.name.toLowerCase())) continue;
    const role = inferRoleFromFood(uf);
    if (role !== portion.food.role) continue;
    const unit = (['g', 'piece', 'loaf', 'cup'].includes(uf.unit) ? uf.unit : 'g') as PoolFood['unit'];
    extraPool.push({
      id: uf.id,
      name: uf.name,
      per_amount: uf.per_amount > 0 ? uf.per_amount : 100,
      unit,
      grams_per_unit: uf.per_amount > 0 ? uf.per_amount : 100,
      kcal: uf.kcal,
      protein_g: uf.protein_g,
      carbs_g: uf.carbs_g,
      fat_g: uf.fat_g,
      role,
      slots: ['breakfast', 'main', 'snack'],
      allergens: [],
      source: 'Starter',
      image_url: uf.image_url ?? undefined,
    });
  }

  const runPass = (tolerancePct: number): { portion: Portion; diff: number }[] => {
    const ranked: { portion: Portion; diff: number }[] = [];
    for (const cand of [...pool, ...extraPool]) {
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
          if (Math.abs(candKcal - origKcal) > tolerancePct * origKcal) continue;
        } else if (candKcal > 0) {
          continue;
        }
      }

      const diff =
        Math.abs(cand.protein_g * candRatio - origP) +
        Math.abs(cand.carbs_g * candRatio - origC) +
        Math.abs(cand.fat_g * candRatio - origF);

      const existing = extraPool.some((u) => u.id === cand.id)
        ? extraFoods.find((u) => u.id === cand.id)
        : undefined;
      ranked.push({ portion: { food: cand, amount: snapped, ...(existing ? { existing } : {}) }, diff });
    }
    ranked.sort((a, b) => a.diff - b.diff || a.portion.food.name.localeCompare(b.portion.food.name));
    return ranked;
  };

  const strict = runPass(0.15);
  const slotMatched = slot ? strict.filter((r) => r.portion.food.slots.includes(slot)) : strict;

  if (!allowRelaxed) {
    const finalRanked = slot && slotMatched.length > 0 ? slotMatched : strict;
    return finalRanked.slice(0, limit).map((r) => r.portion);
  }

  // Expanded mode: slot matches first, then same-role from other slots, then wider ±30% kcal matches.
  const seenIds = new Set<string>();
  const combined: Portion[] = [];
  const pushUnique = (entries: { portion: Portion; diff: number }[]) => {
    for (const e of entries) {
      if (combined.length >= limit) break;
      if (seenIds.has(e.portion.food.id)) continue;
      seenIds.add(e.portion.food.id);
      combined.push(e.portion);
    }
  };

  pushUnique(slotMatched);
  if (combined.length < limit) pushUnique(strict);
  if (combined.length < Math.min(limit, 15)) {
    pushUnique(runPass(0.3));
  }
  return combined;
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

export function inferRoleFromFood(food: {
  name: string;
  unit: string;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}): Role {
  const unit = food.unit.trim().toLowerCase();
  const name = food.name.toLowerCase();
  if (unit === 'ml' || unit === 'l' || /(tea|coffee|espresso|latte|juice|drink|water)/.test(name)) {
    return /(milk|yogurt|kefir)/.test(name) ? 'dairy' : 'drink';
  }
  const kcal = Math.max(food.kcal, 1);
  if ((food.protein_g * 4) / kcal >= 0.35) return 'protein';
  if ((food.fat_g * 9) / kcal >= 0.55) return 'fat';
  if (/(milk|yogurt|cheese|labneh|feta|ricotta)/.test(name)) return 'dairy';
  if (/(apple|banana|berry|berries|mango|orange|grape|date|fig|melon|kiwi|peach|pear)/.test(name)) {
    return 'fruit';
  }
  if (food.kcal <= 55 && food.carbs_g <= 12 && food.protein_g <= 4) return 'vegetable';
  return 'carb';
}

export function toSwapPortion(
  item: {
    amount: number;
    food: {
      id?: string;
      name: string;
      unit: string;
      per_amount?: number;
      kcal?: number;
      protein_g?: number;
      carbs_g?: number;
      fat_g?: number;
      image_url?: string | null;
    };
  },
  pool: PoolFood[],
): Portion | null {
  const matched = toPoolPortion(item, pool);
  if (matched) return matched;

  const { food } = item;
  if (food.kcal == null || food.protein_g == null || food.carbs_g == null || food.fat_g == null) {
    return null;
  }

  const per = food.per_amount && food.per_amount > 0 ? food.per_amount : 100;
  const role = inferRoleFromFood({
    name: food.name,
    unit: food.unit,
    kcal: food.kcal,
    protein_g: food.protein_g,
    carbs_g: food.carbs_g,
    fat_g: food.fat_g,
  });
  const unit = (['g', 'piece', 'loaf', 'cup'].includes(food.unit.toLowerCase())
    ? food.unit.toLowerCase()
    : 'g') as PoolFood['unit'];

  return {
    amount: item.amount,
    food: {
      id: food.id ?? `custom-${food.name.toLowerCase().replace(/\s+/g, '-')}`,
      name: food.name,
      per_amount: per,
      unit,
      grams_per_unit: per,
      kcal: food.kcal,
      protein_g: food.protein_g,
      carbs_g: food.carbs_g,
      fat_g: food.fat_g,
      role,
      slots: ['breakfast', 'main', 'snack'],
      allergens: [],
      source: 'Starter',
      image_url: food.image_url ?? undefined,
    },
  };
}
