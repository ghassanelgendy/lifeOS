import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { YearlyWrapData } from '../../hooks/useYearlyWrap';
import { YearlyWrap } from './YearlyWrap';

const sampleData: YearlyWrapData = {
  year: 2026,
  date_range: { start: '2026-01-01', end: '2026-12-09', days_elapsed: 343 },
  overview: {
    active_days: 220,
    longest_active_streak: 31,
    most_active_month: 11,
    busiest_weekday: 3,
    total_points_earned: 6200,
  },
  tasks: {
    completed_total: 350,
    created_total: 400,
    due_total: 250,
    due_completed: 210,
    adherence_pct: 84,
    wont_do_count: 12,
    focus_minutes: 1200,
    urgent_completed: 45,
    high_priority_completed: 90,
    busiest_month: 11,
    best_day: { date: '2026-11-12', count: 14 },
    top_lists: [{ name: 'Work', color: '#3b82f6', count: 180 }],
    monthly_counts: [20, 25, 30, 28, 35, 30, 25, 22, 30, 40, 45, 20],
  },
  habits: {
    total_checkins: 810,
    active_habits_count: 6,
    avg_adherence_pct: 78,
    perfect_days: 54,
    best_habit: { title: 'Morning Walk', completions: 190 },
    top_habits: [{ title: 'Morning Walk', completions: 190 }],
    longest_streak: { days: 28, habit_title: 'Morning Walk' },
    monthly_checkins: [60, 65, 70, 68, 72, 65, 60, 70, 72, 75, 78, 55],
  },
  prayers: {
    total_prayed: 1380,
    on_time_count: 1180,
    late_count: 200,
    missed_count: 45,
    on_time_pct: 86,
    completion_pct: 97,
    perfect_days: 205,
    longest_fajr_streak: 27,
    longest_perfect_streak: 19,
    by_prayer: {
      Fajr: { prayed: 260, on_time: 210, late: 50, missed: 15 },
      Dhuhr: { prayed: 280, on_time: 245, late: 35, missed: 8 },
      Asr: { prayed: 280, on_time: 240, late: 40, missed: 8 },
      Maghrib: { prayed: 285, on_time: 255, late: 30, missed: 6 },
      Isha: { prayed: 275, on_time: 230, late: 45, missed: 8 },
    },
    qadaa_made_up: 14,
    azkar_days: 142,
    monthly_prayed: [110, 112, 115, 118, 120, 115, 118, 116, 115, 120, 121, 100],
  },
  workouts: {
    workout_days: 132,
    total_sets: 1740,
    total_reps: 16200,
    total_volume_kg: 98500,
    top_exercises: [{ name: 'Incline Dumbbell Press', muscle_group: 'Upper chest', sets: 210, max_weight_kg: 40, volume_kg: 18400 }],
    top_muscle_groups: [{ muscle_group: 'Chest', sets: 420 }],
    heaviest_lift: { exercise_name: 'Barbell Squat', weight_kg: 140, reps: 5, date: '2026-10-08' },
    longest_weekly_streak: 16,
    monthly_workouts: [10, 11, 12, 11, 12, 10, 11, 10, 12, 12, 13, 8],
  },
  quran: {
    wird_days: 195,
    longest_wird_streak: 41,
    monthly_wird_days: [15, 16, 18, 15, 17, 16, 15, 16, 17, 18, 19, 13],
    ayahs_memorized_in_year: 240,
    surahs_touched: 11,
    reviews_in_year: 48,
    reading_khatmas_completed: 2,
    memorization_khatmas_completed: 0,
    total_reading_minutes: 960,
    pages_per_day: 2,
    estimated_pages_read_in_year: 390,
  },
};

const mockUseYearlyWrap = vi.fn();

vi.mock('../../hooks/useYearlyWrap', () => ({
  getAvailableWrapYears: () => [2026, 2025, 2024],
  useYearlyWrap: (year: number) => mockUseYearlyWrap(year),
}));

vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  BarChart: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CartesianGrid: () => null,
  XAxis: () => null,
  YAxis: () => null,
  Tooltip: () => null,
  Bar: () => null,
}));

describe('YearlyWrap component', () => {
  beforeEach(() => {
    mockUseYearlyWrap.mockReturnValue({
      data: sampleData,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });
  });

  it('walks through all 7 slides across overview, tasks, habits, prayers, workouts, quran, and summary', () => {
    render(<YearlyWrap year={2026} onYearChange={vi.fn()} onClose={vi.fn()} />);

    expect(screen.getByText('Your 2026 in Review')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Tasks')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Habits')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Prayers & Dhikr')).toBeTruthy();
    expect(screen.getByText('Fajr')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Workouts')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Quran')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Your year at a glance')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Share' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Download Poster' })).toBeTruthy();
  });

  it('switches to full Overview mode and allows switching wrap year', () => {
    const onYearChange = vi.fn();
    render(<YearlyWrap year={2026} onYearChange={onYearChange} onClose={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Overview' }));
    expect(screen.getByText('2026 Yearly Summary')).toBeTruthy();
    expect(screen.getByText('Monthly Activity Across Domains')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Select wrap year'), { target: { value: '2025' } });
    expect(onYearChange).toHaveBeenCalledWith(2025);
  });
});
