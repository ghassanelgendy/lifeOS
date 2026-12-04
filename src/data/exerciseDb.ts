/**
 * The full exercise database: the curated starter list, then every other movement from
 * free-exercise-db (The Unlicense). It ships inside the app as a lazy chunk, so it is the
 * same for every user and searchable offline.
 */
import { EXERCISE_CATALOG, IMG_BASE, type CatalogExercise } from './exerciseCatalog';
import { canonicalMuscle, musclesForGroup, regionOf } from './muscles';
import type { Exercise } from '../types/workout';

interface Row {
  id: string;
  name: string;
  equipment: string | null;
  category: string;
  level?: string;
  force: string | null;
  mechanic: string | null;
  primary: string[];
  secondary: string[];
  steps: string[];
  images: number;
}

const MUSCLE_GROUP: Record<string, string> = {
  abdominals: 'Abs', abductors: 'Glutes', adductors: 'Inner thighs', biceps: 'Biceps', calves: 'Calves',
  chest: 'Chest', forearms: 'Forearms', glutes: 'Glutes', hamstrings: 'Hamstrings', lats: 'Back',
  'lower back': 'Lower back', 'middle back': 'Back', neck: 'Neck', quadriceps: 'Quadriceps',
  shoulders: 'Shoulders', traps: 'Traps', triceps: 'Triceps',
};

const EQUIPMENT: Record<string, [label: string, incrementKg: number]> = {
  'body only': ['Bodyweight', 2.5], barbell: ['Barbell', 2.5], 'e-z curl bar': ['EZ bar', 2.5],
  dumbbell: ['Dumbbell', 2], cable: ['Cable', 2.5], machine: ['Machine', 5], kettlebells: ['Kettlebell', 4],
  bands: ['Bands', 2.5], 'medicine ball': ['Medicine ball', 1], 'exercise ball': ['Exercise ball', 2.5],
  'foam roll': ['Foam roller', 2.5], other: ['Other', 2.5],
};

/** Warm-ups the source database does not have. They have no demo photos. */
const EXTRA: CatalogExercise[] = [
  {
    slug: 'Scapular_Push-Up', name: 'Scapular Push-Up', muscle_group: 'Chest', equipment: 'Bodyweight',
    increment_kg: 2.5, primary_muscles: ['serratus'], secondary_muscles: ['chest', 'shoulders'], image_urls: [],
    category: 'strength',
    instructions: [
      'Hold the top of a push-up with arms straight and body in one line.',
      'Without bending the elbows, let your chest sink as the shoulder blades come together.',
      'Push the floor away to spread the shoulder blades apart.',
    ],
  },
  {
    slug: 'Wall_Push-Up', name: 'Wall Push-Up', muscle_group: 'Chest', equipment: 'Bodyweight',
    increment_kg: 2.5, primary_muscles: ['chest'], secondary_muscles: ['triceps', 'shoulders'], image_urls: [],
    category: 'strength',
    instructions: [
      'Stand an arm length from a wall with hands on it at shoulder height.',
      'Bend your elbows to bring your chest toward the wall, keeping your body straight.',
      'Press back to the start.',
    ],
  },
];

const fromRow = (row: Row): CatalogExercise => {
  const [equipment, increment_kg] = EQUIPMENT[row.equipment ?? 'other'] ?? EQUIPMENT.other;
  return {
    slug: row.id,
    name: row.name,
    muscle_group: MUSCLE_GROUP[row.primary[0]] ?? 'Other',
    equipment,
    increment_kg,
    primary_muscles: row.primary,
    secondary_muscles: row.secondary,
    instructions: row.steps,
    image_urls: Array.from({ length: row.images }, (_, i) => `${IMG_BASE}/${row.id}/${i}.jpg`),
    category: row.category,
    force: row.force,
    mechanic: row.mechanic,
    level: row.level,
  };
};

/** The database id of an exercise: its demo folder, or its slug when it has no demo. */
export const exerciseKey = (item: Pick<CatalogExercise, 'slug' | 'image_urls'>) =>
  item.image_urls[0]?.startsWith(`${IMG_BASE}/`) ? item.image_urls[0].split('/').at(-2)! : item.slug;

let loading: Promise<CatalogExercise[]> | null = null;

export function loadExerciseDb(): Promise<CatalogExercise[]> {
  loading ??= import('./exerciseDb.json').then(({ default: rows }) => {
    const rowList = rows as Row[];
    const rowById = new Map(rowList.map((row) => [row.id, row]));
    const curated = new Set(EXERCISE_CATALOG.map(exerciseKey));
    const names = new Set(EXERCISE_CATALOG.map((e) => e.name.toLowerCase()));
    return [
      ...EXERCISE_CATALOG.map((e) => {
        const row = rowById.get(exerciseKey(e));
        return row
          ? { ...e, category: row.category, force: row.force, mechanic: row.mechanic, level: row.level }
          : e;
      }),
      ...EXTRA,
      ...rowList
        .filter((row) => !curated.has(row.id) && !names.has(row.name.toLowerCase()))
        .map(fromRow),
    ];
  });
  loading.catch(() => (loading = null));
  return loading;
}

const nameWords = (name: string) => new Set(name.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2));

export function alternativesFor(target: CatalogExercise, all: CatalogExercise[]): CatalogExercise[] {
  const targetPrimary = target.primary_muscles[0];
  if (!targetPrimary) return [];
  const main = canonicalMuscle(targetPrimary).muscle;
  if (!main) return [];

  const targetName = target.name.toLowerCase();
  const targetRegion = regionOf(target.name, targetPrimary);
  const targetIsStretchOrCardio = target.category === 'stretching' || target.category === 'cardio';
  const targetSecondary = new Set(target.secondary_muscles.map((m) => canonicalMuscle(m).muscle));
  const ownWords = nameWords(target.name);

  const ranked: Array<{ tier: number; score: number; other: CatalogExercise }> = [];

  for (const other of all) {
    if (other.slug === target.slug || other.name.toLowerCase() === targetName) continue;

    const cat = other.category ?? 'strength';
    if ((cat === 'stretching' || cat === 'cardio') && target.category !== cat) continue;

    const otherPrimary = other.primary_muscles[0];
    const tier =
      otherPrimary && canonicalMuscle(otherPrimary).muscle === main
        ? 1
        : other.secondary_muscles.some((m) => canonicalMuscle(m).muscle === main)
          ? 2
          : 0;
    if (tier === 0) continue;

    let score = 0;
    if (targetRegion !== undefined && otherPrimary && regionOf(other.name, otherPrimary) === targetRegion) {
      score += 100;
    }
    if (target.force != null && other.force != null && target.force === other.force) {
      score += 20;
    }
    if (target.mechanic != null && other.mechanic != null && target.mechanic === other.mechanic) {
      score += 10;
    }
    if (targetIsStretchOrCardio && other.category === target.category) {
      score += 40;
    }

    const otherSecondary = new Set(other.secondary_muscles.map((m) => canonicalMuscle(m).muscle));
    let sharedSecondary = 0;
    for (const m of otherSecondary) {
      if (targetSecondary.has(m)) sharedSecondary++;
    }
    score += sharedSecondary * 3;

    let sharedWords = 0;
    for (const w of nameWords(other.name)) {
      if (ownWords.has(w)) sharedWords++;
    }
    score += sharedWords * 2;

    if (other.image_urls.length > 0) {
      score += 1;
    }

    ranked.push({ tier, score, other });
  }

  ranked.sort((a, b) => a.tier - b.tier || b.score - a.score || a.other.name.localeCompare(b.other.name));
  return ranked.map((entry) => entry.other);
}

/**
 * Other ways to train the same main muscle, closest first: same push or pull, same kind of
 * movement (compound or isolation), and shared words in the name.
 */
export function variantsOf(item: CatalogExercise, all: CatalogExercise[], limit = 12): CatalogExercise[] {
  return alternativesFor(item, all).slice(0, limit);
}

export function resolveTarget(saved: Exercise, all: CatalogExercise[]): CatalogExercise | null {
  if (saved.image_urls?.[0]) {
    const key = exerciseKey({ slug: '', image_urls: saved.image_urls });
    if (key) {
      const byKey = all.find((e) => exerciseKey(e) === key);
      if (byKey) return byKey;
    }
  }

  const normalizedName = saved.name.trim().toLowerCase();
  if (normalizedName) {
    const byName = all.find((e) => e.name.trim().toLowerCase() === normalizedName);
    if (byName) return byName;
  }

  const synthetic = (primary_muscles: string[]): CatalogExercise => ({
    slug: `saved-${saved.id}`,
    name: saved.name,
    muscle_group: saved.muscle_group ?? 'Other',
    equipment: 'Other',
    increment_kg: saved.increment_kg,
    primary_muscles,
    secondary_muscles: saved.secondary_muscles ?? [],
    instructions: saved.instructions ?? [],
    image_urls: saved.image_urls ?? [],
  });

  if (saved.primary_muscles?.[0]) {
    return synthetic(saved.primary_muscles);
  }

  const m = musclesForGroup(saved.muscle_group ?? '')[0];
  if (m) {
    return synthetic([m]);
  }

  return null;
}
