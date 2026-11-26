-- Bio-Metrics phase 4: a grocery list that becomes a task with subtasks.
-- Every row is owned by one user. No personal values here.

create table if not exists public.grocery_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  name text not null check (btrim(name) <> ''),
  -- Amount needed for one week; longer periods are scaled from it
  quantity numeric(10,2) not null check (quantity > 0),
  unit text not null default 'g' check (btrim(unit) <> ''),
  -- Price of one week's quantity, optional
  price_egp numeric(10,2) check (price_egp >= 0),
  created_at timestamptz not null default timezone('utc'::text, now()),
  unique (user_id, name)
);

-- One row per grocery task, so a period never gets two.
create table if not exists public.grocery_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  -- Deleting the task frees its dates again.
  task_id uuid not null unique references public.tasks(id) on delete cascade,
  period text not null check (period in ('weekly', 'biweekly', 'monthly')),
  period_start date not null,
  -- First day that is not covered
  period_end date not null check (period_end > period_start),
  repeat boolean not null default false,
  created_at timestamptz not null default timezone('utc'::text, now()),
  unique (user_id, period_start)
);

create or replace trigger set_user_id_grocery_items
  before insert on public.grocery_items for each row execute function public.set_user_id();
create or replace trigger set_user_id_grocery_runs
  before insert on public.grocery_runs for each row execute function public.set_user_id();

alter table public.grocery_items enable row level security;
alter table public.grocery_runs enable row level security;

drop policy if exists "Users own grocery_items" on public.grocery_items;
create policy "Users own grocery_items" on public.grocery_items for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users own grocery_runs" on public.grocery_runs;
create policy "Users own grocery_runs" on public.grocery_runs for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Creates the grocery task for the period starting on p_start, in one transaction.
-- If a grocery task already covers any of those days, returns it instead.
-- Runs with the caller's rights, so row-level security applies.
create or replace function public.create_grocery_list(
  p_start date,
  p_period text,
  p_repeat boolean default false,
  p_user uuid default auth.uid()
) returns jsonb language plpgsql security invoker set search_path = public as $$
declare
  v_end date;
  v_factor numeric;
  v_existing uuid;
  v_list public.task_lists.id%type;
  v_task public.tasks.id%type;
  v_total numeric;
begin
  if p_user is null then raise exception 'Not signed in'; end if;
  v_end := case p_period
    when 'weekly' then p_start + 7
    when 'biweekly' then p_start + 14
    when 'monthly' then (p_start + interval '1 month')::date
  end;
  if v_end is null then raise exception 'Unknown period'; end if;
  v_factor := (v_end - p_start) / 7.0;

  -- Two requests for the same user wait for each other.
  perform pg_advisory_xact_lock(hashtextextended('grocery:' || p_user::text, 0));

  select task_id into v_existing from public.grocery_runs
    where user_id = p_user and period_start < v_end and period_end > p_start
    order by period_start limit 1;
  if v_existing is not null then
    return jsonb_build_object('task_id', v_existing, 'created', false);
  end if;

  if not exists (select 1 from public.grocery_items where user_id = p_user) then
    raise exception 'The grocery list is empty';
  end if;

  select id into v_list from public.task_lists
    where user_id = p_user and lower(name) = 'grocery' order by created_at limit 1;
  if v_list is null then
    insert into public.task_lists (user_id, name, color)
      values (p_user, 'Grocery', '#16a34a') returning id into v_list;
  end if;

  select round(sum(price_egp * v_factor)) into v_total from public.grocery_items where user_id = p_user;

  insert into public.tasks (user_id, title, description, list_id, due_date, priority, is_completed, recurrence, tag_ids)
    values (
      p_user,
      'Groceries, ' || to_char(p_start, 'FMDD Mon') || ' to ' || to_char(v_end - 1, 'FMDD Mon'),
      case when v_total is not null then 'About ' || v_total || ' EGP' end,
      v_list, p_start, 'none', false, 'none', '{}'
    ) returning id into v_task;

  insert into public.tasks (user_id, title, list_id, parent_id, sort_order, priority, is_completed, recurrence, tag_ids)
    select
      p_user,
      -- A whole weekly amount stays whole, rounded up.
      i.name || ': ' || trim_scale(case when i.quantity = trunc(i.quantity)
          then ceil(round(i.quantity * v_factor, 2)) else round(i.quantity * v_factor, 2) end) || ' ' || i.unit
        || coalesce(' (about ' || round(i.price_egp * v_factor) || ' EGP)', ''),
      v_list, v_task, row_number() over (order by i.name), 'none', false, 'none', '{}'
    from public.grocery_items i where i.user_id = p_user;

  insert into public.grocery_runs (user_id, task_id, period, period_start, period_end, repeat)
    values (p_user, v_task, p_period, p_start, v_end, p_repeat);

  return jsonb_build_object('task_id', v_task, 'created', true);
end;
$$;

revoke all on function public.create_grocery_list(date, text, boolean, uuid) from public, anon;
grant execute on function public.create_grocery_list(date, text, boolean, uuid) to authenticated, service_role;

-- Ticking off a repeating grocery task creates the next period's task. Done here
-- because task recurrence does not copy subtasks, and so every app behaves alike.
create or replace function public.repeat_grocery_list()
returns trigger language plpgsql security invoker set search_path = public as $$
declare
  v_run public.grocery_runs%rowtype;
  v_start date;
begin
  select * into v_run from public.grocery_runs where task_id = new.id and repeat;
  if not found then return new; end if;
  v_start := v_run.period_end;
  -- Ticked off long after the fact: skip periods that are already over.
  while (case v_run.period
      when 'weekly' then v_start + 7
      when 'biweekly' then v_start + 14
      else (v_start + interval '1 month')::date end) <= current_date loop
    v_start := case v_run.period
      when 'weekly' then v_start + 7
      when 'biweekly' then v_start + 14
      else (v_start + interval '1 month')::date end;
  end loop;
  perform public.create_grocery_list(v_start, v_run.period, true, v_run.user_id);
  return new;
exception when others then
  -- Completing a task must never fail because of the next list.
  raise warning 'Next grocery list not created: %', sqlerrm;
  return new;
end;
$$;

drop trigger if exists repeat_grocery_list on public.tasks;
create trigger repeat_grocery_list
  after update of is_completed on public.tasks
  for each row
  when (new.is_completed and old.is_completed is distinct from true
        and new.parent_id is null and new.is_wont_do is not true)
  execute function public.repeat_grocery_list();
