import { describe, expect, it } from 'vitest';
import { loadExerciseDb } from '../data/exerciseDb';
import {
  describeMax, describeSets, formatSetDate, isWarmupSlot, lastSession, maxWeightSet, mergeExerciseMax,
  pickLatestSession, slotsFor, suggestWarmupBlock, suggestWarmupSets, suggestWeight,
} from './workout';
import type { PlanExercise, SetLog } from '../types/workout';

const log = (
  date: string,
  set_number: number,
  reps: number,
  weight_kg: number,
  exercise_id = 'a',
): SetLog => ({
  date, exercise_id, plan_exercise_id: null, set_number, reps, weight_kg,
});
const slot = { sets: 3, rep_max: 12 };

describe('workout rules', () => {
  it('matches exercises to a workout name and orders them', () => {
    const p = (id: string, workout: string, sort_order: number) =>
      ({ id, workout, sort_order }) as PlanExercise;
    const all = [p('2', 'Push', 2), p('1', ' push ', 1), p('3', 'Pull', 1)];
    expect(slotsFor(all, 'Push').map((s) => s.id)).toEqual(['1', '2']);
  });

  it('takes the latest earlier session of that exercise only', () => {
    const logs = [
      log('2026-01-01', 1, 8, 30), log('2026-01-08', 2, 9, 35), log('2026-01-08', 1, 10, 35),
      log('2026-01-15', 1, 12, 40), log('2026-01-09', 1, 5, 99, 'b'),
    ];
    expect(lastSession(logs, 'a', '2026-01-15').map((l) => l.reps)).toEqual([10, 9]);
    expect(lastSession(logs, 'a', '2026-01-01')).toEqual([]);
  });

  it('suggests more weight only when every planned set hits the top', () => {
    const full = [log('d', 1, 12, 40), log('d', 2, 12, 40), log('d', 3, 13, 40)];
    expect(suggestWeight(full, slot, 2.5)).toBe(42.5);
    expect(suggestWeight(full.slice(0, 2), slot, 2.5)).toBeNull();
    expect(suggestWeight([...full.slice(0, 2), log('d', 3, 11, 40)], slot, 2.5)).toBeNull();
    expect(suggestWeight([], slot, 2.5)).toBeNull();
  });

  it('ignores lighter warm-up sets', () => {
    const sets = [log('d', 1, 8, 20), log('d', 2, 12, 40), log('d', 3, 12, 40), log('d', 4, 12, 40)];
    expect(suggestWeight(sets, slot, 5)).toBe(45);
  });

  it('moves a pyramid up when each set reaches its own target', () => {
    const pyramid = { sets: 3, rep_max: 12, rep_targets: [12, 10, 8] };
    const hit = [log('d', 3, 8, 30), log('d', 1, 12, 20), log('d', 2, 10, 25)];
    expect(suggestWeight(hit, pyramid, 2.5)).toBe(32.5);
    expect(suggestWeight([hit[1], hit[2], log('d', 3, 7, 30)], pyramid, 2.5)).toBeNull();
    expect(suggestWeight(hit.slice(1), pyramid, 2.5)).toBeNull();
  });

  it('finds all-time max weight with reps and date', () => {
    const logs = [
      log('2025-03-10', 1, 8, 80),
      log('2025-03-10', 2, 10, 80),
      log('2026-04-01', 1, 10, 80),
      log('2026-11-01', 2, 12, 75),
      log('2026-11-01', 1, 5, 120, 'b'),
    ];
    expect(maxWeightSet(logs, 'a')).toEqual({ weight_kg: 80, reps: 10, date: '2026-04-01' });
    expect(maxWeightSet([], 'a')).toBeNull();
    expect(formatSetDate('2025-05-01', 2026)).toBe('1 May 2025');
    expect(formatSetDate('2026-05-01', 2026)).toBe('1 May');
  });

  it('merges server stats with local logs and formats max weight across years', () => {
    const oldPr = { weight_kg: 90, reps: 6, date: '2025-02-14' };
    const recent = { weight_kg: 80, reps: 10, date: '2026-11-20' };
    expect(mergeExerciseMax(oldPr, recent)).toEqual(oldPr);
    expect(describeMax(oldPr, 2026)).toBe('90 kg x 6 (14 Feb 2025)');
    expect(describeMax(recent, 2026)).toBe('80 kg x 10 (20 Nov)');
    expect(describeMax({ weight_kg: 0, reps: 20, date: '2026-11-20' }, 2026)).toBe('20 reps (20 Nov)');

    const oldSession = [log('2025-02-14', 1, 6, 90)];
    const newerSession = [log('2026-11-20', 1, 10, 80)];
    expect(pickLatestSession([], oldSession)).toEqual(oldSession);
    expect(pickLatestSession(oldSession, newerSession)).toEqual(newerSession);
  });

  it('suggests percentage-based warm-up sets rounded to increment', () => {
    expect(suggestWarmupSets(100, 2.5)).toEqual([
      { percent: 50, weight_kg: 50, reps: 8 },
      { percent: 70, weight_kg: 70, reps: 5 },
      { percent: 85, weight_kg: 85, reps: 3 },
    ]);
    expect(suggestWarmupSets(40, 5)).toEqual([
      { percent: 50, weight_kg: 20, reps: 8 },
      { percent: 70, weight_kg: 30, reps: 5 },
      { percent: 85, weight_kg: 35, reps: 3 },
    ]);
    expect(suggestWarmupSets(10, 2.5)).toEqual([
      { percent: 50, weight_kg: 5, reps: 8 },
      { percent: 75, weight_kg: 7.5, reps: 5 },
    ]);
    expect(suggestWarmupSets(0, 2.5)).toEqual([]);
    expect(suggestWarmupSets(2.5, 2.5)).toEqual([]);
    expect(isWarmupSlot({ note: 'Warm-up, easy' })).toBe(true);
    expect(isWarmupSlot({ note: 'Hold. Reps are seconds.' })).toBe(false);
  });

  it('suggests muscle-matched warm-up blocks from the exercise database without duplicates', async () => {
    const db = await loadExerciseDb();
    const pushWarmup = suggestWarmupBlock(
      [
        { name: 'Machine Bench Press', muscle_group: 'Chest', primary_muscles: ['chest'], secondary_muscles: ['shoulders', 'triceps'] },
        { name: 'Machine Shoulder Press', muscle_group: 'Shoulders', primary_muscles: ['shoulders'], secondary_muscles: ['triceps'] },
      ],
      db,
      3,
    );
    expect(pushWarmup).toHaveLength(3);
    expect(pushWarmup.map((e) => e.slug)).toContain('Dynamic_Chest_Stretch');
    expect(pushWarmup.map((e) => e.slug)).toContain('Arm_Circles');

    const legWarmup = suggestWarmupBlock(
      [
        { name: 'Barbell Squat', muscle_group: 'Quadriceps', primary_muscles: ['quadriceps'], secondary_muscles: ['glutes', 'hamstrings'] },
        { name: 'Romanian Deadlift', muscle_group: 'Hamstrings', primary_muscles: ['hamstrings'], secondary_muscles: ['glutes'] },
      ],
      db,
      3,
    );
    expect(legWarmup).toHaveLength(3);
    expect(legWarmup.some((e) => e.slug === 'Bodyweight_Walking_Lunge' || e.slug === 'Worlds_Greatest_Stretch')).toBe(true);

    // Custom exercise without muscle metadata still receives universal warm-up drills
    const fallbackWarmup = suggestWarmupBlock(
      [{ name: 'Custom Machine', muscle_group: null }],
      db,
      3,
    );
    expect(fallbackWarmup).toHaveLength(3);
  });

  it('describes sets grouped by weight', () => {
    expect(describeSets([log('d', 1, 12, 35), log('d', 2, 8, 40), log('d', 3, 7, 40)]))
      .toBe('35 kg x 12; 40 kg x 8, 7');
  });
});
