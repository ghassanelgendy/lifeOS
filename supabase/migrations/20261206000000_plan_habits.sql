-- Health plan items (gym, meals, fasting) as habits.
-- Additive and safe to run twice. Until it is applied the app hides the feature.

-- yyyy-MM-dd -> {due, time, label, meals}, plus "prefs". Written by the app; null for every other habit.
alter table public.habits add column if not exists plan_schedule jsonb;

-- Merges dates into one habit in a single statement, so two devices cannot lose each other's:
-- p_fill only adds what is missing (history), p_set overwrites. Entries older than 400 days go.
create or replace function public.merge_plan_schedule(
  p_habit_id uuid,
  p_set jsonb default '{}'::jsonb,
  p_fill jsonb default '{}'::jsonb
)
returns void
language sql
security invoker
set search_path = public
as $$
  update public.habits h
  set plan_schedule = (
        select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb)
        from jsonb_each(
          coalesce(p_fill, '{}'::jsonb) || coalesce(h.plan_schedule, '{}'::jsonb) || coalesce(p_set, '{}'::jsonb)
        ) e
        where e.key = 'prefs' or e.key >= to_char(current_date - 400, 'YYYY-MM-DD')
      ),
      updated_at = now()
  where h.id = p_habit_id
    and h.user_id = auth.uid();
$$;

revoke all on function public.merge_plan_schedule(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.merge_plan_schedule(uuid, jsonb, jsonb) to authenticated;

-- For the server functions: only the asked dates of the asked plan habits, so the whole schedule is
-- not sent every time. Habits without a schedule are not returned.
create or replace function public.habit_plan_days(p_habit_ids uuid[], p_dates text[])
returns table (id uuid, days jsonb, prefs jsonb)
language sql
stable
security invoker
set search_path = public
as $$
  select h.id,
         (select coalesce(jsonb_object_agg(d, h.plan_schedule -> d), '{}'::jsonb)
            from unnest(p_dates) d
           where h.plan_schedule ? d),
         coalesce(h.plan_schedule -> 'prefs', '{}'::jsonb)
  from public.habits h
  where h.id = any (p_habit_ids)
    and h.plan_schedule is not null;
$$;

revoke all on function public.habit_plan_days(uuid[], text[]) from public, anon, authenticated;
grant execute on function public.habit_plan_days(uuid[], text[]) to service_role;

-- Daily adherence: a plan habit counts on the days its schedule says it is due.
create or replace view public.analytics_daily_habits as
with
habit_users as (
  select user_id, min(created_at::date) as first_date
  from public.habits
  where user_id is not null
  group by user_id
),
log_users as (
  select h.user_id, min(hl.date::date) as first_date
  from public.habit_logs hl
  join public.habits h on h.id = hl.habit_id
  where h.user_id is not null
  group by h.user_id
),
prayer_users as (
  select user_id, min(created_at::date) as first_date
  from public.prayer_habits
  where user_id is not null
  group by user_id
),
user_bounds as (
  select
    user_id,
    least(min(first_date), current_date) as start_date,
    current_date as end_date
  from (
    select * from habit_users
    union all
    select * from log_users
    union all
    select * from prayer_users
  ) u
  group by user_id
),
days as (
  select
    b.user_id,
    gs::date as date
  from user_bounds b
  cross join lateral generate_series(b.start_date, b.end_date, interval '1 day') gs
),
prayer_habit_ids as (
  select distinct habit_id
  from public.prayer_habits
  where is_active = true
),
scheduled_habits as (
  select
    d.user_id,
    d.date,
    h.id as habit_id,
    coalesce(h.habit_type, 'standard') as habit_type,
    greatest(coalesce(h.adherence_weight, 1), 0.01)::numeric as weight
  from days d
  join public.habits h
    on h.user_id = d.user_id
   and coalesce(h.is_archived, false) = false
   and h.created_at::date <= d.date
   and not exists (
     select 1 from prayer_habit_ids ph where ph.habit_id = h.id
   )
   and case
     -- Only plan habits carry a schedule, so a weekday an old build saved on one is ignored.
     when h.plan_schedule is not null then
       coalesce(h.plan_schedule -> to_char(d.date, 'YYYY-MM-DD') ->> 'due', 'false') = 'true'
       or exists (
         select 1 from public.habit_logs r
         where r.habit_id = h.id and r.date::date = d.date and r.completed and r.note = 'rescue'
       )
     else
       h.frequency = 'Daily'
       or (
         h.frequency = 'Weekly'
         and coalesce(array_length(h.week_days, 1), 0) > 0
         and extract(dow from d.date)::int = any(h.week_days)
       )
   end
),
habit_scores as (
  select
    sh.user_id,
    sh.date,
    count(*) filter (where sh.habit_type <> 'detox')::int as expected_count,
    count(*) filter (where sh.habit_type <> 'detox' and coalesce(hl.completed, false))::int as completed_count,
    count(*) filter (where sh.habit_type = 'detox' and coalesce(hl.completed, false))::int as detox_relapse_count,
    coalesce(sum(sh.weight) filter (where sh.habit_type <> 'detox'), 0)::numeric as expected_weight,
    coalesce(sum(sh.weight) filter (where sh.habit_type <> 'detox' and coalesce(hl.completed, false)), 0)::numeric as completed_weight,
    coalesce(sum(sh.weight) filter (where sh.habit_type = 'detox' and coalesce(hl.completed, false)), 0)::numeric as detox_penalty_weight
  from scheduled_habits sh
  left join public.habit_logs hl
    on hl.habit_id = sh.habit_id
   and hl.date::date = sh.date
  group by sh.user_id, sh.date
),
prayer_scores as (
  select
    d.user_id,
    d.date,
    count(ph.id)::int as expected_count,
    count(pl.id) filter (where pl.status in ('Prayed', 'Late'))::int as completed_count,
    count(ph.id)::numeric as expected_weight,
    count(pl.id) filter (where pl.status in ('Prayed', 'Late'))::numeric as completed_weight
  from days d
  join public.prayer_habits ph
    on ph.user_id = d.user_id
   and ph.is_active = true
   and ph.created_at::date <= d.date
  left join public.prayer_logs pl
    on pl.prayer_habit_id = ph.id
   and pl.date::date = d.date
  group by d.user_id, d.date
),
combined as (
  select
    d.user_id,
    d.date,
    coalesce(hs.expected_count, 0) + coalesce(ps.expected_count, 0) + coalesce(hs.detox_relapse_count, 0) as logs_count,
    coalesce(hs.completed_count, 0) + coalesce(ps.completed_count, 0) as completed_count,
    coalesce(hs.expected_weight, 0) + coalesce(ps.expected_weight, 0) as expected_weight,
    coalesce(hs.completed_weight, 0) + coalesce(ps.completed_weight, 0) as completed_weight,
    coalesce(hs.detox_penalty_weight, 0) as detox_penalty_weight
  from days d
  left join habit_scores hs
    on hs.user_id = d.user_id and hs.date = d.date
  left join prayer_scores ps
    on ps.user_id = d.user_id and ps.date = d.date
)
select
  user_id,
  date,
  logs_count::int,
  completed_count::int,
  case
    when expected_weight + detox_penalty_weight <= 0 then 0::numeric
    else round(greatest(0, least(100, (completed_weight / (expected_weight + detox_penalty_weight)) * 100)), 2)
  end as adherence_pct,
  expected_weight,
  completed_weight,
  detox_penalty_weight
from combined
where expected_weight + detox_penalty_weight > 0;

alter view public.analytics_daily_habits set (security_invoker = on);
