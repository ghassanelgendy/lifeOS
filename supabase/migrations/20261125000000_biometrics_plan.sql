-- Bio-Metrics phase 1: weekly training schedule, fasting rules, daily meals
-- and per-date overrides. Every row is owned by one user. No personal values here.

create table if not exists public.training_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  -- 0 = Sunday ... 6 = Saturday
  fasting_weekdays smallint[] not null default '{}',
  fast_white_days boolean not null default false,
  -- Local moon sighting against the calculated (Umm al-Qura) calendar
  hijri_offset smallint not null default 0 check (hijri_offset between -2 and 2),
  gym_time_normal time not null default '08:00',
  gym_time_fasting time not null default '20:00',
  target_kcal int check (target_kcal >= 0),
  target_protein_g int check (target_protein_g >= 0),
  target_carbs_g int check (target_carbs_g >= 0),
  target_fat_g int check (target_fat_g >= 0),
  created_at timestamptz not null default timezone('utc'::text, now()),
  updated_at timestamptz not null default timezone('utc'::text, now()),
  unique (user_id),
  unique (id, user_id)
);

create table if not exists public.plan_days (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  plan_id uuid not null,
  weekday smallint not null check (weekday between 0 and 6),
  -- null = rest day
  workout_type text,
  -- null = use the plan's normal or fasting gym time
  gym_time time,
  unique (plan_id, weekday),
  -- composite key: a row can only point at a plan owned by the same user
  foreign key (plan_id, user_id) references public.training_plans (id, user_id) on delete cascade
);

create table if not exists public.plan_meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  plan_id uuid not null,
  day_kind text not null check (day_kind in ('fasting', 'normal')),
  sort_order int not null default 0,
  time_label text not null default '',
  items text not null,
  kcal int check (kcal >= 0),
  protein_g int check (protein_g >= 0),
  carbs_g int check (carbs_g >= 0),
  fat_g int check (fat_g >= 0),
  foreign key (plan_id, user_id) references public.training_plans (id, user_id) on delete cascade
);

create index if not exists plan_meals_plan_idx on public.plan_meals (plan_id, day_kind, sort_order);

create table if not exists public.day_overrides (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  date date not null,
  -- null = follow the plan
  fasting boolean,
  -- null = follow the plan, '' = rest
  workout_type text,
  gym_time time,
  unique (user_id, date)
);

-- Attach user_id on insert, then restrict every table to its owner.

create or replace trigger set_user_id_training_plans
  before insert on public.training_plans for each row execute function public.set_user_id();
create or replace trigger set_user_id_plan_days
  before insert on public.plan_days for each row execute function public.set_user_id();
create or replace trigger set_user_id_plan_meals
  before insert on public.plan_meals for each row execute function public.set_user_id();
create or replace trigger set_user_id_day_overrides
  before insert on public.day_overrides for each row execute function public.set_user_id();

alter table public.training_plans enable row level security;
alter table public.plan_days enable row level security;
alter table public.plan_meals enable row level security;
alter table public.day_overrides enable row level security;

drop policy if exists "Users own training_plans" on public.training_plans;
create policy "Users own training_plans" on public.training_plans for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users own plan_days" on public.plan_days;
create policy "Users own plan_days" on public.plan_days for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users own plan_meals" on public.plan_meals;
create policy "Users own plan_meals" on public.plan_meals for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users own day_overrides" on public.day_overrides;
create policy "Users own day_overrides" on public.day_overrides for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
