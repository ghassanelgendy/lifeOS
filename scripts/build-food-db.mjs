// Regenerates src/data/foodDb.json from USDA FoodData Central SR Legacy (CC0).
// Usage: node scripts/build-food-db.mjs <path to FoodData_Central_sr_legacy_food_json_*.json>
// Foods are chosen in scripts/food-list.json. Macros are per 100 g and come only from USDA.
import { readFile, writeFile } from 'node:fs/promises';

const NUTRIENTS = { kcal: '208', protein_g: '203', carbs_g: '205', fat_g: '204' };

const source = process.argv[2];
if (!source) {
  console.error('Usage: node scripts/build-food-db.mjs <SR Legacy json>');
  process.exit(1);
}

const list = JSON.parse(await readFile(new URL('./food-list.json', import.meta.url), 'utf8'));
const usda = new Map(JSON.parse(await readFile(source, 'utf8')).SRLegacyFoods.map((f) => [f.fdcId, f]));

const errors = [];
const ids = new Set();
const fdcIds = new Set();
const rows = [];

for (const entry of list) {
  const { id, fdcId, expect, name, nameAr, role, slots, allergens } = entry;
  if (ids.has(id)) errors.push(`${id}: duplicate id`);
  if (fdcIds.has(fdcId)) errors.push(`${id}: duplicate fdcId ${fdcId}`);
  ids.add(id);
  fdcIds.add(fdcId);

  const food = usda.get(fdcId);
  if (!food) {
    errors.push(`${id}: fdcId ${fdcId} not found`);
    continue;
  }
  if (!expect || !food.description.toLowerCase().includes(expect.toLowerCase())) {
    errors.push(`${id}: expected "${expect}" in "${food.description}"`);
  }

  const macros = {};
  for (const [key, number] of Object.entries(NUTRIENTS)) {
    const amount = food.foodNutrients.find((n) => n.nutrient.number === number)?.amount;
    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0) {
      errors.push(`${id}: missing or invalid nutrient ${number} (${key})`);
    }
    macros[key] = amount;
  }
  rows.push({ id, name, nameAr, role, slots, allergens, ...macros });
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}

// One food per line, in list order, so output is deterministic and diffs stay readable.
await writeFile(
  new URL('../src/data/foodDb.json', import.meta.url),
  `[\n${rows.map((row) => JSON.stringify(row)).join(',\n')}\n]\n`,
);
console.log(`Wrote ${rows.length} foods`);
