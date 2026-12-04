# Needs the user's approval (not done by the loop)

## A1: apply migration `supabase/migrations/20261204000000_biometrics_day_meals.sql`
Why: "swap for this day" and history-safe "change the plan" need table `day_meals` and function
`replace_plan_meal`. Additive only (new table + function). Until applied, meal options can be browsed
but not applied. Tested on in-memory Postgres (PGlite), not on Supabase.
Command (user runs it): `supabase db push` from the repo after merging, or paste the file into the SQL editor.
