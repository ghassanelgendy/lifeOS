-- Yearly Wrap aggregation RPC across Tasks, Habits, Prayers, Workouts, and Quran.
-- Single low-egress round-trip returning compact JSON for a calendar year.

CREATE OR REPLACE FUNCTION public.analytics_yearly_wrap(target_year integer)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_start date := make_date(target_year, 1, 1);
  v_end date := least(make_date(target_year, 12, 31), current_date);
  v_start_ts timestamptz := (make_date(target_year, 1, 1))::timestamptz;
  v_end_ts timestamptz := (least(make_date(target_year, 12, 31), current_date) + 1)::timestamptz;
  v_days_elapsed integer;

  v_overview jsonb;
  v_tasks jsonb;
  v_habits jsonb;
  v_prayers jsonb;
  v_workouts jsonb;
  v_quran jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF v_end < v_start THEN
    v_days_elapsed := 0;
  ELSE
    v_days_elapsed := (v_end - v_start) + 1;
  END IF;

  -- -------------------------------------------------------------------------
  -- 1. TASKS
  -- -------------------------------------------------------------------------
  WITH completed_tasks AS (
    SELECT
      id,
      coalesce(completed_at::date, due_date::date, created_at::date) AS d,
      priority,
      list_id,
      coalesce(focus_time_seconds, 0) AS focus_time_seconds,
      coalesce(is_urgent, false) AS is_urgent,
      coalesce(is_flagged, false) AS is_flagged,
      coalesce(is_wont_do, false) AS is_wont_do
    FROM public.tasks
    WHERE user_id = v_uid
      AND is_completed = true
      AND coalesce(completed_at, updated_at, created_at) >= v_start_ts
      AND coalesce(completed_at, updated_at, created_at) < v_end_ts
  ),
  real_completed AS (
    SELECT * FROM completed_tasks WHERE NOT is_wont_do
  ),
  created_cnt AS (
    SELECT count(*)::int AS cnt
    FROM public.tasks
    WHERE user_id = v_uid
      AND created_at >= v_start_ts
      AND created_at < v_end_ts
  ),
  daily_agg AS (
    SELECT
      coalesce(sum(due_count), 0)::int AS due_total,
      coalesce(sum(due_completed_count), 0)::int AS due_completed,
      coalesce(round(avg(adherence_pct) FILTER (WHERE due_count > 0)), 0)::int AS adherence_pct
    FROM public.analytics_daily_tasks
    WHERE user_id = v_uid
      AND date >= v_start
      AND date <= v_end
  ),
  by_month AS (
    SELECT
      m.m,
      coalesce(count(rc.id), 0)::int AS cnt
    FROM generate_series(1, 12) AS m(m)
    LEFT JOIN real_completed rc ON extract(month FROM rc.d)::int = m.m
    GROUP BY m.m
    ORDER BY m.m
  ),
  best_day_row AS (
    SELECT d, count(*)::int AS cnt
    FROM real_completed
    GROUP BY d
    ORDER BY cnt DESC, d DESC
    LIMIT 1
  ),
  busiest_month_row AS (
    SELECT m AS month_num
    FROM by_month
    WHERE cnt > 0
    ORDER BY cnt DESC, m ASC
    LIMIT 1
  ),
  top_lists_agg AS (
    SELECT
      coalesce(tl.name, 'Inbox') AS name,
      coalesce(tl.color, '#3b82f6') AS color,
      count(*)::int AS cnt
    FROM real_completed rc
    LEFT JOIN public.task_lists tl ON tl.id = rc.list_id AND tl.user_id = v_uid
    GROUP BY coalesce(tl.name, 'Inbox'), coalesce(tl.color, '#3b82f6')
    ORDER BY cnt DESC, name ASC
    LIMIT 3
  )
  SELECT jsonb_build_object(
    'completed_total', (SELECT count(*)::int FROM real_completed),
    'created_total', (SELECT cnt FROM created_cnt),
    'due_total', (SELECT due_total FROM daily_agg),
    'due_completed', (SELECT due_completed FROM daily_agg),
    'adherence_pct', (SELECT adherence_pct FROM daily_agg),
    'wont_do_count', (SELECT count(*)::int FROM completed_tasks WHERE is_wont_do),
    'focus_minutes', (SELECT coalesce(round(sum(focus_time_seconds) / 60.0), 0)::int FROM real_completed),
    'urgent_completed', (SELECT count(*)::int FROM real_completed WHERE is_urgent),
    'high_priority_completed', (SELECT count(*)::int FROM real_completed WHERE priority = 'high'),
    'busiest_month', (SELECT month_num FROM busiest_month_row),
    'best_day', (
      SELECT CASE WHEN d IS NULL THEN NULL ELSE jsonb_build_object('date', to_char(d, 'YYYY-MM-DD'), 'count', cnt) END
      FROM best_day_row
    ),
    'top_lists', coalesce((SELECT jsonb_agg(jsonb_build_object('name', name, 'color', color, 'count', cnt)) FROM top_lists_agg), '[]'::jsonb),
    'monthly_counts', coalesce((SELECT jsonb_agg(cnt ORDER BY m) FROM by_month), '[]'::jsonb)
  ) INTO v_tasks;

  -- -------------------------------------------------------------------------
  -- 2. HABITS (excluding prayer-linked habits)
  -- -------------------------------------------------------------------------
  WITH prayer_habit_ids AS (
    SELECT habit_id FROM public.prayer_habits WHERE user_id = v_uid AND habit_id IS NOT NULL
  ),
  non_prayer_logs AS (
    SELECT hl.habit_id, hl.date
    FROM public.habit_logs hl
    JOIN public.habits h ON h.id = hl.habit_id
    WHERE hl.user_id = v_uid
      AND hl.completed = true
      AND hl.date >= v_start
      AND hl.date <= v_end
      AND h.user_id = v_uid
      AND NOT EXISTS (SELECT 1 FROM prayer_habit_ids ph WHERE ph.habit_id = hl.habit_id)
  ),
  active_habits AS (
    SELECT id, title, icon, color
    FROM public.habits
    WHERE user_id = v_uid
      AND is_archived = false
      AND NOT EXISTS (SELECT 1 FROM prayer_habit_ids ph WHERE ph.habit_id = id)
  ),
  habit_counts AS (
    SELECT
      h.id,
      h.title,
      h.icon,
      h.color,
      count(npl.date)::int AS completions
    FROM non_prayer_logs npl
    JOIN public.habits h ON h.id = npl.habit_id
    GROUP BY h.id, h.title, h.icon, h.color
    ORDER BY completions DESC, h.title ASC
  ),
  habit_streaks AS (
    SELECT
      hc.title,
      npl.date,
      npl.date - (row_number() OVER (PARTITION BY npl.habit_id ORDER BY npl.date))::int AS grp
    FROM (SELECT DISTINCT habit_id, date FROM non_prayer_logs) npl
    JOIN public.habits hc ON hc.id = npl.habit_id
  ),
  longest_streak_row AS (
    SELECT title, count(*)::int AS days
    FROM habit_streaks
    GROUP BY title, grp
    ORDER BY days DESC, title ASC
    LIMIT 1
  ),
  daily_adh AS (
    SELECT
      coalesce(round(avg(adherence_pct)), 0)::int AS avg_adherence_pct,
      count(*) FILTER (WHERE adherence_pct >= 100 AND logs_count > 0)::int AS perfect_days
    FROM public.analytics_daily_habits
    WHERE user_id = v_uid
      AND date >= v_start
      AND date <= v_end
  ),
  by_month AS (
    SELECT
      m.m,
      coalesce(count(npl.date), 0)::int AS cnt
    FROM generate_series(1, 12) AS m(m)
    LEFT JOIN non_prayer_logs npl ON extract(month FROM npl.date)::int = m.m
    GROUP BY m.m
    ORDER BY m.m
  )
  SELECT jsonb_build_object(
    'total_checkins', (SELECT count(*)::int FROM non_prayer_logs),
    'active_habits_count', (SELECT count(*)::int FROM active_habits),
    'avg_adherence_pct', (SELECT avg_adherence_pct FROM daily_adh),
    'perfect_days', (SELECT perfect_days FROM daily_adh),
    'best_habit', (
      SELECT CASE WHEN id IS NULL THEN NULL ELSE jsonb_build_object('title', title, 'completions', completions, 'icon', icon, 'color', color) END
      FROM habit_counts
      LIMIT 1
    ),
    'top_habits', coalesce((
      SELECT jsonb_agg(jsonb_build_object('title', title, 'completions', completions, 'icon', icon, 'color', color))
      FROM (SELECT * FROM habit_counts LIMIT 5) t
    ), '[]'::jsonb),
    'longest_streak', (
      SELECT CASE WHEN title IS NULL THEN jsonb_build_object('days', 0, 'habit_title', null) ELSE jsonb_build_object('days', days, 'habit_title', title) END
      FROM longest_streak_row
    ),
    'monthly_checkins', coalesce((SELECT jsonb_agg(cnt ORDER BY m) FROM by_month), '[]'::jsonb)
  ) INTO v_habits;

  -- -------------------------------------------------------------------------
  -- 3. PRAYERS (plus Qadaa & Azkar)
  -- -------------------------------------------------------------------------
  WITH p_logs AS (
    SELECT
      pl.date,
      pl.status,
      ph.prayer_name
    FROM public.prayer_logs pl
    JOIN public.prayer_habits ph ON ph.id = pl.prayer_habit_id
    WHERE pl.user_id = v_uid
      AND pl.date >= v_start
      AND pl.date <= v_end
  ),
  day_summary AS (
    SELECT
      date,
      count(*) FILTER (WHERE status IN ('Prayed', 'Late'))::int AS prayed_cnt
    FROM p_logs
    GROUP BY date
  ),
  perfect_days_seq AS (
    SELECT
      date,
      date - (row_number() OVER (ORDER BY date))::int AS grp
    FROM day_summary
    WHERE prayed_cnt >= 5
  ),
  fajr_seq AS (
    SELECT
      date,
      date - (row_number() OVER (ORDER BY date))::int AS grp
    FROM (
      SELECT DISTINCT date FROM p_logs WHERE prayer_name = 'Fajr' AND status IN ('Prayed', 'Late')
    ) f
  ),
  prayer_breakdown AS (
    SELECT
      p.prayer_name,
      count(*) FILTER (WHERE pl.status IN ('Prayed', 'Late'))::int AS prayed,
      count(*) FILTER (WHERE pl.status = 'Prayed')::int AS on_time,
      count(*) FILTER (WHERE pl.status = 'Late')::int AS late,
      count(*) FILTER (WHERE pl.status IN ('Missed', 'Skipped'))::int AS missed
    FROM (VALUES ('Fajr'), ('Dhuhr'), ('Asr'), ('Maghrib'), ('Isha')) AS p(prayer_name)
    LEFT JOIN p_logs pl ON pl.prayer_name = p.prayer_name
    GROUP BY p.prayer_name
  ),
  qadaa_tot AS (
    SELECT coalesce(sum(fajr_count + dhuhr_count + asr_count + maghrib_count + isha_count + witr_count), 0)::int AS cnt
    FROM public.qadaa_logs
    WHERE user_id = v_uid
      AND date >= v_start
      AND date <= v_end
  ),
  azkar_tot AS (
    SELECT count(DISTINCT date)::int AS cnt
    FROM public.azkar_daily_progress
    WHERE user_id = v_uid
      AND date >= v_start
      AND date <= v_end
  ),
  by_month AS (
    SELECT
      m.m,
      coalesce(count(pl.date) FILTER (WHERE pl.status IN ('Prayed', 'Late')), 0)::int AS cnt
    FROM generate_series(1, 12) AS m(m)
    LEFT JOIN p_logs pl ON extract(month FROM pl.date)::int = m.m
    GROUP BY m.m
    ORDER BY m.m
  ),
  totals AS (
    SELECT
      count(*) FILTER (WHERE status IN ('Prayed', 'Late'))::int AS total_prayed,
      count(*) FILTER (WHERE status = 'Prayed')::int AS on_time_count,
      count(*) FILTER (WHERE status = 'Late')::int AS late_count,
      count(*) FILTER (WHERE status IN ('Missed', 'Skipped'))::int AS missed_count,
      count(*)::int AS total_logged
    FROM p_logs
  )
  SELECT jsonb_build_object(
    'total_prayed', (SELECT total_prayed FROM totals),
    'on_time_count', (SELECT on_time_count FROM totals),
    'late_count', (SELECT late_count FROM totals),
    'missed_count', (SELECT missed_count FROM totals),
    'on_time_pct', (SELECT CASE WHEN total_prayed > 0 THEN round((on_time_count * 100.0) / total_prayed)::int ELSE 0 END FROM totals),
    'completion_pct', (SELECT CASE WHEN total_logged > 0 THEN round((total_prayed * 100.0) / total_logged)::int ELSE 0 END FROM totals),
    'perfect_days', (SELECT count(*)::int FROM day_summary WHERE prayed_cnt >= 5),
    'longest_fajr_streak', coalesce((SELECT max(cnt)::int FROM (SELECT count(*) AS cnt FROM fajr_seq GROUP BY grp) s), 0),
    'longest_perfect_streak', coalesce((SELECT max(cnt)::int FROM (SELECT count(*) AS cnt FROM perfect_days_seq GROUP BY grp) s), 0),
    'by_prayer', coalesce((
      SELECT jsonb_object_agg(prayer_name, jsonb_build_object('prayed', prayed, 'on_time', on_time, 'late', late, 'missed', missed))
      FROM prayer_breakdown
    ), '{}'::jsonb),
    'qadaa_made_up', (SELECT cnt FROM qadaa_tot),
    'azkar_days', (SELECT cnt FROM azkar_tot),
    'monthly_prayed', coalesce((SELECT jsonb_agg(cnt ORDER BY m) FROM by_month), '[]'::jsonb)
  ) INTO v_prayers;

  -- -------------------------------------------------------------------------
  -- 4. WORKOUTS (Bio-Metrics set_logs + exercises)
  -- -------------------------------------------------------------------------
  WITH w_logs AS (
    SELECT
      sl.date,
      sl.exercise_id,
      coalesce(sl.reps, 0) AS reps,
      coalesce(sl.weight_kg, 0) AS weight_kg,
      coalesce(e.name, 'Exercise') AS exercise_name,
      coalesce(e.muscle_group, 'Other') AS muscle_group
    FROM public.set_logs sl
    LEFT JOIN public.exercises e ON e.id = sl.exercise_id
    WHERE sl.user_id = v_uid
      AND sl.date >= v_start
      AND sl.date <= v_end
  ),
  top_ex AS (
    SELECT
      exercise_name AS name,
      muscle_group,
      count(*)::int AS sets,
      coalesce(max(weight_kg), 0)::numeric(10, 2) AS max_weight_kg,
      coalesce(round(sum(reps * weight_kg)), 0)::bigint AS volume_kg
    FROM w_logs
    GROUP BY exercise_name, muscle_group
    ORDER BY sets DESC, volume_kg DESC
    LIMIT 5
  ),
  top_muscles AS (
    SELECT
      muscle_group,
      count(*)::int AS sets
    FROM w_logs
    GROUP BY muscle_group
    ORDER BY sets DESC, muscle_group ASC
    LIMIT 5
  ),
  heaviest AS (
    SELECT exercise_name, weight_kg, reps, date
    FROM w_logs
    WHERE weight_kg > 0
    ORDER BY weight_kg DESC, reps DESC, date DESC
    LIMIT 1
  ),
  active_weeks AS (
    SELECT DISTINCT date_trunc('week', date::timestamp)::date AS wk
    FROM w_logs
  ),
  week_seq AS (
    SELECT wk, (wk - (row_number() OVER (ORDER BY wk) * 7)::int) AS grp
    FROM active_weeks
  ),
  by_month AS (
    SELECT
      m.m,
      coalesce(count(DISTINCT wl.date), 0)::int AS cnt
    FROM generate_series(1, 12) AS m(m)
    LEFT JOIN w_logs wl ON extract(month FROM wl.date)::int = m.m
    GROUP BY m.m
    ORDER BY m.m
  )
  SELECT jsonb_build_object(
    'workout_days', (SELECT count(DISTINCT date)::int FROM w_logs),
    'total_sets', (SELECT count(*)::int FROM w_logs),
    'total_reps', (SELECT coalesce(sum(reps), 0)::int FROM w_logs),
    'total_volume_kg', (SELECT coalesce(round(sum(reps * weight_kg)), 0)::bigint FROM w_logs),
    'top_exercises', coalesce((
      SELECT jsonb_agg(jsonb_build_object('name', name, 'muscle_group', muscle_group, 'sets', sets, 'max_weight_kg', max_weight_kg, 'volume_kg', volume_kg))
      FROM top_ex
    ), '[]'::jsonb),
    'top_muscle_groups', coalesce((
      SELECT jsonb_agg(jsonb_build_object('muscle_group', muscle_group, 'sets', sets))
      FROM top_muscles
    ), '[]'::jsonb),
    'heaviest_lift', (
      SELECT CASE WHEN exercise_name IS NULL THEN NULL ELSE jsonb_build_object('exercise_name', exercise_name, 'weight_kg', weight_kg, 'reps', reps, 'date', to_char(date, 'YYYY-MM-DD')) END
      FROM heaviest
    ),
    'longest_weekly_streak', coalesce((SELECT max(cnt)::int FROM (SELECT count(*) AS cnt FROM week_seq GROUP BY grp) s), 0),
    'monthly_workouts', coalesce((SELECT jsonb_agg(cnt ORDER BY m) FROM by_month), '[]'::jsonb)
  ) INTO v_workouts;

  -- -------------------------------------------------------------------------
  -- 5. QURAN (Wird habits + Hifdh records + Khatmah stats)
  -- -------------------------------------------------------------------------
  WITH quran_habits AS (
    SELECT id
    FROM public.habits
    WHERE user_id = v_uid
      AND title ~* '(quran|khatm|hifdh|wird|قرآن|ختم|حفظ|تحفيظ|تسميع|تثبيت|تلاوة|قراءة|ورد)'
  ),
  wird_logs AS (
    SELECT DISTINCT hl.date
    FROM public.habit_logs hl
    JOIN quran_habits qh ON qh.id = hl.habit_id
    WHERE hl.user_id = v_uid
      AND hl.completed = true
      AND hl.date >= v_start
      AND hl.date <= v_end
  ),
  wird_seq AS (
    SELECT date, date - (row_number() OVER (ORDER BY date))::int AS grp
    FROM wird_logs
  ),
  by_month AS (
    SELECT
      m.m,
      coalesce(count(wl.date), 0)::int AS cnt
    FROM generate_series(1, 12) AS m(m)
    LEFT JOIN wird_logs wl ON extract(month FROM wl.date)::int = m.m
    GROUP BY m.m
    ORDER BY m.m
  ),
  hifdh_year AS (
    SELECT
      surah_number,
      ayah_start,
      ayah_end,
      status,
      coalesce(repeats_done, 0) AS repeats_done,
      last_reviewed_at,
      updated_at,
      created_at
    FROM public.quran_hifdh_records
    WHERE user_id = v_uid
      AND (
        (last_reviewed_at >= v_start_ts AND last_reviewed_at < v_end_ts)
        OR (updated_at >= v_start_ts AND updated_at < v_end_ts)
        OR (created_at >= v_start_ts AND created_at < v_end_ts)
      )
  ),
  plan_row AS (
    SELECT
      coalesce(reading_pages_per_day, pages_per_day, 0)::int AS ppd,
      coalesce(reading_khatmas_completed, 0)::int AS reading_khatmas_completed,
      coalesce(memorization_khatmas_completed, 0)::int AS memorization_khatmas_completed,
      coalesce(total_reading_seconds, 0)::bigint AS total_reading_seconds
    FROM public.quran_khatmah_plans
    WHERE user_id = v_uid
    LIMIT 1
  ),
  wird_count AS (
    SELECT count(*)::int AS cnt FROM wird_logs
  )
  SELECT jsonb_build_object(
    'wird_days', (SELECT cnt FROM wird_count),
    'longest_wird_streak', coalesce((SELECT max(cnt)::int FROM (SELECT count(*) AS cnt FROM wird_seq GROUP BY grp) s), 0),
    'monthly_wird_days', coalesce((SELECT jsonb_agg(cnt ORDER BY m) FROM by_month), '[]'::jsonb),
    'ayahs_memorized_in_year', coalesce((
      SELECT sum(greatest(0, ayah_end - ayah_start + 1))::int
      FROM hifdh_year
      WHERE status IN ('memorized', 'reviewing')
    ), 0),
    'surahs_touched', (SELECT count(DISTINCT surah_number)::int FROM hifdh_year WHERE status <> 'not_started'),
    'reviews_in_year', (SELECT count(*)::int FROM hifdh_year WHERE last_reviewed_at >= v_start_ts AND last_reviewed_at < v_end_ts),
    'reading_khatmas_completed', coalesce((SELECT reading_khatmas_completed FROM plan_row), 0),
    'memorization_khatmas_completed', coalesce((SELECT memorization_khatmas_completed FROM plan_row), 0),
    'total_reading_minutes', coalesce((SELECT round(total_reading_seconds / 60.0)::int FROM plan_row), 0),
    'pages_per_day', coalesce((SELECT ppd FROM plan_row), 0),
    'estimated_pages_read_in_year', coalesce((SELECT wc.cnt * coalesce(pr.ppd, 0) FROM wird_count wc LEFT JOIN plan_row pr ON true), 0)
  ) INTO v_quran;

  -- -------------------------------------------------------------------------
  -- 6. OVERALL ACTIVITY ACROSS ALL 5 DOMAINS
  -- -------------------------------------------------------------------------
  WITH all_active_dates AS (
    SELECT coalesce(completed_at::date, updated_at::date, created_at::date) AS d
    FROM public.tasks
    WHERE user_id = v_uid AND is_completed = true AND coalesce(is_wont_do, false) = false
      AND coalesce(completed_at, updated_at, created_at) >= v_start_ts
      AND coalesce(completed_at, updated_at, created_at) < v_end_ts
    UNION
    SELECT date AS d FROM public.habit_logs
    WHERE user_id = v_uid AND completed = true AND date >= v_start AND date <= v_end
    UNION
    SELECT date AS d FROM public.prayer_logs
    WHERE user_id = v_uid AND status IN ('Prayed', 'Late') AND date >= v_start AND date <= v_end
    UNION
    SELECT date AS d FROM public.set_logs
    WHERE user_id = v_uid AND date >= v_start AND date <= v_end
  ),
  valid_dates AS (
    SELECT DISTINCT d FROM all_active_dates WHERE d >= v_start AND d <= v_end
  ),
  date_seq AS (
    SELECT d, d - (row_number() OVER (ORDER BY d))::int AS grp FROM valid_dates
  ),
  top_month AS (
    SELECT extract(month FROM d)::int AS m, count(*)::int AS cnt
    FROM valid_dates
    GROUP BY extract(month FROM d)::int
    ORDER BY cnt DESC, m ASC
    LIMIT 1
  ),
  top_dow AS (
    SELECT extract(dow FROM d)::int AS dow, count(*)::int AS cnt
    FROM valid_dates
    GROUP BY extract(dow FROM d)::int
    ORDER BY cnt DESC, dow ASC
    LIMIT 1
  ),
  pts AS (
    SELECT coalesce(sum(amount) FILTER (WHERE amount > 0), 0)::bigint AS earned
    FROM public.points_transactions
    WHERE user_id = v_uid
      AND created_at >= v_start_ts
      AND created_at < v_end_ts
  )
  SELECT jsonb_build_object(
    'active_days', (SELECT count(*)::int FROM valid_dates),
    'longest_active_streak', coalesce((SELECT max(cnt)::int FROM (SELECT count(*) AS cnt FROM date_seq GROUP BY grp) s), 0),
    'most_active_month', (SELECT m FROM top_month),
    'busiest_weekday', (SELECT dow FROM top_dow),
    'total_points_earned', (SELECT earned FROM pts)
  ) INTO v_overview;

  RETURN jsonb_build_object(
    'year', target_year,
    'date_range', jsonb_build_object(
      'start', to_char(v_start, 'YYYY-MM-DD'),
      'end', to_char(v_end, 'YYYY-MM-DD'),
      'days_elapsed', v_days_elapsed
    ),
    'overview', v_overview,
    'tasks', v_tasks,
    'habits', v_habits,
    'prayers', v_prayers,
    'workouts', v_workouts,
    'quran', v_quran
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.analytics_yearly_wrap(integer) TO authenticated;
