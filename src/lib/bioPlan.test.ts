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
