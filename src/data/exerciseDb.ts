/**
 * The full exercise database: the curated starter list, then every other movement from
 * free-exercise-db (The Unlicense). It ships inside the app as a lazy chunk, so it is the
 * same for every user and searchable offline.
 */
import { EXERCISE_CATALOG, IMG_BASE, type CatalogExercise } from './exerciseCatalog';

interface Row {
  id: string;
  name: string;
  equipment: string | null;
  category: string;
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
    instructions: [
      'Hold the top of a push-up with arms straight and body in one line.',
      'Without bending the elbows, let your chest sink as the shoulder blades come together.',
      'Push the floor away to spread the shoulder blades apart.',
    ],
  },
  {
    slug: 'Wall_Push-Up', name: 'Wall Push-Up', muscle_group: 'Chest', equipment: 'Bodyweight',
    increment_kg: 2.5, primary_muscles: ['chest'], secondary_muscles: ['triceps', 'shoulders'], image_urls: [],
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
  };
};

/** The database id of an exercise: its demo folder, or its slug when it has no demo. */
export const exerciseKey = (item: Pick<CatalogExercise, 'slug' | 'image_urls'>) =>
  item.image_urls[0]?.startsWith(`${IMG_BASE}/`) ? item.image_urls[0].split('/').at(-2)! : item.slug;

let loading: Promise<CatalogExercise[]> | null = null;

export function loadExerciseDb(): Promise<CatalogExercise[]> {
  loading ??= import('./exerciseDb.json').then(({ default: rows }) => {
    const curated = new Set(EXERCISE_CATALOG.map(exerciseKey));
    const names = new Set(EXERCISE_CATALOG.map((e) => e.name.toLowerCase()));
    return [
      ...EXERCISE_CATALOG,
      ...EXTRA,
      ...(rows as Row[])
        .filter((row) => !curated.has(row.id) && !names.has(row.name.toLowerCase()))
        .map(fromRow),
    ];
  });
  loading.catch(() => (loading = null));
  return loading;
}

const nameWords = (name: string) => new Set(name.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2));

/**
 * Other ways to train the same main muscle, closest first: same push or pull, same kind of
 * movement (compound or isolation), and shared words in the name.
 */
export function variantsOf(item: CatalogExercise, all: CatalogExercise[], limit = 12): CatalogExercise[] {
  const main = item.primary_muscles[0];
  const own = nameWords(item.name);
  const score = (other: CatalogExercise) => {
    const shared = [...nameWords(other.name)].filter((w) => own.has(w)).length;
    const secondary = other.secondary_muscles.filter((m) => item.secondary_muscles.includes(m)).length;
    return shared * 3 + secondary + (other.image_urls.length > 0 ? 1 : 0);
  };
  return all
    .filter((other) => other.slug !== item.slug && other.primary_muscles[0] === main)
    .map((other) => [score(other), other] as const)
    .sort((a, b) => b[0] - a[0] || a[1].name.localeCompare(b[1].name))
    .slice(0, limit)
    .map(([, other]) => other);
}
