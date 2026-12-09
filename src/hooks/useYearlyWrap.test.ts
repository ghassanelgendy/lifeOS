import { describe, expect, it } from 'vitest';
import { getAvailableWrapYears, normalizeYearlyWrapData } from './useYearlyWrap';
import { getDefaultWrapYear, getYearlyWrapKey, isYearlyWrapWindow } from '../lib/wrapHelpers';

describe('useYearlyWrap & wrapHelpers', () => {
  it('normalizes empty or partial RPC payloads without NaN or undefined arrays', () => {
    const data = normalizeYearlyWrapData({}, 2026);
    expect(data.year).toBe(2026);
    expect(data.overview.active_days).toBe(0);
    expect(data.tasks.monthly_counts).toHaveLength(12);
    expect(data.habits.monthly_checkins).toHaveLength(12);
    expect(data.prayers.monthly_prayed).toHaveLength(12);
    expect(data.workouts.monthly_workouts).toHaveLength(12);
    expect(data.quran.monthly_wird_days).toHaveLength(12);
    expect(data.prayers.by_prayer.Fajr.prayed).toBe(0);
    expect(data.prayers.on_time_pct).toBe(0);
  });

  it('preserves full multi-domain RPC metrics cleanly', () => {
    const data = normalizeYearlyWrapData(
      {
        year: 2026,
        overview: { active_days: 240, longest_active_streak: 42, most_active_month: 11, busiest_weekday: 2, total_points_earned: 8500 },
        tasks: { completed_total: 410, adherence_pct: 84, focus_minutes: 1800, monthly_counts: [10, 20, 30] },
        habits: { total_checkins: 920, avg_adherence_pct: 79, perfect_days: 65, best_habit: { title: 'Morning Walk', completions: 210 } },
        prayers: { total_prayed: 1420, on_time_pct: 88, perfect_days: 195, longest_fajr_streak: 34, qadaa_made_up: 18, azkar_days: 150 },
        workouts: { workout_days: 140, total_sets: 1850, total_volume_kg: 124500, heaviest_lift: { exercise_name: 'Deadlift', weight_kg: 180, reps: 3, date: '2026-10-12' } },
        quran: { wird_days: 215, longest_wird_streak: 50, ayahs_memorized_in_year: 320, surahs_touched: 14, estimated_pages_read_in_year: 430 },
      },
      2026,
    );

    expect(data.tasks.completed_total).toBe(410);
    expect(data.tasks.monthly_counts.slice(0, 4)).toEqual([10, 20, 30, 0]);
    expect(data.habits.best_habit?.title).toBe('Morning Walk');
    expect(data.prayers.longest_fajr_streak).toBe(34);
    expect(data.workouts.heaviest_lift?.weight_kg).toBe(180);
    expect(data.quran.estimated_pages_read_in_year).toBe(430);
  });

  it('computes yearly wrap windows and keys accurately', () => {
    expect(getYearlyWrapKey(2026)).toBe('yearly-2026');
    expect(isYearlyWrapWindow(new Date(2026, 11, 20))).toBe(2026);
    expect(isYearlyWrapWindow(new Date(2027, 0, 5))).toBe(2026);
    expect(isYearlyWrapWindow(new Date(2026, 6, 15))).toBeNull();
    expect(getDefaultWrapYear(new Date(2027, 0, 5))).toBe(2026);
    expect(getAvailableWrapYears(new Date(2026, 11, 9))).toEqual([2026, 2025, 2024]);
  });
});
