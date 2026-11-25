-- Bio-Metrics phase 3: food library, meals built from foods, and ticked-off meals.
-- Every row is owned by one user. No personal values here.

-- Composite key so child rows can only point at a meal owned by the same user.
create unique index if not exists plan_meals_id_user_idx on public.plan_meals (id, user_id);

create table if not exists public.foods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  name text not null check (btrim(name) <> ''),
  -- The macros below are for this amount of this unit, e.g. 100 g or 1 piece
  per_amount numeric(8,2) not null default 100 check (per_amount > 0),
  unit text not null default 'g' check (btrim(unit) <> ''),
  kcal numeric(8,2) not null default 0 check (kcal >= 0),
  protein_g numeric(8,2) not null default 0 check (protein_g >= 0),
  carbs_g numeric(8,2) not null default 0 check (carbs_g >= 0),
  fat_g numeric(8,2) not null default 0 check (fat_g >= 0),
  created_at timestamptz not null default timezone('utc'::text, now()),
  unique (user_id, name),
  unique (id, user_id)
);

create table if not exists public.meal_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  meal_id uuid not null,
  food_id uuid not null,
  amount numeric(8,2) not null check (amount > 0),
  unique (meal_id, food_id),
  foreign key (meal_id, user_id) references public.plan_meals (id, user_id) on delete cascade,
  -- No cascade: a food used in a meal cannot be deleted.
  foreign key (food_id, user_id) references public.foods (id, user_id)
);

create table if not exists public.meal_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  date date not null,
  meal_id uuid not null,
  unique (user_id, date, meal_id),
  foreign key (meal_id, user_id) references public.plan_meals (id, user_id) on delete cascade
);

create or replace trigger set_user_id_foods
  before insert on public.foods for each row execute function public.set_user_id();
create or replace trigger set_user_id_meal_items
  before insert on public.meal_items for each row execute function public.set_user_id();
create or replace trigger set_user_id_meal_logs
  before insert on public.meal_logs for each row execute function public.set_user_id();

alter table public.foods enable row level security;
alter table public.meal_items enable row level security;
alter table public.meal_logs enable row level security;

drop policy if exists "Users own foods" on public.foods;
create policy "Users own foods" on public.foods for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users own meal_items" on public.meal_items;
create policy "Users own meal_items" on public.meal_items for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users own meal_logs" on public.meal_logs;
create policy "Users own meal_logs" on public.meal_logs for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
