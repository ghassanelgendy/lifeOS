import { useQuery } from '@tanstack/react-query';
import { format, min, parseISO, startOfYear, endOfYear, differenceInCalendarDays } from 'date-fns';
import { supabase } from '../lib/supabase';
import { useAuth } from './useAuth';
import { isPrayerStatusComplete } from '../lib/prayerStatus';

export interface YearlyWrapTaskListStat {
  name: string;
  color: string;
  count: number;
}

export interface YearlyWrapHabitStat {
  title: string;
  completions: number;
  icon?: string | null;
  color?: string | null;
}

export interface YearlyWrapPrayerBreakdownItem {
  prayed: number;
  on_time: number;
  late: number;
  missed: number;
}

export interface YearlyWrapExerciseStat {
  name: string;
  muscle_group: string;
  sets: number;
  max_weight_kg: number;
  volume_kg: number;
}

export interface YearlyWrapMuscleStat {
  muscle_group: string;
  sets: number;
}

export interface YearlyWrapData {
  year: number;
  date_range: {
    start: string;
    end: string;
    days_elapsed: number;
  };
  overview: {
    active_days: number;
    longest_active_streak: number;
    most_active_month: number | null;
    busiest_weekday: number | null;
    total_points_earned: number;
  };
  tasks: {
    completed_total: number;
    created_total: number;
    due_total: number;
    due_completed: number;
    adherence_pct: number;
    wont_do_count: number;
    focus_minutes: number;
    urgent_completed: number;
    high_priority_completed: number;
    busiest_month: number | null;
    best_day: { date: string; count: number } | null;
    top_lists: YearlyWrapTaskListStat[];
    monthly_counts: number[];
  };
  habits: {
    total_checkins: number;
    active_habits_count: number;
    avg_adherence_pct: number;
    perfect_days: number;
    best_habit: YearlyWrapHabitStat | null;
    top_habits: YearlyWrapHabitStat[];
    longest_streak: { days: number; habit_title: string | null };
    monthly_checkins: number[];
  };
  prayers: {
    total_prayed: number;
    on_time_count: number;
    late_count: number;
    missed_count: number;
    on_time_pct: number;
    completion_pct: number;
    perfect_days: number;
    longest_fajr_streak: number;
    longest_perfect_streak: number;
    by_prayer: Record<'Fajr' | 'Dhuhr' | 'Asr' | 'Maghrib' | 'Isha', YearlyWrapPrayerBreakdownItem>;
    qadaa_made_up: number;
    azkar_days: number;
    monthly_prayed: number[];
  };
  workouts: {
    workout_days: number;
    total_sets: number;
    total_reps: number;
    total_volume_kg: number;
    top_exercises: YearlyWrapExerciseStat[];
    top_muscle_groups: YearlyWrapMuscleStat[];
    heaviest_lift: { exercise_name: string; weight_kg: number; reps: number; date: string } | null;
    longest_weekly_streak: number;
    monthly_workouts: number[];
  };
  quran: {
    wird_days: number;
    longest_wird_streak: number;
    monthly_wird_days: number[];
    ayahs_memorized_in_year: number;
    surahs_touched: number;
    reviews_in_year: number;
    reading_khatmas_completed: number;
    memorization_khatmas_completed: number;
    total_reading_minutes: number;
    pages_per_day: number;
    estimated_pages_read_in_year: number;
  };
}

const PRAYER_NAMES = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const;
const QURAN_HABIT_RE = /(quran|khatm|hifdh|wird|قرآن|ختم|حفظ|تحفيظ|تسميع|تثبيت|تلاوة|قراءة|ورد)/i;

export function getAvailableWrapYears(now: Date = new Date()): number[] {
  const y = now.getFullYear();
  return [y, y - 1, y - 2];
}

function toIntArray12(val: unknown): number[] {
  const arr = Array.isArray(val) ? val : [];
  return Array.from({ length: 12 }, (_, i) => {
    const n = Number(arr[i] ?? 0);
    return Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0;
  });
}

function num(val: unknown, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

export function normalizeYearlyWrapData(raw: Record<string, unknown> | null | undefined, year: number): YearlyWrapData {
  const r = raw ?? {};
  const dr = (r.date_range ?? {}) as Record<string, unknown>;
  const ov = (r.overview ?? {}) as Record<string, unknown>;
  const t = (r.tasks ?? {}) as Record<string, unknown>;
  const h = (r.habits ?? {}) as Record<string, unknown>;
  const p = (r.prayers ?? {}) as Record<string, unknown>;
  const w = (r.workouts ?? {}) as Record<string, unknown>;
  const q = (r.quran ?? {}) as Record<string, unknown>;

  const byPrayerRaw = (p.by_prayer ?? {}) as Record<string, Record<string, unknown>>;
  const by_prayer = PRAYER_NAMES.reduce((acc, name) => {
    const item = byPrayerRaw[name] ?? {};
    acc[name] = {
      prayed: num(item.prayed),
      on_time: num(item.on_time),
      late: num(item.late),
      missed: num(item.missed),
    };
    return acc;
  }, {} as YearlyWrapData['prayers']['by_prayer']);

  const startStr = typeof dr.start === 'string' ? dr.start : `${year}-01-01`;
  const endStr = typeof dr.end === 'string' ? dr.end : `${year}-12-31`;

  return {
    year: num(r.year, year),
    date_range: {
      start: startStr,
      end: endStr,
      days_elapsed: num(dr.days_elapsed, 0),
    },
    overview: {
      active_days: num(ov.active_days),
      longest_active_streak: num(ov.longest_active_streak),
      most_active_month: ov.most_active_month != null ? num(ov.most_active_month) : null,
      busiest_weekday: ov.busiest_weekday != null ? num(ov.busiest_weekday) : null,
      total_points_earned: num(ov.total_points_earned),
    },
    tasks: {
      completed_total: num(t.completed_total),
      created_total: num(t.created_total),
      due_total: num(t.due_total),
      due_completed: num(t.due_completed),
      adherence_pct: num(t.adherence_pct),
      wont_do_count: num(t.wont_do_count),
      focus_minutes: num(t.focus_minutes),
      urgent_completed: num(t.urgent_completed),
      high_priority_completed: num(t.high_priority_completed),
      busiest_month: t.busiest_month != null ? num(t.busiest_month) : null,
      best_day: t.best_day && typeof t.best_day === 'object'
        ? {
            date: String((t.best_day as Record<string, unknown>).date ?? ''),
            count: num((t.best_day as Record<string, unknown>).count),
          }
        : null,
      top_lists: Array.isArray(t.top_lists)
        ? t.top_lists.map((l: Record<string, unknown>) => ({
            name: String(l.name ?? 'Inbox'),
            color: String(l.color ?? '#3b82f6'),
            count: num(l.count),
          }))
        : [],
      monthly_counts: toIntArray12(t.monthly_counts),
    },
    habits: {
      total_checkins: num(h.total_checkins),
      active_habits_count: num(h.active_habits_count),
      avg_adherence_pct: num(h.avg_adherence_pct),
      perfect_days: num(h.perfect_days),
      best_habit: h.best_habit && typeof h.best_habit === 'object'
        ? {
            title: String((h.best_habit as Record<string, unknown>).title ?? ''),
            completions: num((h.best_habit as Record<string, unknown>).completions),
            icon: ((h.best_habit as Record<string, unknown>).icon as string | null | undefined) ?? null,
            color: ((h.best_habit as Record<string, unknown>).color as string | null | undefined) ?? null,
          }
        : null,
      top_habits: Array.isArray(h.top_habits)
        ? h.top_habits.map((hb: Record<string, unknown>) => ({
            title: String(hb.title ?? ''),
            completions: num(hb.completions),
            icon: (hb.icon as string | null | undefined) ?? null,
            color: (hb.color as string | null | undefined) ?? null,
          }))
        : [],
      longest_streak: h.longest_streak && typeof h.longest_streak === 'object'
        ? {
            days: num((h.longest_streak as Record<string, unknown>).days),
            habit_title: ((h.longest_streak as Record<string, unknown>).habit_title as string | null) ?? null,
          }
        : { days: 0, habit_title: null },
      monthly_checkins: toIntArray12(h.monthly_checkins),
    },
    prayers: {
      total_prayed: num(p.total_prayed),
      on_time_count: num(p.on_time_count),
      late_count: num(p.late_count),
      missed_count: num(p.missed_count),
      on_time_pct: num(p.on_time_pct),
      completion_pct: num(p.completion_pct),
      perfect_days: num(p.perfect_days),
      longest_fajr_streak: num(p.longest_fajr_streak),
      longest_perfect_streak: num(p.longest_perfect_streak),
      by_prayer,
      qadaa_made_up: num(p.qadaa_made_up),
      azkar_days: num(p.azkar_days),
      monthly_prayed: toIntArray12(p.monthly_prayed),
    },
    workouts: {
      workout_days: num(w.workout_days),
      total_sets: num(w.total_sets),
      total_reps: num(w.total_reps),
      total_volume_kg: num(w.total_volume_kg),
      top_exercises: Array.isArray(w.top_exercises)
        ? w.top_exercises.map((ex: Record<string, unknown>) => ({
            name: String(ex.name ?? 'Exercise'),
            muscle_group: String(ex.muscle_group ?? 'Other'),
            sets: num(ex.sets),
            max_weight_kg: num(ex.max_weight_kg),
            volume_kg: num(ex.volume_kg),
          }))
        : [],
      top_muscle_groups: Array.isArray(w.top_muscle_groups)
        ? w.top_muscle_groups.map((mg: Record<string, unknown>) => ({
            muscle_group: String(mg.muscle_group ?? 'Other'),
            sets: num(mg.sets),
          }))
        : [],
      heaviest_lift: w.heaviest_lift && typeof w.heaviest_lift === 'object'
        ? {
            exercise_name: String((w.heaviest_lift as Record<string, unknown>).exercise_name ?? ''),
            weight_kg: num((w.heaviest_lift as Record<string, unknown>).weight_kg),
            reps: num((w.heaviest_lift as Record<string, unknown>).reps),
            date: String((w.heaviest_lift as Record<string, unknown>).date ?? ''),
          }
        : null,
      longest_weekly_streak: num(w.longest_weekly_streak),
      monthly_workouts: toIntArray12(w.monthly_workouts),
    },
    quran: {
      wird_days: num(q.wird_days),
      longest_wird_streak: num(q.longest_wird_streak),
      monthly_wird_days: toIntArray12(q.monthly_wird_days),
      ayahs_memorized_in_year: num(q.ayahs_memorized_in_year),
      surahs_touched: num(q.surahs_touched),
      reviews_in_year: num(q.reviews_in_year),
      reading_khatmas_completed: num(q.reading_khatmas_completed),
      memorization_khatmas_completed: num(q.memorization_khatmas_completed),
      total_reading_minutes: num(q.total_reading_minutes),
      pages_per_day: num(q.pages_per_day),
      estimated_pages_read_in_year: num(q.estimated_pages_read_in_year),
    },
  };
}

function longestConsecutiveDateStreak(sortedIsoDates: string[]): number {
  if (sortedIsoDates.length === 0) return 0;
  let best = 1;
  let cur = 1;
  for (let i = 1; i < sortedIsoDates.length; i++) {
    const diff = differenceInCalendarDays(parseISO(sortedIsoDates[i]), parseISO(sortedIsoDates[i - 1]));
    if (diff === 1) {
      cur++;
      if (cur > best) best = cur;
    } else if (diff > 1) {
      cur = 1;
    }
  }
  return best;
}

function monthIndexFromIso(iso: string): number {
  const m = Number(iso.slice(5, 7));
  return m >= 1 && m <= 12 ? m - 1 : 0;
}

/** Fallback aggregation when `analytics_yearly_wrap` RPC has not yet been deployed to the database. */
async function fetchYearlyWrapFallback(userId: string, year: number): Promise<YearlyWrapData> {
  const start = startOfYear(new Date(year, 0, 1));
  const today = new Date();
  const end = year === today.getFullYear() ? min([today, endOfYear(start)]) : endOfYear(start);
  const startIso = format(start, 'yyyy-MM-dd');
  const endIso = format(end, 'yyyy-MM-dd');
  const daysElapsed = end < start ? 0 : differenceInCalendarDays(end, start) + 1;

  const [
    dailyTasksRes,
    dailyHabitsRes,
    habitsRes,
    prayerHabitsRes,
    prayerLogsRes,
    setLogsRes,
    exercisesRes,
    qadaaRes,
    khatmahRes,
    hifdhRes,
  ] = await Promise.all([
    supabase
      .from('analytics_daily_tasks')
      .select('date, completed_count, due_count, due_completed_count, adherence_pct, focus_time_seconds, urgent_completed_count')
      .eq('user_id', userId)
      .gte('date', startIso)
      .lte('date', endIso),
    supabase
      .from('analytics_daily_habits')
      .select('date, completed_count, logs_count, adherence_pct')
      .eq('user_id', userId)
      .gte('date', startIso)
      .lte('date', endIso),
    supabase
      .from('habits')
      .select('id, title, icon, color, is_archived')
      .eq('user_id', userId),
    supabase
      .from('prayer_habits')
      .select('id, prayer_name, habit_id')
      .eq('user_id', userId),
    supabase
      .from('prayer_logs')
      .select('date, status, prayer_habit_id')
      .eq('user_id', userId)
      .gte('date', startIso)
      .lte('date', endIso)
      .limit(2000),
    supabase
      .from('set_logs')
      .select('date, exercise_id, reps, weight_kg')
      .eq('user_id', userId)
      .gte('date', startIso)
      .lte('date', endIso)
      .limit(2000),
    supabase
      .from('exercises')
      .select('id, name, muscle_group')
      .eq('user_id', userId),
    supabase
      .from('qadaa_logs')
      .select('fajr_count, dhuhr_count, asr_count, maghrib_count, isha_count, witr_count')
      .eq('user_id', userId)
      .gte('date', startIso)
      .lte('date', endIso),
    supabase
      .from('quran_khatmah_plans')
      .select('pages_per_day, reading_pages_per_day, total_reading_seconds, reading_khatmas_completed, memorization_khatmas_completed')
      .eq('user_id', userId)
      .maybeSingle(),
    supabase
      .from('quran_hifdh_records')
      .select('surah_number, ayah_start, ayah_end, status, last_reviewed_at, updated_at, created_at')
      .eq('user_id', userId),
  ]);

  const dailyTasks = dailyTasksRes.data ?? [];
  const dailyHabits = dailyHabitsRes.data ?? [];
  const habitsList = habitsRes.data ?? [];
  const prayerHabits = prayerHabitsRes.data ?? [];
  const prayerLogs = prayerLogsRes.data ?? [];
  const setLogs = setLogsRes.data ?? [];
  const exercisesList = exercisesRes.data ?? [];
  const qadaaRows = qadaaRes.data ?? [];
  const khatmah = khatmahRes.data;
  const hifdhRows = hifdhRes.data ?? [];

  const taskMonthly = new Array(12).fill(0);
  let completedTotal = 0;
  let dueTotal = 0;
  let dueCompleted = 0;
  let focusSeconds = 0;
  let urgentCompleted = 0;
  let bestDay: { date: string; count: number } | null = null;
  const adherenceDays: number[] = [];
  const activeDates = new Set<string>();

  for (const row of dailyTasks) {
    const cnt = num(row.completed_count);
    completedTotal += cnt;
    dueTotal += num(row.due_count);
    dueCompleted += num(row.due_completed_count);
    focusSeconds += num(row.focus_time_seconds);
    urgentCompleted += num(row.urgent_completed_count);
    if (num(row.due_count) > 0) adherenceDays.push(num(row.adherence_pct));
    if (cnt > 0 && row.date) {
      activeDates.add(row.date);
      taskMonthly[monthIndexFromIso(row.date)] += cnt;
      if (!bestDay || cnt > bestDay.count) bestDay = { date: row.date, count: cnt };
    }
  }

  const habitMonthly = new Array(12).fill(0);
  let habitCheckins = 0;
  let habitPerfectDays = 0;
  const habitAdherenceVals: number[] = [];
  for (const row of dailyHabits) {
    const cnt = num(row.completed_count);
    habitCheckins += cnt;
    habitAdherenceVals.push(num(row.adherence_pct));
    if (num(row.adherence_pct) >= 100 && num(row.logs_count) > 0) habitPerfectDays++;
    if (cnt > 0 && row.date) {
      activeDates.add(row.date);
      habitMonthly[monthIndexFromIso(row.date)] += cnt;
    }
  }

  const prayerNameByHabitId = new Map(prayerHabits.map((ph) => [ph.id, ph.prayer_name as typeof PRAYER_NAMES[number]]));
  const prayerMonthly = new Array(12).fill(0);
  const byPrayer: YearlyWrapData['prayers']['by_prayer'] = {
    Fajr: { prayed: 0, on_time: 0, late: 0, missed: 0 },
    Dhuhr: { prayed: 0, on_time: 0, late: 0, missed: 0 },
    Asr: { prayed: 0, on_time: 0, late: 0, missed: 0 },
    Maghrib: { prayed: 0, on_time: 0, late: 0, missed: 0 },
    Isha: { prayed: 0, on_time: 0, late: 0, missed: 0 },
  };
  const prayerCountByDate = new Map<string, number>();
  const fajrDates = new Set<string>();
  let totalPrayed = 0;
  let onTimeCount = 0;
  let lateCount = 0;
  let missedCount = 0;

  for (const row of prayerLogs) {
    const pname = prayerNameByHabitId.get(row.prayer_habit_id);
    if (!pname) continue;
    const status = String(row.status);
    if (isPrayerStatusComplete(status as Parameters<typeof isPrayerStatusComplete>[0])) {
      totalPrayed++;
      byPrayer[pname].prayed++;
      if (status === 'Prayed') {
        onTimeCount++;
        byPrayer[pname].on_time++;
      } else {
        lateCount++;
        byPrayer[pname].late++;
      }
      if (row.date) {
        activeDates.add(row.date);
        prayerMonthly[monthIndexFromIso(row.date)]++;
        prayerCountByDate.set(row.date, (prayerCountByDate.get(row.date) ?? 0) + 1);
        if (pname === 'Fajr') fajrDates.add(row.date);
      }
    } else {
      missedCount++;
      byPrayer[pname].missed++;
    }
  }

  const perfectPrayerDates = [...prayerCountByDate.entries()]
    .filter(([, cnt]) => cnt >= 5)
    .map(([d]) => d)
    .sort();

  const exerciseById = new Map(exercisesList.map((e) => [e.id, e]));
  const workoutDates = new Set<string>();
  const workoutMonthlyDates = Array.from({ length: 12 }, () => new Set<string>());
  const exAgg = new Map<string, YearlyWrapExerciseStat>();
  const muscleAgg = new Map<string, number>();
  let totalSets = 0;
  let totalReps = 0;
  let totalVolumeKg = 0;
  let heaviestLift: YearlyWrapData['workouts']['heaviest_lift'] = null;

  for (const row of setLogs) {
    const reps = num(row.reps);
    const weight = num(row.weight_kg);
    const ex = exerciseById.get(row.exercise_id);
    const exName = ex?.name ?? 'Exercise';
    const muscle = ex?.muscle_group ?? 'Other';

    totalSets++;
    totalReps += reps;
    totalVolumeKg += Math.round(reps * weight);
    if (row.date) {
      workoutDates.add(row.date);
      activeDates.add(row.date);
      workoutMonthlyDates[monthIndexFromIso(row.date)].add(row.date);
    }

    const curEx = exAgg.get(exName) ?? { name: exName, muscle_group: muscle, sets: 0, max_weight_kg: 0, volume_kg: 0 };
    curEx.sets++;
    if (weight > curEx.max_weight_kg) curEx.max_weight_kg = weight;
    curEx.volume_kg += Math.round(reps * weight);
    exAgg.set(exName, curEx);
    muscleAgg.set(muscle, (muscleAgg.get(muscle) ?? 0) + 1);

    if (weight > 0 && (!heaviestLift || weight > heaviestLift.weight_kg)) {
      heaviestLift = { exercise_name: exName, weight_kg: weight, reps, date: row.date };
    }
  }

  const quranHabitIds = habitsList
    .filter((hb) => QURAN_HABIT_RE.test(hb.title ?? ''))
    .map((hb) => hb.id);
  let wirdDates: string[] = [];
  if (quranHabitIds.length > 0) {
    const { data: qLogs } = await supabase
      .from('habit_logs')
      .select('date')
      .eq('user_id', userId)
      .eq('completed', true)
      .in('habit_id', quranHabitIds)
      .gte('date', startIso)
      .lte('date', endIso);
    wirdDates = [...new Set((qLogs ?? []).map((r) => String(r.date)))].sort();
  }
  const quranMonthly = new Array(12).fill(0);
  for (const d of wirdDates) quranMonthly[monthIndexFromIso(d)]++;

  const hifdhInYear = hifdhRows.filter((row) => {
    const ts = String(row.last_reviewed_at ?? row.updated_at ?? row.created_at ?? '').slice(0, 10);
    return ts >= startIso && ts <= endIso;
  });
  const ayahsMemorized = hifdhInYear
    .filter((r) => r.status === 'memorized' || r.status === 'reviewing')
    .reduce((s, r) => s + Math.max(0, num(r.ayah_end) - num(r.ayah_start) + 1), 0);
  const surahsTouched = new Set(hifdhInYear.filter((r) => r.status !== 'not_started').map((r) => r.surah_number)).size;
  const ppd = num(khatmah?.reading_pages_per_day ?? khatmah?.pages_per_day);

  const sortedActive = [...activeDates].sort();
  const nonPrayerActiveCount = habitsList.filter(
    (hb) => !hb.is_archived && !prayerHabits.some((ph) => ph.habit_id === hb.id),
  ).length;
  const qadaaMadeUp = qadaaRows.reduce(
    (sum, r) =>
      sum + num(r.fajr_count) + num(r.dhuhr_count) + num(r.asr_count) + num(r.maghrib_count) + num(r.isha_count) + num(r.witr_count),
    0,
  );

  const busiestMonthIdx = taskMonthly.reduce((best, val, idx, arr) => (val > arr[best] ? idx : best), 0);

  return normalizeYearlyWrapData(
    {
      year,
      date_range: { start: startIso, end: endIso, days_elapsed: daysElapsed },
      overview: {
        active_days: sortedActive.length,
        longest_active_streak: longestConsecutiveDateStreak(sortedActive),
        most_active_month: sortedActive.length > 0 ? monthIndexFromIso(sortedActive[0]) + 1 : null,
        busiest_weekday: null,
        total_points_earned: 0,
      },
      tasks: {
        completed_total: completedTotal,
        created_total: completedTotal,
        due_total: dueTotal,
        due_completed: dueCompleted,
        adherence_pct: adherenceDays.length > 0 ? Math.round(adherenceDays.reduce((a, b) => a + b, 0) / adherenceDays.length) : 0,
        wont_do_count: 0,
        focus_minutes: Math.round(focusSeconds / 60),
        urgent_completed: urgentCompleted,
        high_priority_completed: 0,
        busiest_month: taskMonthly[busiestMonthIdx] > 0 ? busiestMonthIdx + 1 : null,
        best_day: bestDay,
        top_lists: [],
        monthly_counts: taskMonthly,
      },
      habits: {
        total_checkins: habitCheckins,
        active_habits_count: nonPrayerActiveCount,
        avg_adherence_pct: habitAdherenceVals.length > 0 ? Math.round(habitAdherenceVals.reduce((a, b) => a + b, 0) / habitAdherenceVals.length) : 0,
        perfect_days: habitPerfectDays,
        best_habit: null,
        top_habits: [],
        longest_streak: { days: 0, habit_title: null },
        monthly_checkins: habitMonthly,
      },
      prayers: {
        total_prayed: totalPrayed,
        on_time_count: onTimeCount,
        late_count: lateCount,
        missed_count: missedCount,
        on_time_pct: totalPrayed > 0 ? Math.round((onTimeCount * 100) / totalPrayed) : 0,
        completion_pct: totalPrayed + missedCount > 0 ? Math.round((totalPrayed * 100) / (totalPrayed + missedCount)) : 0,
        perfect_days: perfectPrayerDates.length,
        longest_fajr_streak: longestConsecutiveDateStreak([...fajrDates].sort()),
        longest_perfect_streak: longestConsecutiveDateStreak(perfectPrayerDates),
        by_prayer: byPrayer,
        qadaa_made_up: qadaaMadeUp,
        azkar_days: 0,
        monthly_prayed: prayerMonthly,
      },
      workouts: {
        workout_days: workoutDates.size,
        total_sets: totalSets,
        total_reps: totalReps,
        total_volume_kg: totalVolumeKg,
        top_exercises: [...exAgg.values()].sort((a, b) => b.sets - a.sets).slice(0, 5),
        top_muscle_groups: [...muscleAgg.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([muscle_group, sets]) => ({ muscle_group, sets })),
        heaviest_lift: heaviestLift,
        longest_weekly_streak: 0,
        monthly_workouts: workoutMonthlyDates.map((s) => s.size),
      },
      quran: {
        wird_days: wirdDates.length,
        longest_wird_streak: longestConsecutiveDateStreak(wirdDates),
        monthly_wird_days: quranMonthly,
        ayahs_memorized_in_year: ayahsMemorized,
        surahs_touched: surahsTouched,
        reviews_in_year: hifdhInYear.filter((r) => r.last_reviewed_at).length,
        reading_khatmas_completed: num(khatmah?.reading_khatmas_completed),
        memorization_khatmas_completed: num(khatmah?.memorization_khatmas_completed),
        total_reading_minutes: Math.round(num(khatmah?.total_reading_seconds) / 60),
        pages_per_day: ppd,
        estimated_pages_read_in_year: wirdDates.length * ppd,
      },
    },
    year,
  );
}

export function useYearlyWrap(year: number) {
  const { user } = useAuth();
  const currentYear = new Date().getFullYear();

  return useQuery<YearlyWrapData>({
    queryKey: ['analytics', 'yearly-wrap', user?.id, year],
    enabled: !!user?.id && year >= 2020 && year <= currentYear + 1,
    staleTime: year < currentYear ? 24 * 60 * 60 * 1000 : 30 * 60 * 1000,
    queryFn: async () => {
      if (!user?.id) return normalizeYearlyWrapData(null, year);
      const { data, error } = await supabase.rpc('analytics_yearly_wrap', { target_year: year });
      if (!error && data && typeof data === 'object') {
        return normalizeYearlyWrapData(data as Record<string, unknown>, year);
      }
      const code = (error as { code?: string; message?: string } | null)?.code;
      const msg = (error as { message?: string } | null)?.message ?? '';
      if (code === '42883' || code === 'PGRST202' || msg.includes('analytics_yearly_wrap')) {
        return fetchYearlyWrapFallback(user.id, year);
      }
      throw error;
    },
  });
}
