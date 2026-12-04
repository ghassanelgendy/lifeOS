-- Bio-Metrics: a different meal on one date, and a history-safe way to change a planned meal.
-- Every row is owned by one user. No personal values here.

create table if not exists public.day_meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  date date not null,
  meal_id uuid not null,
  -- swap: chosen by the user for this date. snapshot: what a ticked meal held before the plan changed.
  source text not null default 'swap' check (source in ('swap', 'snapshot')),
  items text not null,
  kcal int check (kcal >= 0),
  protein_g int check (protein_g >= 0),
  carbs_g int check (carbs_g >= 0),
  fat_g int check (fat_g >= 0),
  -- [{ food_id, amount, food: { id, name, per_amount, unit, kcal, protein_g, carbs_g, fat_g, ... } }]
  foods jsonb not null default '[]'::jsonb check (jsonb_typeof(foods) = 'array'),
  unique (user_id, date, meal_id),
  foreign key (meal_id, user_id) references public.plan_meals (id, user_id) on delete cascade
);

create or replace trigger set_user_id_day_meals
  before insert on public.day_meals for each row execute function public.set_user_id();

alter table public.day_meals enable row level security;

drop policy if exists "Users own day_meals" on public.day_meals;
create policy "Users own day_meals" on public.day_meals for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Replaces a planned meal in one transaction. Dates that already ticked it keep what it held.
create or replace function public.replace_plan_meal(
  p_meal_id uuid,
  p_today date,
  p_items text,
  p_kcal int,
  p_protein_g int,
  p_carbs_g int,
  p_fat_g int,
  p_foods jsonb
) returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  old public.plan_meals%rowtype;
begin
  select * into old from public.plan_meals
    where id = p_meal_id and user_id = auth.uid() for update;
  if not found then
    raise exception 'Meal not found';
  end if;

  with current_foods as (
    select
      count(*) as n,
      coalesce(jsonb_agg(jsonb_build_object(
        'food_id', mi.food_id, 'amount', mi.amount, 'food', to_jsonb(f) - 'user_id' - 'created_at'
      ) order by f.name), '[]'::jsonb) as foods,
      string_agg(trim_scale(mi.amount)::text || ' ' || f.unit || ' ' || f.name, ', ' order by f.name) as items,
      round(sum(f.kcal * mi.amount / f.per_amount))::int as kcal,
      round(sum(f.protein_g * mi.amount / f.per_amount))::int as protein_g,
      round(sum(f.carbs_g * mi.amount / f.per_amount))::int as carbs_g,
      round(sum(f.fat_g * mi.amount / f.per_amount))::int as fat_g
    from public.meal_items mi
    join public.foods f on f.id = mi.food_id
    where mi.meal_id = p_meal_id
  )
  insert into public.day_meals (user_id, date, meal_id, source, items, kcal, protein_g, carbs_g, fat_g, foods)
  select
    old.user_id, l.date, old.id, 'snapshot',
    case when c.n > 0 then c.items else old.items end,
    case when c.n > 0 then c.kcal else old.kcal end,
    case when c.n > 0 then c.protein_g else old.protein_g end,
    case when c.n > 0 then c.carbs_g else old.carbs_g end,
    case when c.n > 0 then c.fat_g else old.fat_g end,
    c.foods
  from public.meal_logs l cross join current_foods c
  where l.meal_id = p_meal_id and l.date <= p_today
  on conflict (user_id, date, meal_id) do nothing;

  -- Today, if already ticked, keeps what was eaten: its swap (or the snapshot above) stays as history.
  update public.day_meals d set source = 'snapshot'
    where d.meal_id = p_meal_id and d.date = p_today and d.source = 'swap'
      and exists (select 1 from public.meal_logs l where l.meal_id = p_meal_id and l.date = p_today);
  -- Not ticked yet: today shows the new planned meal.
  delete from public.day_meals d
    where d.meal_id = p_meal_id and d.date = p_today
      and not exists (select 1 from public.meal_logs l where l.meal_id = p_meal_id and l.date = p_today);

  update public.plan_meals
    set items = p_items, kcal = p_kcal, protein_g = p_protein_g, carbs_g = p_carbs_g, fat_g = p_fat_g,
        image_url = null, note = null
    where id = p_meal_id;

  delete from public.meal_items where meal_id = p_meal_id;
  insert into public.meal_items (user_id, meal_id, food_id, amount)
  select old.user_id, p_meal_id, x.food_id, x.amount
  from jsonb_to_recordset(coalesce(p_foods, '[]'::jsonb)) as x(food_id uuid, amount numeric);
end;
$$;

revoke all on function public.replace_plan_meal(uuid, date, text, int, int, int, int, jsonb) from public, anon;
grant execute on function public.replace_plan_meal(uuid, date, text, int, int, int, int, jsonb) to authenticated;
