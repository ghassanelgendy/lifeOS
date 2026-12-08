/** Pure rules for workouts: slots, last-time values, all-time max, warm-ups, weight suggestion. */
import { format, parseISO } from 'date-fns';
import type { CatalogExercise } from '../data/exerciseCatalog';
import { exerciseKey } from '../data/exerciseDb';
import { canonicalMuscle, musclesForGroup } from '../data/muscles';
import type { Exercise, ExerciseMax, PlanExercise, SetLog, WarmupSet } from '../types/workout';

const key = (name: string) => name.trim().toLowerCase();

export const sameWorkout = (a: string, b: string) => key(a) === key(b);

export const slotsFor = (all: PlanExercise[], workout: string) =>
  all.filter((p) => sameWorkout(p.workout, workout)).sort((a, b) => a.sort_order - b.sort_order);

const bySet = (a: SetLog, b: SetLog) => a.set_number - b.set_number;

export const isWarmupSlot = (slot: Pick<PlanExercise, 'note'>): boolean =>
  /^warm[- ]?up\b/i.test(slot.note?.trim() ?? '');

export const setsOn = (logs: SetLog[], exerciseId: string, date: string) =>
  logs.filter((l) => l.exercise_id === exerciseId && l.date === date).sort(bySet);

/** The sets of the most recent session before `date`. Dates are yyyy-MM-dd. */
export function lastSession(logs: SetLog[], exerciseId: string, date: string): SetLog[] {
  const earlier = logs.filter((l) => l.exercise_id === exerciseId && l.date < date);
  const latest = earlier.reduce((max, l) => (l.date > max ? l.date : max), '');
  return latest ? setsOn(earlier, exerciseId, latest) : [];
}

/** The sets of the most recent session across all provided logs for one exercise. */
export function latestSession(logs: SetLog[], exerciseId: string): SetLog[] {
  const matching = logs.filter((l) => l.exercise_id === exerciseId);
  const latest = matching.reduce((max, l) => (l.date > max ? l.date : max), '');
  return latest ? setsOn(matching, exerciseId, latest) : [];
}

/** Picks whichever session has the newer date. */
export function pickLatestSession(a: readonly SetLog[] = [], b: readonly SetLog[] = []): SetLog[] {
  const wa = [...a].sort(bySet);
  const wb = [...b].sort(bySet);
  if (wa.length === 0) return wb;
  if (wb.length === 0) return wa;
  if (wb[0].date > wa[0].date) return wb;
  if (wa[0].date > wb[0].date) return wa;
  return wb.length >= wa.length ? wb : wa;
}

/**
 * Heaviest set across all provided logs (optionally scoped to one exercise).
 * Ties break by highest reps, then most recent date.
 */
export function maxWeightSet(logs: readonly SetLog[], exerciseId?: string): ExerciseMax | null {
  let best: ExerciseMax | null = null;
  for (const log of logs) {
    if (exerciseId !== undefined && log.exercise_id !== exerciseId) continue;
    const weight_kg = Number(log.weight_kg) || 0;
    const reps = Number(log.reps) || 0;
    if (
      !best ||
      weight_kg > best.weight_kg ||
      (weight_kg === best.weight_kg && reps > best.reps) ||
      (weight_kg === best.weight_kg && reps === best.reps && log.date > best.date)
    ) {
      best = { weight_kg, reps, date: log.date };
    }
  }
  return best;
}

/** Returns the better of two ExerciseMax records (highest weight, then reps, then date). */
export function mergeExerciseMax(a: ExerciseMax | null | undefined, b: ExerciseMax | null | undefined): ExerciseMax | null {
  if (!a) return b ?? null;
  if (!b) return a;
  if (b.weight_kg > a.weight_kg) return b;
  if (a.weight_kg > b.weight_kg) return a;
  if (b.reps > a.reps) return b;
  if (a.reps > b.reps) return a;
  return b.date > a.date ? b : a;
}

/** "14 Nov" in the reference year, or "14 Nov 2025" in another year. */
export function formatSetDate(date: string, referenceYear = new Date().getFullYear()): string {
  const parsed = parseISO(date);
  return format(parsed, parsed.getFullYear() === referenceYear ? 'd MMM' : 'd MMM yyyy');
}

/** "80 kg x 8 (14 Nov)" or "80 kg x 8 (14 Nov 2025)" across years, or "20 reps (14 Nov)" for bodyweight. */
export function describeMax(max: ExerciseMax, referenceYear = new Date().getFullYear()): string {
  const when = formatSetDate(max.date, referenceYear);
  if (max.weight_kg <= 0 && max.reps > 0) return `${max.reps} reps (${when})`;
  return `${max.weight_kg} kg x ${max.reps} (${when})`;
}

/**
 * The next weight to try, or null to stay. Suggests more only when at least the planned
 * number of sets were done at the heaviest weight and each reached the top of the range.
 * Lighter warm-up sets are ignored.
 *
 * With per-set targets (a pyramid) every set must reach its own target, and the
 * result is the heaviest set's next weight.
 */
export function suggestWeight(
  last: SetLog[],
  slot: Pick<PlanExercise, 'sets' | 'rep_max' | 'rep_targets'>,
  incrementKg: number
): number | null {
  if (last.length === 0) return null;
  const top = Math.max(...last.map((l) => l.weight_kg));
  const targets = slot.rep_targets;
  if (targets?.length) {
    const sets = [...last].sort(bySet);
    if (targets.some((reps, i) => !sets[i] || sets[i].reps < reps)) return null;
  } else {
    const working = last.filter((l) => l.weight_kg === top);
    if (working.length < slot.sets || working.some((l) => l.reps < slot.rep_max)) return null;
  }
  return Math.round((top + incrementKg) * 100) / 100;
}

/**
 * Percentage-based warm-up ramp rounded to the exercise's weight increment.
 * Returns [] for bodyweight or very light working weights.
 */
export function suggestWarmupSets(workingWeightKg: number, incrementKg = 2.5): WarmupSet[] {
  if (!Number.isFinite(workingWeightKg) || workingWeightKg <= 0) return [];
  const step = Number.isFinite(incrementKg) && incrementKg > 0 ? incrementKg : 2.5;
  if (workingWeightKg < step * 2) return [];

  const plan =
    workingWeightKg >= step * 6
      ? [
          { percent: 50, reps: 8 },
          { percent: 70, reps: 5 },
          { percent: 85, reps: 3 },
        ]
      : [
          { percent: 50, reps: 8 },
          { percent: 75, reps: 5 },
        ];

  const out: WarmupSet[] = [];
  const seen = new Set<number>();
  for (const { percent, reps } of plan) {
    const raw = (workingWeightKg * percent) / 100;
    const rounded = Math.round((Math.round(raw / step) * step) * 100) / 100;
    const weight_kg = Math.max(step, Math.min(Math.round((workingWeightKg - step) * 100) / 100, rounded));
    if (weight_kg <= 0 || weight_kg >= workingWeightKg || seen.has(weight_kg)) continue;
    seen.add(weight_kg);
    out.push({ percent, weight_kg, reps });
  }
  return out;
}

/** Curated dynamic warm-up / mobility drills by canonical muscle, all verified in exerciseDb. */
const WARMUP_BY_MUSCLE: Record<string, readonly string[]> = {
  chest: ['Dynamic_Chest_Stretch', 'Scapular_Push-Up', 'Arm_Circles'],
  shoulders: ['Arm_Circles', 'Shoulder_Circles', 'External_Rotation'],
  lats: ['Dynamic_Back_Stretch', 'Scapular_Pull-Up', 'Cat_Stretch'],
  'middle back': ['Dynamic_Back_Stretch', 'Upper_Back_Stretch', 'Scapular_Pull-Up'],
  traps: ['Shoulder_Circles', 'Scapular_Pull-Up', 'Arm_Circles'],
  'lower back': ['Cat_Stretch', 'Pelvic_Tilt_Into_Bridge', 'Inchworm'],
  quadriceps: ['Bodyweight_Walking_Lunge', 'Sit_Squats', 'Kneeling_Hip_Flexor'],
  hamstrings: ['Worlds_Greatest_Stretch', 'Inchworm', 'Front_Leg_Raises'],
  glutes: ['Butt_Lift_Bridge', 'Standing_Hip_Circles', 'Worlds_Greatest_Stretch'],
  abductors: ['Standing_Hip_Circles', 'Butt_Lift_Bridge', 'Groiners'],
  adductors: ['Groiners', 'Adductor_Groin', 'Bodyweight_Walking_Lunge'],
  calves: ['Ankle_Circles', 'Knee_Circles', 'Bodyweight_Walking_Lunge'],
  biceps: ['Arm_Circles', 'Elbow_Circles', 'Dynamic_Back_Stretch'],
  triceps: ['Arm_Circles', 'Elbow_Circles', 'Dynamic_Chest_Stretch'],
  forearms: ['Wrist_Circles', 'Elbow_Circles'],
  abdominals: ['Cat_Stretch', 'Dead_Bug', 'Inchworm'],
};

const GENERAL_WARMUPS = ['Worlds_Greatest_Stretch', 'Arm_Circles', 'Inchworm'] as const;

/**
 * Suggests a warm-up block from the existing exercise database based on the muscles worked
 * by the exercises in a workout. Never duplicates exercises already in the workout.
 */
export function suggestWarmupBlock(
  workoutExercises: readonly Pick<Exercise, 'name' | 'muscle_group' | 'primary_muscles' | 'secondary_muscles' | 'image_urls'>[],
  db: readonly CatalogExercise[],
  maxItems = 3,
): CatalogExercise[] {
  if (db.length === 0 || maxItems <= 0) return [];

  const byKey = new Map(db.map((e) => [exerciseKey(e), e]));
  const existingKeys = new Set<string>();
  const existingNames = new Set<string>();
  const muscleWeights = new Map<string, number>();

  const bump = (raw: string, weight: number) => {
    const m = canonicalMuscle(raw).muscle;
    if (!m) return;
    muscleWeights.set(m, (muscleWeights.get(m) ?? 0) + weight);
  };

  for (const ex of workoutExercises) {
    existingNames.add(key(ex.name));
    if (ex.image_urls?.[0]) {
      existingKeys.add(exerciseKey({ slug: '', image_urls: ex.image_urls }));
    }
    const primary = ex.primary_muscles?.length ? ex.primary_muscles : musclesForGroup(ex.muscle_group ?? '');
    for (const m of primary) bump(m, 2);
    for (const m of ex.secondary_muscles ?? []) bump(m, 1);
  }

  const rankedMuscles = [...muscleWeights.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([m]) => m);

  const chosen: CatalogExercise[] = [];
  const chosenKeys = new Set<string>();

  const tryAdd = (entry: CatalogExercise | undefined) => {
    if (!entry || chosen.length >= maxItems) return false;
    const k = exerciseKey(entry);
    if (chosenKeys.has(k) || existingKeys.has(k) || existingNames.has(key(entry.name))) return false;
    chosenKeys.add(k);
    chosen.push(entry);
    return true;
  };

  // Round-robin across the workout's top targeted muscles so multi-muscle workouts get balanced prep.
  for (let tier = 0; tier < 3 && chosen.length < maxItems; tier++) {
    for (const muscle of rankedMuscles) {
      if (chosen.length >= maxItems) break;
      const candidates = WARMUP_BY_MUSCLE[muscle];
      if (candidates?.[tier]) {
        tryAdd(byKey.get(candidates[tier]));
      }
    }
  }

  // Fallback to stretching/mobility entries in the exercise DB matching the workout's muscles.
  if (chosen.length < maxItems && rankedMuscles.length > 0) {
    const muscleSet = new Set(rankedMuscles);
    for (const entry of db) {
      if (chosen.length >= maxItems) break;
      if (entry.category !== 'stretching') continue;
      if (entry.equipment !== 'Bodyweight' && entry.equipment !== 'Other') continue;
      if (/\bSMR\b/i.test(entry.name)) continue;
      const p0 = entry.primary_muscles[0];
      if (p0 && muscleSet.has(canonicalMuscle(p0).muscle)) {
        tryAdd(entry);
      }
    }
  }

  // Universal dynamic warm-up fallback when custom exercises lack muscle metadata.
  for (const id of GENERAL_WARMUPS) {
    if (chosen.length >= maxItems) break;
    tryAdd(byKey.get(id));
  }

  return chosen;
}

/** "3 sets: 12, 10, 8 reps" or "3 sets of 8 to 12 reps" */
export const describeSlot = (slot: Pick<PlanExercise, 'sets' | 'rep_min' | 'rep_max' | 'rep_targets'>) =>
  slot.rep_targets?.length
    ? `${slot.sets} sets: ${slot.rep_targets.join(', ')} reps`
    : `${slot.sets} sets of ${slot.rep_min === slot.rep_max ? slot.rep_max : `${slot.rep_min} to ${slot.rep_max}`} reps`;

/** "40 kg x 12, 12, 10" or, when weights differ, "35 kg x 12; 40 kg x 8" */
export function describeSets(sets: SetLog[]): string {
  const groups: { weight: number; reps: number[] }[] = [];
  for (const s of sets) {
    const group = groups[groups.length - 1];
    if (group && group.weight === s.weight_kg) group.reps.push(s.reps);
    else groups.push({ weight: s.weight_kg, reps: [s.reps] });
  }
  return groups.map((g) => `${g.weight} kg x ${g.reps.join(', ')}`).join('; ');
}
