/**
 * The full exercise database: the curated starter list, then every other movement from
 * free-exercise-db (The Unlicense). It ships inside the app as a lazy chunk, so it is the
 * same for every user and searchable offline.
 */
import { EXERCISE_CATALOG, IMG_BASE, type CatalogExercise } from './exerciseCatalog';
import { areaLabel, canonicalMuscle, muscleTitle, musclesForGroup, regionOf, type Region } from './muscles';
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
  {
    slug: 'Low-to-High_Cable_Fly', name: 'Low-to-High Cable Fly', muscle_group: 'Upper chest', equipment: 'Cable',
    increment_kg: 2.5, primary_muscles: ['upper chest'], secondary_muscles: ['front shoulders'], image_urls: [],
    category: 'strength', force: 'push', mechanic: 'isolation',
    instructions: [
      'Set both cable pulleys to the lowest setting and hold a handle in each hand with palms forward.',
      'Step slightly forward, keep a soft bend in your elbows, and sweep your arms up and inward to upper-chest height.',
      'Squeeze the upper chest at the top, then lower slowly under control.',
    ],
  },
  {
    slug: 'High-to-Low_Cable_Fly', name: 'High-to-Low Cable Fly', muscle_group: 'Lower chest', equipment: 'Cable',
    increment_kg: 2.5, primary_muscles: ['lower chest'], secondary_muscles: ['front shoulders'], image_urls: [],
    category: 'strength', force: 'push', mechanic: 'isolation',
    instructions: [
      'Set both cable pulleys high above shoulder level and take a staggered stance.',
      'Bring your hands downward and inward toward your lower waist while keeping elbows slightly bent.',
      'Control the stretch back up to shoulder height.',
    ],
  },
  {
    slug: 'Incline_Machine_Chest_Press', name: 'Incline Machine Chest Press', muscle_group: 'Upper chest', equipment: 'Machine',
    increment_kg: 5, primary_muscles: ['upper chest'], secondary_muscles: ['front shoulders', 'triceps'], image_urls: [],
    category: 'strength', force: 'push', mechanic: 'compound',
    instructions: [
      'Adjust the seat so the handles align with your upper chest and plant your feet.',
      'Press the handles forward and slightly up without locking your elbows aggressively.',
      'Lower slowly until you feel a strong stretch across the upper chest.',
    ],
  },
  {
    slug: 'Incline_Smith_Machine_Press', name: 'Incline Smith Machine Press', muscle_group: 'Upper chest', equipment: 'Machine',
    increment_kg: 2.5, primary_muscles: ['upper chest'], secondary_muscles: ['front shoulders', 'triceps'], image_urls: [],
    category: 'strength', force: 'push', mechanic: 'compound',
    instructions: [
      'Set an incline bench at 30 to 45 degrees inside the Smith machine so the bar travels toward your upper chest.',
      'Lower the bar slowly to just below your collarbone with elbows tucked slightly.',
      'Drive the bar straight up to near lockout.',
    ],
  },
  {
    slug: 'Reverse-Grip_Bench_Press', name: 'Reverse-Grip Bench Press', muscle_group: 'Upper chest', equipment: 'Barbell',
    increment_kg: 2.5, primary_muscles: ['upper chest'], secondary_muscles: ['triceps', 'front shoulders'], image_urls: [],
    category: 'strength', force: 'push', mechanic: 'compound',
    instructions: [
      'Lie on a flat bench and grip the barbell with an underhand (supinated) grip slightly wider than shoulders.',
      'Lower the bar under control toward your lower sternum with elbows close to your sides.',
      'Press upward and slightly back to engage the clavicular upper chest.',
    ],
  },
  {
    slug: 'Landmine_Chest_Press', name: 'Landmine Chest Press', muscle_group: 'Upper chest', equipment: 'Barbell',
    increment_kg: 2.5, primary_muscles: ['upper chest'], secondary_muscles: ['front shoulders', 'triceps'], image_urls: [],
    category: 'strength', force: 'push', mechanic: 'compound',
    instructions: [
      'Kneel or stand in front of a loaded landmine sleeve, holding the end of the bar at upper-chest height.',
      'Press the bar upward and forward along its natural arc while squeezing your upper chest.',
      'Lower back to your chest with control.',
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

export interface GroupedAlternatives {
  mainMuscle: string;
  targetRegion?: Region;
  areaTitle: string;
  muscleTitle: string;
  exactArea: CatalogExercise[];
  sameMuscleOther: CatalogExercise[];
  secondary: CatalogExercise[];
}

export function targetRegionFor(target: Pick<CatalogExercise, 'name' | 'muscle_group' | 'primary_muscles'>): Region | undefined {
  const primary = target.primary_muscles[0];
  if (primary) {
    const fromPrimary = regionOf(target.name, primary);
    if (fromPrimary) return fromPrimary;
  }
  const groupParsed = canonicalMuscle(target.muscle_group ?? '');
  return groupParsed.region;
}

export function groupedAlternativesFor(target: CatalogExercise, all: CatalogExercise[]): GroupedAlternatives {
  const targetPrimary = target.primary_muscles[0] || target.muscle_group;
  const main = targetPrimary ? canonicalMuscle(targetPrimary).muscle : '';
  const targetRegion = targetRegionFor(target);

  if (!main) {
    return {
      mainMuscle: '',
      targetRegion: undefined,
      areaTitle: target.muscle_group || 'Muscle',
      muscleTitle: target.muscle_group || 'Muscle',
      exactArea: [],
      sameMuscleOther: [],
      secondary: [],
    };
  }

  const targetName = target.name.toLowerCase();
  const targetIsStretchOrCardio = target.category === 'stretching' || target.category === 'cardio';
  const targetSecondary = new Set(target.secondary_muscles.map((m) => canonicalMuscle(m).muscle));
  const ownWords = nameWords(target.name);

  type RankedEntry = { tier: 1 | 2 | 3; score: number; other: CatalogExercise };
  const exactArea: RankedEntry[] = [];
  const sameMuscleOther: RankedEntry[] = [];
  const secondary: RankedEntry[] = [];

  for (const other of all) {
    if (other.slug === target.slug || other.name.toLowerCase() === targetName) continue;

    const cat = other.category ?? 'strength';
    if ((cat === 'stretching' || cat === 'cardio') && target.category !== cat) continue;

    const otherPrimary = other.primary_muscles[0];
    const otherMain = otherPrimary ? canonicalMuscle(otherPrimary).muscle : '';
    const isSamePrimary = otherMain === main;
    const isSecondary = !isSamePrimary && other.secondary_muscles.some((m) => canonicalMuscle(m).muscle === main);

    if (!isSamePrimary && !isSecondary) continue;

    const otherRegion = otherPrimary ? regionOf(other.name, otherPrimary) : undefined;
    const matchesRegion = targetRegion === undefined || otherRegion === targetRegion;

    let score = 0;
    if (isSamePrimary && targetRegion !== undefined && otherRegion === targetRegion) {
      score += 100;
    }
    if (target.force != null && other.force != null && target.force === other.force) {
      score += 20;
    }
    if (target.mechanic != null && other.mechanic != null && target.mechanic === other.mechanic) {
      score += 15;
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

    if (isSamePrimary && matchesRegion) {
      exactArea.push({ tier: 1, score, other });
    } else if (isSamePrimary) {
      sameMuscleOther.push({ tier: 2, score, other });
    } else {
      secondary.push({ tier: 3, score, other });
    }
  }

  const byScore = (a: RankedEntry, b: RankedEntry) =>
    b.score - a.score || a.other.name.localeCompare(b.other.name);

  exactArea.sort(byScore);
  sameMuscleOther.sort(byScore);
  secondary.sort(byScore);

  return {
    mainMuscle: main,
    targetRegion,
    areaTitle: areaLabel(main, targetRegion),
    muscleTitle: muscleTitle(main),
    exactArea: exactArea.map((e) => e.other),
    sameMuscleOther: sameMuscleOther.map((e) => e.other),
    secondary: secondary.map((e) => e.other),
  };
}

export function alternativesFor(target: CatalogExercise, all: CatalogExercise[]): CatalogExercise[] {
  const grouped = groupedAlternativesFor(target, all);
  return [...grouped.exactArea, ...grouped.sameMuscleOther, ...grouped.secondary];
}

/**
 * Other ways to train the same main muscle & area, closest first: same push or pull, same kind of
 * movement (compound or isolation), and shared words in the name.
 */
export function variantsOf(item: CatalogExercise, all: CatalogExercise[], limit = 12): CatalogExercise[] {
  const grouped = groupedAlternativesFor(item, all);
  const primaryPool = grouped.exactArea.length >= limit
    ? grouped.exactArea
    : [...grouped.exactArea, ...grouped.sameMuscleOther];
  return (primaryPool.length > 0 ? primaryPool : grouped.secondary).slice(0, limit);
}

export function resolveTarget(saved: Exercise, all: CatalogExercise[]): CatalogExercise | null {
  const savedGroupParsed = canonicalMuscle(saved.muscle_group ?? '');
  const withSavedRegion = (match: CatalogExercise): CatalogExercise => {
    if (!savedGroupParsed.region) return match;
    const matchMain = match.primary_muscles[0] ? canonicalMuscle(match.primary_muscles[0]).muscle : '';
    if (matchMain && matchMain !== savedGroupParsed.muscle) return match;
    return {
      ...match,
      muscle_group: saved.muscle_group ?? match.muscle_group,
      primary_muscles: [saved.muscle_group!.toLowerCase(), ...match.primary_muscles.slice(1)],
    };
  };

  if (saved.image_urls?.[0]) {
    const key = exerciseKey({ slug: '', image_urls: saved.image_urls });
    if (key) {
      const byKey = all.find((e) => exerciseKey(e) === key);
      if (byKey) return withSavedRegion(byKey);
    }
  }

  const normalizedName = saved.name.trim().toLowerCase();
  if (normalizedName) {
    const byName = all.find((e) => e.name.trim().toLowerCase() === normalizedName);
    if (byName) return withSavedRegion(byName);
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

  if (savedGroupParsed.region) {
    return synthetic([saved.muscle_group!.toLowerCase()]);
  }

  if (saved.primary_muscles?.[0]) {
    return synthetic(saved.primary_muscles);
  }

  const m = musclesForGroup(saved.muscle_group ?? '')[0];
  if (m) {
    return synthetic([m]);
  }

  return null;
}
