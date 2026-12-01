/** Pure rules for workouts: which slots a day has, last-time values, weight suggestion. */
import type { PlanExercise, SetLog } from '../types/workout';

const key = (name: string) => name.trim().toLowerCase();

export const sameWorkout = (a: string, b: string) => key(a) === key(b);

export const slotsFor = (all: PlanExercise[], workout: string) =>
  all.filter((p) => sameWorkout(p.workout, workout)).sort((a, b) => a.sort_order - b.sort_order);

const bySet = (a: SetLog, b: SetLog) => a.set_number - b.set_number;

export const setsOn = (logs: SetLog[], exerciseId: string, date: string) =>
  logs.filter((l) => l.exercise_id === exerciseId && l.date === date).sort(bySet);

/** The sets of the most recent session before `date`. Dates are yyyy-MM-dd. */
export function lastSession(logs: SetLog[], exerciseId: string, date: string): SetLog[] {
  const earlier = logs.filter((l) => l.exercise_id === exerciseId && l.date < date);
  const latest = earlier.reduce((max, l) => (l.date > max ? l.date : max), '');
  return setsOn(earlier, exerciseId, latest);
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
