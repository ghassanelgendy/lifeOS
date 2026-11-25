-- Bio-Metrics phase 2: exercise library, the exercises of each workout, and logged sets.
-- Every row is owned by one user. No personal values here.

create table if not exists public.exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  name text not null check (btrim(name) <> ''),
  muscle_group text,
  -- Smallest weight step available for this exercise
  increment_kg numeric(5,2) not null default 2.5 check (increment_kg > 0),
  created_at timestamptz not null default timezone('utc'::text, now()),
  unique (user_id, name),
  unique (id, user_id)
);

create table if not exists public.plan_exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  plan_id uuid not null,
  -- Matches plan_days.workout_type, so a moved workout keeps its exercises
  workout text not null,
  exercise_id uuid not null,
  sort_order int not null default 0,
  sets smallint not null default 3 check (sets between 1 and 20),
  rep_min smallint not null default 8 check (rep_min >= 1),
  rep_max smallint not null default 12,
  rest_seconds int not null default 90 check (rest_seconds >= 0),
  check (rep_max >= rep_min),
  unique (plan_id, workout, exercise_id),
  foreign key (plan_id, user_id) references public.training_plans (id, user_id) on delete cascade,
  foreign key (exercise_id, user_id) references public.exercises (id, user_id) on delete cascade
);

create table if not exists public.set_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  date date not null,
  exercise_id uuid not null,
  -- The planned slot, which differs from exercise_id's own slot after a swap
  plan_exercise_id uuid references public.plan_exercises(id) on delete set null,
  set_number smallint not null check (set_number between 1 and 20),
  reps smallint not null check (reps >= 0),
  weight_kg numeric(6,2) not null default 0 check (weight_kg >= 0),
  unique (user_id, date, exercise_id, set_number),
  -- No cascade: an exercise with history cannot be deleted. "no action" is checked at the
  -- end of the statement, so deleting the whole account still works.
  foreign key (exercise_id, user_id) references public.exercises (id, user_id)
);

create index if not exists set_logs_exercise_date_idx on public.set_logs (user_id, exercise_id, date desc);

create or replace trigger set_user_id_exercises
  before insert on public.exercises for each row execute function public.set_user_id();
create or replace trigger set_user_id_plan_exercises
  before insert on public.plan_exercises for each row execute function public.set_user_id();
create or replace trigger set_user_id_set_logs
  before insert on public.set_logs for each row execute function public.set_user_id();

alter table public.exercises enable row level security;
alter table public.plan_exercises enable row level security;
alter table public.set_logs enable row level security;

drop policy if exists "Users own exercises" on public.exercises;
create policy "Users own exercises" on public.exercises for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users own plan_exercises" on public.plan_exercises;
create policy "Users own plan_exercises" on public.plan_exercises for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users own set_logs" on public.set_logs;
create policy "Users own set_logs" on public.set_logs for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
