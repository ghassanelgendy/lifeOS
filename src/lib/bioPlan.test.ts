import { describe, expect, it } from 'vitest';
import { formatTime, mealTotals, plannedFasting, resolveDay, toHijri } from './bioPlan';
import type { TrainingPlan } from '../types/bioPlan';

const meal = (id: string, day_kind: 'fasting' | 'normal', sort_order: number, kcal: number) => ({
  id, plan_id: 'p', day_kind, sort_order, time_label: id, items: id, kcal, protein_g: 10, carbs_g: null, fat_g: 1,
});

const plan: TrainingPlan = {
  id: 'p', fasting_weekdays: [1, 4], fast_white_days: true, hijri_offset: 0,
  gym_time_normal: '08:00:00', gym_time_fasting: '20:00:00',
  target_kcal: null, target_protein_g: null, target_carbs_g: null, target_fat_g: null,
  plan_days: [
    { id: 'sun', plan_id: 'p', weekday: 0, workout_type: 'Push', gym_time: null },
    { id: 'thu', plan_id: 'p', weekday: 4, workout_type: 'Upper', gym_time: null },
  ],
  plan_meals: [meal('b', 'normal', 2, 200), meal('a', 'normal', 1, 100), meal('s', 'fasting', 1, 500)],
};

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day);

describe('bio plan rules', () => {
  it('converts to Umm al-Qura and applies the offset', () => {
    expect(toHijri(d(2026, 2, 18))).toEqual({ day: 1, month: 9, year: 1447 });
    expect(toHijri(d(2026, 2, 19), -1)).toEqual({ day: 1, month: 9, year: 1447 });
  });

  it('fasts on chosen weekdays, white days and Ramadan', () => {
    expect(plannedFasting(d(2026, 11, 26), plan)).toEqual({ fasting: true, reason: 'Thursday fast' });
    // 14 Jumada al-Akhirah 1448, a Tuesday
    expect(plannedFasting(d(2026, 11, 24), plan)).toEqual({ fasting: true, reason: 'White day' });
    expect(plannedFasting(d(2026, 2, 20), plan)).toEqual({ fasting: true, reason: 'Ramadan' });
    expect(plannedFasting(d(2026, 11, 29), plan).fasting).toBe(false);
  });

  it('never plans a fast on Eid or the days of Tashreeq', () => {
    expect(plannedFasting(d(2026, 3, 20), plan)).toEqual({ fasting: false, reason: 'Eid al-Fitr' });
    expect(plannedFasting(d(2026, 5, 28), plan)).toEqual({ fasting: false, reason: 'Days of Tashreeq' });
  });

  it('picks gym time and meals from the fasting state', () => {
    const normal = resolveDay(d(2026, 11, 29), plan);
    expect(normal).toMatchObject({ workout: 'Push', gymTime: '08:00', kind: 'normal' });
    expect(normal.meals.map((m) => m.id)).toEqual(['a', 'b']);
    expect(resolveDay(d(2026, 11, 26), plan)).toMatchObject({ workout: 'Upper', gymTime: '20:00', kind: 'fasting' });
    expect(resolveDay(d(2026, 11, 27), plan)).toMatchObject({ workout: null, gymTime: null });
  });

  it('lets a per-date override win', () => {
    const base = { id: 'o', date: '2026-11-29', fasting: true, workout_type: null, gym_time: null };
    expect(resolveDay(d(2026, 11, 29), plan, base)).toMatchObject({
      fasting: true, reason: 'Changed for this day', gymTime: '20:00', workout: 'Push',
    });
    expect(resolveDay(d(2026, 11, 29), plan, { ...base, workout_type: '' }).workout).toBeNull();
    expect(resolveDay(d(2026, 11, 29), plan, { ...base, gym_time: '17:30:00' }).gymTime).toBe('17:30');
  });

  it('totals meals and formats times', () => {
    expect(mealTotals(plan.plan_meals)).toEqual({ kcal: 800, protein: 30, carbs: 0, fat: 3 });
    expect(formatTime('00:05')).toBe('12:05 AM');
    expect(formatTime('20:00')).toBe('8:00 PM');
  });
});

describe('skipped workout days', () => {
  const pplPlan: TrainingPlan = {
    ...plan,
    plan_days: [
      { id: 'sat', plan_id: 'p', weekday: 6, workout_type: 'Cardio', gym_time: null },
      { id: 'sun', plan_id: 'p', weekday: 0, workout_type: 'Push', gym_time: null },
      { id: 'mon', plan_id: 'p', weekday: 1, workout_type: 'Pull', gym_time: null },
      { id: 'tue', plan_id: 'p', weekday: 2, workout_type: 'Legs', gym_time: null },
      { id: 'thu', plan_id: 'p', weekday: 4, workout_type: 'Upper', gym_time: null },
    ],
  };

  it('slides Push/Pull/Legs forward by one day when Sunday is skipped', () => {
    const skipped = ['2026-11-29'];
    expect(resolveDay(d(2026, 11, 29), pplPlan, null, skipped)).toMatchObject({
      workout: null, gymTime: null, skipped: true, shift: 0,
    });
    expect(resolveDay(d(2026, 11, 30), pplPlan, null, skipped)).toMatchObject({
      workout: 'Push', skipped: false, shift: 1,
    });
    expect(resolveDay(d(2026, 12, 1), pplPlan, null, skipped)).toMatchObject({
      workout: 'Pull', skipped: false, shift: 1,
    });
    expect(resolveDay(d(2026, 12, 2), pplPlan, null, skipped)).toMatchObject({
      workout: 'Legs', skipped: false, shift: 1,
    });
  });

  it('shifts by two days when two days are skipped', () => {
    const skipped = ['2026-11-29', '2026-11-30'];
    expect(resolveDay(d(2026, 11, 29), pplPlan, null, skipped)).toMatchObject({
      workout: null, gymTime: null, skipped: true, shift: 0,
    });
    expect(resolveDay(d(2026, 11, 30), pplPlan, null, skipped)).toMatchObject({
      workout: null, gymTime: null, skipped: true, shift: 1,
    });
    expect(resolveDay(d(2026, 12, 1), pplPlan, null, skipped)).toMatchObject({
      workout: 'Push', skipped: false, shift: 2,
    });
    expect(resolveDay(d(2026, 12, 2), pplPlan, null, skipped)).toMatchObject({
      workout: 'Pull', skipped: false, shift: 2,
    });
    expect(resolveDay(d(2026, 12, 3), pplPlan, null, skipped)).toMatchObject({
      workout: 'Legs', skipped: false, shift: 2,
    });
  });

  it('slides rest days forward along with workouts', () => {
    const skipped = ['2026-11-29'];
    // Wednesday (Dec 2) is normally rest and Thursday (Dec 3) is Upper; after skipping Sunday, rest lands on Thursday.
    expect(resolveDay(d(2026, 12, 2), pplPlan, null, skipped)).toMatchObject({
      workout: 'Legs', skipped: false, shift: 1,
    });
    expect(resolveDay(d(2026, 12, 3), pplPlan, null, skipped)).toMatchObject({
      workout: null, gymTime: null, skipped: false, shift: 1,
    });
  });

  it('keeps fasting and meals on the calendar date when a day is skipped', () => {
    const monday = resolveDay(d(2026, 11, 30), pplPlan, null, ['2026-11-29']);
    expect(monday).toMatchObject({
      workout: 'Push', fasting: true, reason: 'Monday fast', kind: 'fasting', gymTime: '20:00', skipped: false, shift: 1,
    });
    expect(monday.meals.map((m) => m.id)).toEqual(['s']);

    const thursday = resolveDay(d(2026, 11, 26), pplPlan, null, ['2026-11-26']);
    expect(thursday).toMatchObject({
      workout: null, gymTime: null, fasting: true, reason: 'Thursday fast', kind: 'fasting', skipped: true, shift: 0,
    });
    expect(thursday.meals.map((m) => m.id)).toEqual(['s']);

    const friday = resolveDay(d(2026, 11, 27), pplPlan, null, ['2026-11-26']);
    expect(friday).toMatchObject({
      workout: 'Upper', fasting: false, kind: 'normal', gymTime: '08:00', skipped: false, shift: 1,
    });
    expect(friday.meals.map((m) => m.id)).toEqual(['a', 'b']);
  });

  it('leaves days before the skip unchanged', () => {
    const skipped = ['2026-11-29'];
    expect(resolveDay(d(2026, 11, 28), pplPlan, null, skipped)).toMatchObject({
      workout: 'Cardio', gymTime: '08:00', skipped: false, shift: 0,
    });
    expect(resolveDay(d(2026, 11, 26), pplPlan, null, skipped)).toMatchObject({
      workout: 'Upper', gymTime: '20:00', skipped: false, shift: 0,
    });
  });

  it('lets a per-date override win on a non-skipped shifted day', () => {
    const skipped = ['2026-11-29'];
    const override = { id: 'o1', date: '2026-11-30', fasting: null, workout_type: 'Full body', gym_time: '18:30:00' };
    expect(resolveDay(d(2026, 11, 30), pplPlan, override, skipped)).toMatchObject({
      workout: 'Full body', gymTime: '18:30', skipped: false, shift: 1,
    });
    expect(resolveDay(d(2026, 11, 30), pplPlan, { ...override, workout_type: '' }, skipped)).toMatchObject({
      workout: null, gymTime: null, skipped: false, shift: 1,
    });
  });

  it('keeps a skipped day empty even when an override names a workout', () => {
    const skipped = ['2026-11-29'];
    const override = { id: 'o2', date: '2026-11-29', fasting: true, workout_type: 'Full body', gym_time: '17:30:00' };
    expect(resolveDay(d(2026, 11, 29), pplPlan, override, skipped)).toMatchObject({
      workout: null, gymTime: null, skipped: true, offDay: false, shift: 0, fasting: true, reason: 'Changed for this day', kind: 'fasting',
    });
  });

  it('re-propagates following days for a one-off off day and stacks with skips without double-counting', () => {
    const offDays = ['2026-11-29'];
    expect(resolveDay(d(2026, 11, 29), pplPlan, null, [], offDays)).toMatchObject({
      workout: null, gymTime: null, skipped: false, offDay: true, shift: 0,
    });
    expect(resolveDay(d(2026, 11, 30), pplPlan, null, [], offDays)).toMatchObject({
      workout: 'Push', skipped: false, offDay: false, shift: 1,
    });
    // Stacking a skip on Dec 1 after an off day on Nov 29 shifts Dec 2 by 2 days (Push -> Nov 30, Pull -> Dec 2)
    expect(resolveDay(d(2026, 12, 2), pplPlan, null, ['2026-12-01'], offDays)).toMatchObject({
      workout: 'Pull', skipped: false, offDay: false, shift: 2,
    });
    // Duplicate date across both lists is never double-counted
    expect(resolveDay(d(2026, 11, 30), pplPlan, null, ['2026-11-29'], ['2026-11-29'])).toMatchObject({
      workout: 'Push', shift: 1,
    });
  });
});
