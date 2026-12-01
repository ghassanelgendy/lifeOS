import { describe, expect, it } from 'vitest';
import { searchExerciseCatalog } from './exerciseCatalog';
import { exerciseKey, loadExerciseDb, variantsOf } from './exerciseDb';
import { WORKOUT_PROGRAMS } from './workoutPrograms';

describe('exercise database', () => {
  it('has hundreds of exercises with unique names', async () => {
    const db = await loadExerciseDb();
    expect(db.length).toBeGreaterThan(800);
    expect(new Set(db.map((e) => e.name.toLowerCase())).size).toBe(db.length);
  });

  it('contains every exercise the ready-made programs use, once per workout', async () => {
    const keys = new Set((await loadExerciseDb()).map(exerciseKey));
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
    expect(variants.every((v) => v.primary_muscles[0] === 'chest' && v.slug !== press.slug)).toBe(true);
  });
});
