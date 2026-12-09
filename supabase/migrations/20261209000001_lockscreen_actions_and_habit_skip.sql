-- Lockscreen & notification Done/Skip support:
-- 1) Add first-class `skipped` flag to `habit_logs` (mutually exclusive with `completed`).
-- 2) Atomic `perform_notification_action` RPC used by Android WorkManager, iOS URLSession, Web Push, and Desktop.

ALTER TABLE public.habit_logs
  ADD COLUMN IF NOT EXISTS skipped boolean NOT NULL DEFAULT false;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'habit_logs_not_completed_and_skipped'
  ) THEN
    ALTER TABLE public.habit_logs
      ADD CONSTRAINT habit_logs_not_completed_and_skipped CHECK (NOT (completed AND skipped));
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.perform_notification_action(
  p_entity text,
  p_action text,
  p_id uuid,
  p_date date DEFAULT NULL,
  p_habit_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_date date := coalesce(p_date, current_date);
  v_habit_id uuid;
  v_habit_log_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF p_action NOT IN ('done', 'skip') THEN
    RAISE EXCEPTION 'Invalid action: %', p_action;
  END IF;

  IF p_entity = 'task' THEN
    UPDATE public.tasks
    SET
      is_completed = true,
      is_wont_do = (p_action = 'skip'),
      completed_at = v_now,
      updated_at = v_now
    WHERE id = p_id AND user_id = v_uid;

  ELSIF p_entity = 'habit' THEN
    INSERT INTO public.habit_logs (habit_id, user_id, date, completed, skipped, source, completed_at)
    VALUES (
      p_id,
      v_uid,
      v_date,
      (p_action = 'done'),
      (p_action = 'skip'),
      'manual',
      CASE WHEN p_action = 'done' THEN v_now ELSE NULL END
    )
    ON CONFLICT (habit_id, date) WHERE habit_id IS NOT NULL
    DO UPDATE SET
      completed = EXCLUDED.completed,
      skipped = EXCLUDED.skipped,
      completed_at = EXCLUDED.completed_at;

  ELSIF p_entity = 'prayer' THEN
    SELECT coalesce(p_habit_id, ph.habit_id)
    INTO v_habit_id
    FROM public.prayer_habits ph
    WHERE ph.id = p_id AND ph.user_id = v_uid
    LIMIT 1;

    IF v_habit_id IS NOT NULL THEN
      INSERT INTO public.habit_logs (habit_id, user_id, date, completed, skipped, source, completed_at)
      VALUES (
        v_habit_id,
        v_uid,
        v_date,
        (p_action = 'done'),
        (p_action = 'skip'),
        'prayer',
        CASE WHEN p_action = 'done' THEN v_now ELSE NULL END
      )
      ON CONFLICT (habit_id, date) WHERE habit_id IS NOT NULL
      DO UPDATE SET
        completed = EXCLUDED.completed,
        skipped = EXCLUDED.skipped,
        source = 'prayer',
        completed_at = EXCLUDED.completed_at
      RETURNING id INTO v_habit_log_id;
    END IF;

    INSERT INTO public.prayer_logs (user_id, prayer_habit_id, date, status, prayed_at, habit_log_id, updated_at)
    VALUES (
      v_uid,
      p_id,
      v_date,
      CASE WHEN p_action = 'done' THEN 'Prayed' ELSE 'Skipped' END,
      CASE WHEN p_action = 'done' THEN v_now ELSE NULL END,
      v_habit_log_id,
      v_now
    )
    ON CONFLICT (user_id, prayer_habit_id, date)
    DO UPDATE SET
      status = EXCLUDED.status,
      prayed_at = EXCLUDED.prayed_at,
      habit_log_id = coalesce(EXCLUDED.habit_log_id, public.prayer_logs.habit_log_id),
      updated_at = v_now;
  ELSE
    RAISE EXCEPTION 'Invalid entity: %', p_entity;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'entity', p_entity,
    'action', p_action,
    'id', p_id,
    'date', to_char(v_date, 'YYYY-MM-DD')
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.perform_notification_action(text, text, uuid, date, uuid) TO authenticated;
