-- Bio-Metrics: muscles worked, food photos with their credit, and meal notes.
-- No personal values here.

alter table public.exercises
  add column if not exists primary_muscles text[] not null default '{}',
  add column if not exists secondary_muscles text[] not null default '{}';

alter table public.foods
  add column if not exists image_url text,
  add column if not exists image_credit text;

alter table public.plan_meals
  add column if not exists note text;
