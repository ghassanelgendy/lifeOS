import { describe, expect, it } from 'vitest';
import { describeSets, lastSession, slotsFor, suggestWeight } from './workout';
import type { PlanExercise, SetLog } from '../types/workout';

const log = (date: string, set_number: number, reps: number, weight_kg: number, exercise_id = 'a'): SetLog => ({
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

  it('describes sets grouped by weight', () => {
    expect(describeSets([log('d', 1, 12, 35), log('d', 2, 8, 40), log('d', 3, 7, 40)]))
      .toBe('35 kg x 12; 40 kg x 8, 7');
  });
});
