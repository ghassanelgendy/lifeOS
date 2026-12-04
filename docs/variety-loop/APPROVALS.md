# Needs the user's approval (not done by the loop)

## A1: apply migration `supabase/migrations/20261204000000_biometrics_day_meals.sql`
Why: "swap for this day" and history-safe "change the plan" need table `day_meals` and function
`replace_plan_meal`. Additive only (new table + function). Until applied, meal options can be browsed
but not applied. Tested on in-memory Postgres (PGlite), not on Supabase.
Command (user runs it): `supabase db push` from the repo after merging, or paste the file into the SQL editor.

## A2: apply migration `supabase/migrations/20261205020000_biometrics_meal_history.sql` (after A1)
Why: keeps past totals when a meal or food is edited by hand. Adds two functions only. Until applied,
edits behave as before. Tested on PGlite, not on Supabase.

## Waiting (added 2026-12-04)
- Apply migrations in order: 20261204000000, 20261205000000, 20261205010000, 20261205020000.
- Deploy edge functions process-sms and upload-screentime.
- Push, pull request, app release.
