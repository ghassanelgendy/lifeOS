-- Bio-Metrics: exercise photos and steps, per-set rep targets, and meal photos.
-- No personal values here.

alter table public.exercises
  add column if not exists image_urls text[] not null default '{}',
  add column if not exists instructions text[] not null default '{}';

alter table public.plan_exercises
  -- Reps for each set in order, for pyramids such as {12,10,8}. Null = any reps in the range.
  add column if not exists rep_targets smallint[],
  add column if not exists note text;

alter table public.plan_meals
  add column if not exists image_url text;
