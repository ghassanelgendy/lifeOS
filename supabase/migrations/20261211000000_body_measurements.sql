-- Bio-Metrics: tape measurements in cm, one row per user per day.
create table if not exists public.body_measurements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  date date not null,
  waist_cm numeric(5,1) check (waist_cm > 0),
  chest_cm numeric(5,1) check (chest_cm > 0),
  arm_cm numeric(5,1) check (arm_cm > 0),
  thigh_cm numeric(5,1) check (thigh_cm > 0),
  created_at timestamptz not null default timezone('utc'::text, now()),
  unique (user_id, date),
  check (num_nonnulls(waist_cm, chest_cm, arm_cm, thigh_cm) > 0)
);

create or replace trigger set_user_id_body_measurements
  before insert on public.body_measurements for each row execute function public.set_user_id();

alter table public.body_measurements enable row level security;

drop policy if exists "Users own body_measurements" on public.body_measurements;
create policy "Users own body_measurements" on public.body_measurements for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
