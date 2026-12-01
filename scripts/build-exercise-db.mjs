// Regenerates src/data/exerciseDb.json from free-exercise-db (The Unlicense, public domain).
// Usage: node scripts/build-exercise-db.mjs
import { writeFile } from 'node:fs/promises';

const SOURCE = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json';
const response = await fetch(SOURCE);
if (!response.ok) throw new Error(`Download failed: ${response.status}`);
const rows = (await response.json()).map((e) => ({
  id: e.id,
  name: e.name,
  equipment: e.equipment,
  category: e.category,
  level: e.level,
  force: e.force,
  mechanic: e.mechanic,
  primary: e.primaryMuscles,
  secondary: e.secondaryMuscles,
  steps: e.instructions,
  // Every demo is <id>/<n>.jpg, so only the number of frames is stored.
  images: e.images.length,
}));
await writeFile(new URL('../src/data/exerciseDb.json', import.meta.url), `${JSON.stringify(rows)}\n`);
console.log(`Wrote ${rows.length} exercises`);
