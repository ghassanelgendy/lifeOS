/** Pure food-matching rules for reusing or creating user foods from pool portions. */
import type { Food } from '../types/bioPlan';
import type { Portion } from './mealGen';

export type NewFood = Omit<Food, 'id'>;

const round2 = (n: number) => Math.round(n * 100) / 100;
const norm = (s: string) => s.trim().toLowerCase();

function isSameFood(
  existing: Pick<Food, 'per_amount' | 'unit' | 'kcal' | 'protein_g' | 'carbs_g' | 'fat_g'>,
  wanted: NewFood,
): boolean {
  if (norm(existing.unit) !== norm(wanted.unit)) return false;
  if (existing.per_amount <= 0 || wanted.per_amount <= 0) return false;
  const scale = wanted.per_amount / existing.per_amount;
  const keys = ['kcal', 'protein_g', 'carbs_g', 'fat_g'] as const;
  for (const key of keys) {
    const target = wanted[key];
    const actual = existing[key] * scale;
    const tol = Math.max(0.05 * Math.abs(target), 0.5);
    if (Math.abs(actual - target) > tol + 1e-9) return false;
  }
  return true;
}

function candidateName(base: string, suffix: string, index: number): string {
  if (index === 0) return base;
  if (index === 1) return `${base} (${suffix})`;
  return `${base} (${suffix}) ${index}`;
}

export function planFoods(
  portions: Portion[],
  existing: Food[],
): {
  reuse: { food: Food; amount: number }[];
  create: { food: NewFood; amount: number }[];
} {
  const reuse: { food: Food; amount: number }[] = [];
  const create: { food: NewFood; amount: number }[] = [];

  for (const portion of portions) {
    const { food } = portion;
    const amount = round2(portion.amount);
    const baseName = food.name.trim();
    const suffix = food.source === 'Starter' ? 'Starter' : 'USDA';
    const wantedBase: NewFood = {
      name: baseName,
      per_amount: food.per_amount,
      unit: food.unit,
      kcal: food.kcal,
      protein_g: food.protein_g,
      carbs_g: food.carbs_g,
      fat_g: food.fat_g,
      image_url: food.image_url ?? null,
    };

    let matched = false;
    for (let i = 0; i <= 50; i++) {
      const name = candidateName(baseName, suffix, i);
      const key = norm(name);

      const foundExisting = existing.find((f) => norm(f.name) === key);
      if (foundExisting) {
        if (isSameFood(foundExisting, wantedBase)) {
          reuse.push({ food: foundExisting, amount });
          matched = true;
          break;
        }
        continue;
      }

      const foundCreate = create.find((c) => norm(c.food.name) === key);
      if (foundCreate) {
        if (isSameFood(foundCreate.food, wantedBase)) {
          foundCreate.amount = round2(foundCreate.amount + amount);
          matched = true;
          break;
        }
        continue;
      }

      create.push({ food: { ...wantedBase, name }, amount });
      matched = true;
      break;
    }

    if (!matched) {
      create.push({ food: { ...wantedBase, name: candidateName(baseName, suffix, 51) }, amount });
    }
  }

  return { reuse, create };
}
