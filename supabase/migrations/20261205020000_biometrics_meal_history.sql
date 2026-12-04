-- Bio-Metrics: editing a meal by hand, or a food, must not change what ticked days already held.
-- Needs 20261204000000_biometrics_day_meals.sql. The client calls these just before the edit.

create or replace function public.snapshot_meal_history(p_meal_id uuid, p_today date)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  old public.plan_meals%rowtype;
begin
  select * into old from public.plan_meals
    where id = p_meal_id and user_id = auth.uid() for update;
  -- A meal that is being created has no history.
  if not found then
    return;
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

  -- A swap that was ticked today is what was eaten: it becomes history and can no longer be reset.
  update public.day_meals d set source = 'snapshot'
    where d.meal_id = p_meal_id and d.date = p_today and d.source = 'swap'
      and exists (select 1 from public.meal_logs l where l.meal_id = p_meal_id and l.date = p_today);
end;
$$;

-- The same for every meal built from one food.
create or replace function public.snapshot_food_history(p_food_id uuid, p_today date)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  used record;
begin
  for used in
    select distinct meal_id from public.meal_items
    where food_id = p_food_id and user_id = auth.uid()
  loop
    perform public.snapshot_meal_history(used.meal_id, p_today);
  end loop;
end;
$$;

revoke all on function public.snapshot_meal_history(uuid, date) from public, anon;
revoke all on function public.snapshot_food_history(uuid, date) from public, anon;
grant execute on function public.snapshot_meal_history(uuid, date) to authenticated;
grant execute on function public.snapshot_food_history(uuid, date) to authenticated;
