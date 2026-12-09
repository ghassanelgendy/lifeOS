import { describe, expect, it } from 'vitest';
import { searchExerciseCatalog } from './exerciseCatalog';
import { alternativesFor, exerciseKey, groupedAlternativesFor, loadExerciseDb, resolveTarget, variantsOf } from './exerciseDb';
import { canonicalMuscle, regionOf } from './muscles';
import { WORKOUT_PROGRAMS } from './workoutPrograms';
import type { Exercise } from '../types/workout';

describe('exercise database', () => {
  it('has hundreds of exercises with unique names', async () => {
    const db = await loadExerciseDb();
    expect(db.length).toBeGreaterThan(800);
    expect(new Set(db.map((e) => e.name.toLowerCase())).size).toBe(db.length);
  });

  it('contains every exercise the ready-made programs use, once per workout', async () => {
    const keys = new Set((await loadExerciseDb()).map(exerciseKey));
    const slugs = WORKOUT_PROGRAMS.map((p) => p.slug);
    expect(slugs).toEqual(expect.arrayContaining([
      'ppl-machines', 'upper-lower', 'full-body', 'full-body-3day',
      'upper-lower-4day', 'bro-split', 'cardio-hiit', 'mobility',
    ]));
    for (const program of WORKOUT_PROGRAMS) {
      for (const day of program.days) {
        const ids = day.items.map((i) => i.id);
        expect(ids.filter((id) => !keys.has(id)), `${program.slug} ${day.workout}`).toEqual([]);
        expect(new Set(ids).size).toBe(ids.length);
      }
    }
  });

  it('searches by words in any order and filters by equipment', async () => {
    const db = await loadExerciseDb();
    const found = searchExerciseCatalog('row cable seated', 'All', db);
    expect(found.map((e) => e.slug)).toContain('seated-cable-row');
    const bands = searchExerciseCatalog('', 'Chest', db, 'Bands');
    expect(bands.length).toBeGreaterThan(0);
    expect(bands.every((e) => e.equipment === 'Bands')).toBe(true);
  });

  it('offers variants of the same main muscle, without the exercise itself', async () => {
    const db = await loadExerciseDb();
    const press = db.find((e) => exerciseKey(e) === 'Machine_Bench_Press')!;
    const variants = variantsOf(press, db);
    expect(variants).toHaveLength(12);
    expect(variants.every((v) => canonicalMuscle(v.primary_muscles[0]).muscle === 'chest' && v.slug !== press.slug)).toBe(true);
  });

  it('finds full ranked alternatives for every program exercise', async () => {
    const db = await loadExerciseDb();
    const byKey = new Map(db.map((e) => [exerciseKey(e), e]));
    const programIds = new Set(
      WORKOUT_PROGRAMS.flatMap((program) => program.days.flatMap((day) => day.items.map((item) => item.id)))
    );

    for (const id of programIds) {
      const entry = byKey.get(id)!;
      const main = canonicalMuscle(entry.primary_muscles[0]).muscle;
      const eligible = db.filter((other) => {
        if (other.slug === entry.slug || other.name.toLowerCase() === entry.name.toLowerCase()) return false;
        const cat = other.category ?? 'strength';
        if ((cat === 'stretching' || cat === 'cardio') && entry.category !== cat) return false;
        const p0 = other.primary_muscles[0];
        if (p0 && canonicalMuscle(p0).muscle === main) return true;
        return other.secondary_muscles.some((m) => canonicalMuscle(m).muscle === main);
      }).length;
      expect(alternativesFor(entry, db).length, id).toBeGreaterThanOrEqual(Math.min(20, eligible));
    }
  });

  it('ranks upper-chest alternatives first for curated Incline Dumbbell Press', async () => {
    const db = await loadExerciseDb();
    const incline = db.find((e) => e.slug === 'incline-dumbbell-press')!;
    const alternatives = alternativesFor(incline, db);
    expect(alternatives.length).toBeGreaterThanOrEqual(20);
    expect(regionOf(alternatives[0].name, alternatives[0].primary_muscles[0])).toBe('upper');
  });

  it('filters Upper chest across the full database and returns only chest exercises', async () => {
    const db = await loadExerciseDb();
    const results = searchExerciseCatalog('', 'Upper chest', db);
    expect(results.length).toBeGreaterThan(5);
    expect(results.every((e) => canonicalMuscle(e.primary_muscles[0]).muscle === 'chest')).toBe(true);
  });

  it('returns null from resolveTarget for Legs with no muscles or images', async () => {
    const db = await loadExerciseDb();
    const saved: Exercise = {
      id: 'custom-legs-1',
      name: 'Custom Leg Movement',
      muscle_group: 'Legs',
      increment_kg: 2.5,
    };
    expect(resolveTarget(saved, db)).toBeNull();
  });

  it('groups exact upper-chest alternatives separately from flat/lower chest and excludes Incline Push-Up', async () => {
    const db = await loadExerciseDb();
    const incline = db.find((e) => e.slug === 'incline-dumbbell-press')!;
    const grouped = groupedAlternativesFor(incline, db);
    expect(grouped.targetRegion).toBe('upper');
    expect(grouped.areaTitle).toBe('Upper chest');
    expect(grouped.exactArea.length).toBeGreaterThanOrEqual(10);
    expect(grouped.exactArea.some((e) => /Incline Push-Up/i.test(e.name))).toBe(false);
    expect(grouped.exactArea.some((e) => e.name === 'Barbell Bench Press')).toBe(false);
    expect(grouped.sameMuscleOther.some((e) => e.name === 'Barbell Bench Press')).toBe(true);
    expect(grouped.exactArea.every((e) => regionOf(e.name, e.primary_muscles[0]) === 'upper')).toBe(true);
  });

  it('preserves user-assigned Upper chest muscle_group in resolveTarget', async () => {
    const db = await loadExerciseDb();
    const saved: Exercise = {
      id: 'custom-upper-1',
      name: 'Custom Chest Cable',
      muscle_group: 'Upper chest',
      primary_muscles: ['chest'],
      increment_kg: 2.5,
    };
    const resolved = resolveTarget(saved, db)!;
    const grouped = groupedAlternativesFor(resolved, db);
    expect(grouped.targetRegion).toBe('upper');
    expect(grouped.areaTitle).toBe('Upper chest');
  });
});
