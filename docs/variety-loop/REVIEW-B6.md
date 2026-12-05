# Review of docs/variety-loop/DESIGN-B6.md

Verdict: **approve with required changes**. The anchor-habit idea is sound against old builds. The ledger, points, completion and sync parts are not safe to implement as written.

Method: code reading against the repo, plus one experiment (PGlite in `/mnt/data/work/plan-review/pg*`). No repo edits. The production schema was not checked; all schema statements rest on repo migrations.

## Blockers

### B1. The ledger and offline upserts fail on the repo schema
T2 `writeFrozen` and T16 `habit_logs set` use `upsert({onConflict:'habit_id,date'})`. The only unique index is partial: `habit_logs_habit_id_date_uidx ... where habit_id is not null` (`supabase/migrations/20260314000002_habits_detox_first_class.sql:115`).
Experiment (`pg17/t.mjs`):
- nullable `habit_id`, PG 16.4 / 17.5 / 19: bare `ON CONFLICT (habit_id,date)` gives `42P10`.
- `habit_id NOT NULL` (as in the base schema): 16.4 and 17.5 still give `42P10`. Only 19 accepts it.
PostgREST cannot send the index predicate. No existing code upserts on these columns, so nothing proves it works. Consequences: nothing is ever frozen, and a queued offline tick is retried forever (`processOfflineQueue` keeps failures).
Fix: add a migration with a non-partial unique index on `habit_logs(habit_id,date)` (so "client features need no migration" is false), or write with select then insert and treat `23505` as success.

### B2. Anchor points use the raw row, so the streak is always 0
`adjustPointsForHabitLog` reads `habits.select('*')` online (`useHabits.web.ts:337`) or the raw query cache offline (`:352`). The row has `week_days:[-1]` and no `planDay`, so `getHabitStreak` returns 0. Anchors never get a streak bonus, and the ledger text says "Streak: 0 days". T5 and T6 never mention this function. Require hydration there (both files) and a test.

### B3. Freezing from stale or failed data writes permanent wrong history
T11 waits for "user, plan, remoteUiSettingsReady". 
- The plan, overrides and day meals come from the persisted cache at once (30 min staleTime, persister), possibly days old.
- `remoteUiSettingsReady` becomes true even when the settings load **failed** or the session is offline (`useUserAppSettingsSync.ts`, `finishLoad()` on error). `skippedWorkoutDays` may then be stale.
- Rows are written with `ignoreDuplicates`, so the first wrong writer wins forever.
Require: freeze only when online, settings loaded successfully (add a separate flag), and plan, overrides, day meals and plan logs were fetched successfully in this session. T4 `ready` must mean that.

### B4. `clearMarksFrom` rewrites far more history than intended
T10 calls it on skip, unskip, save override and clear override with `from = selected`. TodayView allows any past date to be edited. Changing one override 50 days back deletes and re-derives 50 days of markers from the **current** plan, contradicting "plan edits never rewrite markers". An override affects only its own date (delete exactly D). Only skip and unskip shift later days. It should also touch only the affected anchor (a skip affects gym only). Dates older than 60 days that are cleared are never refrozen.
Offline, the clear does nothing and nothing retries it, so a skip of yesterday made offline leaves `plan:due` and breaks the streak. Remote skips pulled by T11 step 4 do not clear either.

### B5. Two-way completion destroys or fabricates meal data
- Unticking the Meals habit deletes every meal log of that date. The habit can be toggled with one tap in Habits, Tasks, Dashboard and Weekly Planner, including meals ticked one by one. Retick restores the **current** planned set, not what was deleted (a day-kind change or swapped plan loses ids).
- Streak rescue calls `logHabit` with `note:'rescue'` and no `skipPlanMirror` (`Habits.web.tsx:276` and `:1681`, same in iOS). It would log all planned meals as eaten for a missed day, which is invented data.
- Ticking a past day logs today's plan as what was eaten then.
Required: rescue never mirrors. Untick should not delete meal logs without a confirm (or only removes ids the habit tick itself added). State whether past-date ticks mirror at all.

### B6. Skip made from a notification can be silently reverted
`useUserAppSettingsSync.flush` sets `pendingJson=null` **before** the upsert and does not retry on error. An offline "Not going" leaves no pending flag, so T11 step 4 then overwrites it with the stale remote list. Required: a dirty flag that stays set until a save succeeds, retry on reconnect, and never apply remote while dirty. Apply the remote value without triggering a save (`applyingRemote`).
`planPrefs` in the whole-blob settings is worse: T11 never re-pulls it, any other device saving a theme overwrites it, and older builds drop the key on save. Store lead time, per-meal times and eve settings somewhere row-based (anchor row or new column), or merge on save.

### B7. The plan log query exceeds the PostgREST row cap and costs egress
3 anchors x 400 days is up to 1200 rows; Supabase returns 1000 by default (no override in `config.toml`), with no stated order, so marks vanish at random and streaks change. Order by date desc and page, or shorten to 365 days with `.range()`.
The query sits under `['habit-logs']`, so every habit toggle refetches it, and so does the unfiltered `invalidateQueries()` every 120 s in `App.ios.tsx`. Because `version` is part of the streak, rescuable and insight keys, each change also refetches those and creates new persisted cache entries. Define `version` as a content hash of schedule inputs (plan, overrides, skips, day meals, marks, today), not of completions or `dataUpdatedAt`. Fix UX item 7 before or with this feature.

## High

H1. **T17 is wrong.** `Analytics.tsx:312` is the time-travel view. T6 writes `plan:due` / `plan:rest` on **completed** rows too, so "drop notes starting with plan:" hides completed gym days. Without any filter, rest markers show as missed. Correct rule: drop only `!completed && note in ('plan:rest','plan:skipped')`.

H2. **Rescue marker.** `rescue` replaces the `plan:due` note. `marksFromLogs` does not treat it as a mark, so a rescued day falls back to live derivation and can stop being due after a plan edit. T18 SQL handles `rescue`; the client must map it to due. T6 also collapses `skipped` into `due|rest`.

H3. **Re-enable resets `created_at`.** That erases all earlier history from streaks, insights, Analytics and the SQL view, not only the gap. Do not touch `created_at`; write `plan:rest` markers over the disabled gap.

H4. **`useHabits` hydration contract.** Returning `{...query, data: hydrated}` needs `hydrated` memoised and referentially stable, or the notification effects that depend on `habits` loop. Spreading the result also defeats React Query tracked properties (more rerenders). `useLogHabit` and `writeMealsForDay` need an occurrence and planned meal ids, but T6 never says where the mutation gets them (it must not rely on the visible week; it needs data for the target date).

H5. **T15 can block every reminder.** "Do not sync until ready" with a plan query that errors (offline first run, missing table) stops task and prayer reminders too. On error: sync the others and exclude pending health reminders from the cancel. T13/T14 must add `health` items to the cancel/keep rules explicitly.

H6. **T10 meal mirror race.** `mealsComplete(meals, nextIds)` uses cached ids; two quick ticks compute from the same base and leave the habit unticked. Compute from an optimistic meal-log cache or reread after the write. T11 only repairs upward.

H7. **Duplicate points.** Two devices running T11 step 2 or draining an action can both read "not completed" and both insert points. Points are also inserted before the log write succeeds. Write the log first, and pay only when the write reports a state change (conditional update returning rows).

## Sentinel `week_days:[-1]`: reader and writer audit

| Reader or writer | Result |
|---|---|
| `isHabitScheduledForDate` (web, iOS, nativeBridge, desktop), `habitMatchesDay` | never due, safe |
| Tasks.web / Tasks.ios filter | `includes(dow)` false, safe |
| `habit-notifications-dispatch` | `includes` false, safe |
| `calendar-feed` (`:430-437`) | non-empty array, never due, safe |
| `extension/lib/supabaseClient.js:414` | hidden, safe |
| `analytics_daily_habits` | never expected, safe |
| Check constraints / triggers | `integer[]` with no check; `set_user_id` triggers only |
| WeeklyPlanner, WeeklyAdherence, old Insights | not scheduled, safe |
| `HabitStatsModal` | **not plan-aware**: 7/30/90 rates divide by calendar days, best streak requires consecutive days. Missing from T5/T8 |
| Old build edit form (`Habits.*` `handleOpenModal`/submit) | preserves `-1`, but toggling a weekday saves `[-1,1]` (old builds, push and ICS then treat it as a Monday habit; T18 `= array[-1]` fails); switching to Daily leaks it everywhere. Key all logic on the id, use `-1 = any(week_days)` or the id in SQL, and heal the row on sync |
| Settings archived "Restore" | unarchives an anchor outside the new hook; fine only if nothing depends on the reset (see H3) |
| Old build Habits list | shows three never-due rows that can be archived. Acceptable, document it |
| usePrayerHabits dedupe delete, useAzkar, qadaaSync | title based, anchor titles do not match |

`uuid` is a dependency (`^14`) and has `v5`. T19/T20 call planRules "dependency-free" but the server also needs v5 and `PLAN_NS`; name the Deno import and add a fixed-vector test for the id.

## Notifications

- 60 on iOS leaves 4 snooze slots, but snoozes are unbounded once T14 preserves them. Pass `max = 64 - pendingSnoozes`.
- Floors sum to 48; say what happens to a group with fewer items (redistribute) and add `snoozes` to the test.
- Keeping iOS snoozes also affects task, habit and prayer snoozes: cancel those whose item is now completed too.
- New action types must be added to the single existing `registerActionTypes` array, not registered in a second call.
- The action queue needs `userId`, de-duplication, an expiry and a rule for failure (keep and retry). Session expiry is not "sign out".
- T19: load plan and settings only for users who have an anchor with reminders on, or the per-minute cron adds real egress.

## UX defects 1-9

| # | Status | Notes |
|---|---|---|
| 1 | Confirmed (against repo migrations) | `done`/`late` written at `nativeBridge.ts:930-936`; check allows Prayed/Missed/Skipped/Late; `:513` compares `done`/`late` so logged prayers are re-notified. Fix both and map to `Prayed`/`Late` |
| 2 | Confirmed by code | iOS chain in `App.ios.tsx` has no `habits` host. Device behaviour not tested |
| 3 | Confirmed, small nuance | No resume trigger. The 120 s and foreground invalidation reschedules only if data actually changes (structural sharing) |
| 4 | Confirmed | `replaceableReminders` returns all on iOS; 20+15+15+14 = 64; habits capped at 15 (also on Android) |
| 5 | Confirmed | No offline queue in `useLogHabit` / `useToggleMeal`; Done handlers never check `{error}` for tasks and habits |
| 6 | Confirmed | `usePushNotifications.ios.ts:77` cancels `[]`; `lifeos-general` is created nowhere (also `usePushNotifications.web.ts:116`). Android disable also gets rescheduled by the next sync: there is no persisted "reminders off" flag, which the fix needs |
| 7 | Confirmed | Unfiltered `invalidateQueries()` in both branches, every 120 s and on visibility. "Reschedule churn" is overstated |
| 8 | Confirmed | `useMemo(() => new Date(), [])`; UTC date with local time. Fix list is incomplete: the UTC postpone pattern is also in `Tasks.web.tsx:648, 1953` (Android uses Tasks.web), and the frozen `today` is also at `DashboardQuickView.web.tsx:591` |
| 9 | Confirmed | Hard-coded English action titles; language chosen by `isArabic(title)`; prayer text always English |

Items 10-15 were only spot checked (iOS onboarding is the web stub, widget not in `project.pbxproj`, zoom disabled): consistent with the claims.

## A materially simpler design

Keep the anchor rows and sentinel, but **materialise the schedule as data on the anchor row**: one migration adding `habits.plan_schedule jsonb`, a map of date to `{due, time, label}` for about 400 days back and 30 ahead, written by the client whenever the plan inputs change (past entries are never overwritten, except the explicit date edits).

- `isHabitScheduledForDate` reads the row. `select('*')` paths (points, streaks, rescuable streaks) work with no hydrator, no `planDay` function on `Habit`, no `version` keys.
- No `completed=false` marker rows in `habit_logs`, so no ledger module, no 1000-row query, no Analytics filtering, no B1 conflict problem for freezing, no rescue-note collision.
- Web push, ICS and the SQL view read the same column: T19's Hijri port and parity test and most of T20 disappear.
- Costs: one migration is needed before the feature works (B1 needs one anyway); server data covers only 30 days ahead if the app stays closed; concurrent writers must merge past keys (an RPC with `jsonb ||` in the right order does this); B3 still applies to the writer.

If the designer keeps the ledger, B1-B4 and B7 must all be specified.

## Tasks a weak coding agent will get wrong

| Task | Specify |
|---|---|
| T2 | conflict handling (B1), batch size, what `ready`/fresh means, exact delete filter, row shape |
| T4/T5 | stable memoisation, `version` definition, behaviour while not ready or on error (streaks must show loading, not 0), `adjustPointsForHabitLog`, `HabitStatsModal` |
| T6 | data source for occurrence and meals inside the mutation; offline behaviour of "read current log"; rescue; past dates; write order against points; meal-log invalidation |
| T7 | read archived anchors (`useHabits` filters them); no `created_at` reset; heal a modified sentinel |
| T10 | which anchor and dates each action clears; race in `nextIds`; "saving a set" hook point is `useSaveSets` success, including offline |
| T11 | dirty-settings flag, fresh-data gate, single-flight so resume and date change do not run twice |
| T12 | "find all 25 `isIcal` branches" per file is not a spec. List them, or add one `isReadOnlyEvent` helper and a test per action, including drag and resize |
| T13/T14/T15 | pending-notification keep/cancel matrix, error path (H5), snooze budget, queue schema |
| T16 | conflict target (B1); `meal_logs set` for a deleted meal fails its FK forever, so drop permanent errors; ordering against a later online write; offline points; T6 offline path depends on this task, so ship it with T1-T10 or disable anchor ticks offline |
| T17 | corrected filter (H1) |
| T18 | tolerate modified sentinel; state that unticked today is absent until a marker exists |
