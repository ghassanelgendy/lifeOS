# Health plan as native Habits, Tasks, Calendar and notifications: design and plan

All paths are under `/mnt/data/work/lifeOS-planhabit` (branch `feat/plan-as-habits`). This was a read-only study; nothing was run or edited. The Supabase MCP server failed to connect, so schema statements come from the repo migrations only.

## 0. What exists today

- **Habits:** `habits` plus `habit_logs`, unique on (habit_id, date). "Is it due?" is `isHabitScheduledForDate(frequency, week_days)`, duplicated in `src/hooks/useHabits.web.ts:27`, `useHabits.ios.ts:26`, `src/lib/nativeBridge.ts:207` and `src/hooks/useDesktopLocalNotifications.ts:73`. `habitMatchesDay` in `useDashboardUpcomingItems.ts:32` is a fifth variant. Android re-exports the web hooks. Streaks are computed on the client (`getHabitStreak`, 365 days back, from `created_at`). Points are awarded inside `useLogHabit`.
- **Tasks:** habits with `show_in_tasks` become pseudo tasks `habit-<id>` (`Tasks.web.tsx:830`, `Tasks.ios.tsx:1185`).
- **Calendar:** `calendar_events` rows are expanded on the client. `supabase/functions/calendar-feed` builds the ICS feed.
- **Notifications:**
  - iOS and Android use Capacitor local notifications through `syncAllLocalNotifications`, which cancels everything and reschedules 7 days. iOS calls it from `App.ios.tsx:218-236`, Android from `components/AndroidNotifications.tsx`. Android starts from `App.ios.tsx`.
  - PWA uses web push from the Edge Function `habit-notifications-dispatch` and `src/sw.ts`.
  - Desktop polls in `useDesktopLocalNotifications`.
- **Widgets:** Android has none. iOS `ios/App/DashboardWidget` is a static launcher, and it is not referenced in `project.pbxproj`, so it is not built.
- **Plan:** `resolveDay(date, plan, override, skipped)` in `src/lib/bioPlan.ts`. Completion exists for meals (`meal_logs`) and sets (`set_logs`). There is no "workout done" or "fast kept" record. `skippedWorkoutDays` lives in `useUIStore` and syncs through `user_app_settings.settings`.

## 1. Recommended architecture: materialised anchor habits with a derived schedule

**One real `habits` row per opted-in category** (`gym`, `meals`, `fasting`). **The per-date schedule, time and label are derived** from the plan by one pure function. No per-date task rows, no `calendar_events` rows, no new tables.

Rejected options:
- **Purely virtual items:** logs, streaks, points, adherence, tick UI and offline would all need rebuilding.
- **Per-date materialised tasks or events:** every plan edit, skip or Hijri change would mean mass rewrites, with two completion stores.

### 1.1 Anchor row
- **Id:** deterministic, `uuidv5(userId + ':' + source, PLAN_NS)`. Two devices cannot create duplicates, and every client and server can recognise the row without a new column.
- **Schedule sentinel:** `frequency: 'Weekly'`, `week_days: [-1]`. Old app builds, the undeployed push function, the ICS feed and the SQL view all read this as "never due". So nothing leaks or misfires before the new code or server work lands.
- **Settings reuse existing columns:**

| Setting | Column |
|---|---|
| Opt in or out | row exists / `is_archived` |
| Habit or Task | `show_in_tasks` (false = Habit, true = Task) |
| Reminders on | `notify_enabled` |
| Meals "log your meals" time | `notify_time` (default 21:00) |

- **"Task" mode:** shown in Tasks and hidden from the Habits lists. Storage, streak, points, calendar and reminders are identical. Both modes show on Today and Calendar.

### 1.2 Derived day

| Category | Due when | Time | Label |
|---|---|---|---|
| gym | `resolveDay().workout` is not null | `gymTime` | workout name |
| meals | that day has planned meals | none (`notify_time` for the summary reminder) | "k meals" |
| fasting | `resolveDay().fasting` (Hijri, white days, weekdays, forbidden Eid and Tashreeq days, overrides) | Maghrib | fasting reason |

### 1.3 Two-way completion (one canonical store per fact)

| Fact | Canonical store | Habit tick does | Health screen does |
|---|---|---|---|
| Meal eaten | `meal_logs` | tick: log all planned meals; untick: delete that date's meal logs | after each meal tick, habit = "all planned meals eaten" |
| Workout done | the gym anchor's `habit_logs` row | marks done. Never invents sets (that would corrupt progression) | "Workout done" button; saving any set marks done. Removing sets never unticks |
| Fast kept | the fasting anchor's `habit_logs` row | marks kept | "Fast kept" button |

- The mirror runs on the client in one place, because Postgres cannot resolve the Hijri plan.
- The Health-to-habit direction passes `skipPlanMirror`, so unticking one meal does not delete the others.
- Points are only adjusted when `completed` actually changes. Today `useLogHabit` adjusts even on a repeat write.
- If a category is not opted in, the Health screen behaves exactly as now.

### 1.4 Streaks, rest days, skips, plan edits
- Rest, skipped and non-fasting days are not due. They neither add to nor break a streak. A completion on such a day counts as make-up credit in insights (existing behaviour).
- Today and the pre-06:00 grace period keep their existing rules.
- **History must not change when the plan changes.** `habit_logs.note` is the ledger, with values `plan:due`, `plan:rest`, `plan:skipped`.
  - On app open, past dates without a row (from `created_at`, at most 60 days) get `completed=false` plus a marker.
  - Past dates read the marker. Today and future are derived live.
  - Plan edits never rewrite markers.
  - Explicit per-date actions (skip, unskip, change or reset a day on date D) delete incomplete marker rows with `date >= D` and `date <= today`, then freeze again.
  - "Reset schedule" leaves history alone.
- A missed fast with a valid reason uses the existing "Change this day: Not fasting".
- Plan edits, skips and overrides change the React Query data or the store. The notification sync depends on them and already cancels then reschedules, so nothing stale survives.
- Disable archives the anchor (history kept). Re-enable unarchives and resets `created_at`, so the disabled gap does not count.

### 1.5 Notifications
- **Types:**
  - Gym: 30 minutes before `gymTime`. Actions: Done, Not going, In 30 min.
  - Meals: one summary at `notify_time`, skipped if all logged. Optional per-meal reminders (off by default). Actions: All eaten or Eaten, In 30 min.
  - Fasting: eve reminder at 20:00, only when the previous day is not a fast day (avoids 30 Ramadan repeats). Maghrib "Did you keep your fast?" with Fast kept, In 30 min.
- **Actions** use `foreground: true`. They only enqueue `{action, source, date, mealId}` in localStorage. A mounted `PlanHabitSync` drains the queue once auth, remote settings and the plan are ready, using the normal hooks. This covers cold start, offline and points. It also stops remote settings overwriting a skip made too early.
- **iOS limit of 64:** current caps are 20+15+15+14 = 64 exactly. Replace them with one allocator: 60 on iOS (4 spare for snoozes), 100 on Android. Each category gets a floor, then the rest fills by time.
- **Horizon:** 7 days. Reminders refresh on data change, on resume and on date change. If the app is closed for more than 7 days they stop (no APNs or FCM server exists; out of scope).
- **Privacy mode:** title "Health reminder", body "Open lifeOS". Workout, meal text and fasting reason never reach the lock screen. In-app detail is blurred.
- **Android:** new permanent channel `health`.

### 1.6 Time zones, offline, analytics
- **Dates** are local `yyyy-MM-dd` and times are wall clock. A travelling user is rescheduled on resume. Web push uses `push_subscriptions.timezone`.
- **Offline:** the plan comes from the persisted query cache. Add queued "set" operations for `habit_logs` and `meal_logs`. Enabling a category needs a connection.
- **Cross-device skips:** settings load once per session and save as a whole blob. Re-pull `skippedWorkoutDays` on resume when no local save is pending. Simultaneous edits are still last-write-wins.
- **Adherence and points:** anchors count like any habit (weight 1, default points) in weekly adherence, insights, Weekly Planner and Analytics.

### 1.7 Migration and server
- **Client features need no migration.** They use only existing columns and tables.
- **One additive migration:** `supabase/migrations/20261206000000_plan_habits_analytics.sql` updates `analytics_daily_habits`. Until applied, anchors are simply absent from the SQL charts.
- **Needs Edge Function deploys (no new function):**
  - `habit-notifications-dispatch`, for PWA web push.
  - `calendar-feed`, for external calendar subscribers.
- **Native, desktop and in-app surfaces need no server work.**

## 2. Implementation tasks

Rules for every task:
- Verify with `pnpm typecheck`, `pnpm test`, `pnpm lint`.
- Edit both `useHabits.web.ts` and `useHabits.ios.ts`, and both `.web` and `.ios` routes. Android wraps web for Habits, Calendar and Tasks (check the `Tasks.android.tsx` wrapper before editing).
- No polling.

Order: T1, then T2, T3, T4 (T4 needs T1 to T3), then T5 and T6. T7 to T12 follow T6. T13 to T15 follow T4. T16 is independent. T17 to T20 come last.

**Ship T1 to T10 together.** An opt-in without T5 shows a habit that is never due.

### T1. Pure schedule: new `src/lib/planHabits.ts` and `.test.ts`
```ts
export type PlanSource = 'gym' | 'meals' | 'fasting';
export const PLAN_SOURCES: readonly PlanSource[];
export const PLAN_NS: string;               // one hard-coded random UUID, never change
export const PLAN_WEEK_SENTINEL = [-1];
export function planHabitId(userId: string, source: PlanSource): string; // v5(`${userId}:${source}`, PLAN_NS) from 'uuid'
export function planSourceOf(habitId: string, userId: string): PlanSource | null;
export type PlanMark = 'plan:due' | 'plan:rest' | 'plan:skipped';
export interface PlanOccurrence {
  source: PlanSource; date: string; status: 'due'|'rest'|'skipped'; due: boolean;
  time: string | null;      // 'HH:mm', gym only
  label: string;            // workout name, '' or fasting reason
  meals: PlanMeal[];        // meals source only, after applyDayMeals
}
export interface PlanContext {
  plan: TrainingPlan | null; overrides: DayOverride[]; skipped: readonly string[];
  dayMeals: DayMeal[]; marks: ReadonlyMap<string, PlanMark>; // key `${habitId}|${date}`
  today: string;
}
export function planOccurrence(habitId: string, source: PlanSource, date: Date, ctx: PlanContext): PlanOccurrence;
export function hydratePlanHabits(habits: Habit[], userId: string, ctx: PlanContext): Habit[];
export function parseMealTime(label: string): string | null;
```
- Add `planDay?: (date: Date) => PlanOccurrence` to `Habit` in `src/types/schema.ts`. It is a function, so JSON drops it. Add no other runtime fields to `Habit`.
- `hydratePlanHabits` returns non-anchors by identity. `planDay` memoises per date.
- For `date < today`, a mark wins over derivation. With `plan === null`, nothing is due.
- `parseMealTime` accepts only `H:mm` (optional am/pm) or `H am|pm`. "Meal 1" gives null.
- Tests: rest day; skipped day and the shift after it; override rest or workout; fasting weekday, white day, Ramadan, Eid; fasting day uses fasting meals and time; a past mark beats a changed plan; null plan; stable and distinct ids; parseMealTime cases.

### T2. Ledger: new `src/lib/planLedger.ts` and `.test.ts`
```ts
export function marksFromLogs(logs: Pick<HabitLog,'habit_id'|'date'|'note'|'completed'>[]): Map<string, PlanMark>;
export function rowsToFreeze(habits: Habit[], logs: HabitLog[], today: string, maxDays?: number /*60*/):
  { habit_id: string; date: string; completed: false; note: PlanMark }[];
export async function writeFrozen(rows): Promise<void>; // upsert {onConflict:'habit_id,date', ignoreDuplicates:true}
export async function clearMarksFrom(habitIds: string[], from: string, today: string): Promise<void>;
// delete where completed=false, note like 'plan:%', date>=from, date<=today
```
- `habits` must already be hydrated, with no marks for the dates being frozen.
- Never freeze today or dates before `created_at`. Never touch a completed row.
- Offline: do nothing.
- Tests: range bounds, existing rows untouched, rest, skipped and due marks.

### T3. Preferences: `src/stores/useUIStore.ts`, `src/lib/userAppSettings.ts`
- New persisted field: `planPrefs: { gymLeadMin: number; perMeal: boolean; mealTimes: Record<string,string>; fastingEve: boolean; fastingEveTime: string }`.
- Defaults: `30, false, {}, true, '20:00'`. Setter: `setPlanPrefs(patch)`.
- Add it to the types, `getPersistedUiSlice` and `parsePersistedUiFromRemote`. Clamp lead to 0..240, accept only valid `HH:mm`, and when the key is absent remotely leave the local value.
- Test in `userAppSettings.test.ts`.

### T4. Context hooks: new `src/hooks/usePlanContext.ts`
```ts
export function usePlanContext(enabled: boolean): { ctx: PlanContext; ready: boolean; version: string };
export function usePlanHydrator(habits: Habit[] | undefined): { habits: Habit[] | undefined; ready: boolean; version: string };
```
- Uses `useTrainingPlan`, `useDayOverrides(today-60, today+30)`, `useDayMeals` for the same range, and `skippedWorkoutDays`.
- One query `['habit-logs','plan',userId]`: the three anchor ids, last 400 days, columns `habit_id,date,note,completed`.
- Add an `enabled` argument (default true) to the three existing hooks. When no anchor is present, fetch nothing and set `ready=true`.
- `today` must update on resume and at date change (`visibilitychange`).
- `version` changes whenever any input changes.
- A `day_meals` missing table already returns `available:false`; treat it as no rows.

### T5. Make scheduling plan-aware
- `isHabitScheduledForDate` (both hook files): first line `if (habit.planDay) return habit.planDay(date).due;`. Widen the `Pick` to include `planDay`.
- `useHabits`: keep the raw query (and `idbSaveHabits`) unchanged. Return `{...query, data: hydrated}` via `usePlanHydrator`.
- `useHabitStreak`, `useHabitStreaks`, `useHabitRescuableStreaks` fetch habits themselves. Hydrate those rows and add `version` to the query key.
- `useHabitInsights` and `useWeeklyAdherence`: add `version` to the insights key. Weekly adherence already uses `useHabits`.
- `useDashboardUpcomingItems.ts`:
  - `habitMatchesDay` honours `planDay`.
  - Use the occurrence time and `title = label ? `${habit.title}: ${label}` : habit.title`.
  - Line 109: do not skip anchors that have `show_in_tasks`.
- Tests: rest days do not break a gym streak; a skipped day is neutral; the dashboard hides the gym on a rest day.

### T6. Completion mirror: new `src/lib/planCompletion.ts`, edit `useLogHabit` (both files)
```ts
export async function writeMealsForDay(userId: string, date: string, mealIds: string[], eaten: boolean): Promise<void>;
export function mealsComplete(planned: PlanMeal[], eatenIds: string[]): boolean; // false when planned is empty
```
- Add the mutation input `skipPlanMirror?: boolean`.
- When `planSourceOf(habitId, user.id)` is set:
  1. Read the current log. If `completed` is unchanged, skip points and the write.
  2. If the source is meals and not `skipPlanMirror`, call `writeMealsForDay`. Unticking deletes all that date's meal logs.
  3. If `note` is undefined, set it to `plan:due` or `plan:rest` from the occurrence.
- Invalidate `['meal-logs']` (use `MEAL_LOG_KEY` from `useFood.ts`) and `['habit-logs']`.
- Block ticks for future dates.
- Tests with a mocked supabase: tick marks all meals; the mirror flag writes none; a repeat write adds no points.

### T7. Opt-in UI: new `src/components/health/PlanIntegrationCard.tsx`, `src/hooks/usePlanHabitSettings.ts`; render in `PlanView.tsx`
```ts
useSetPlanHabit(): mutate({ source, enabled, surface?: 'habit'|'task', remind?: boolean, notifyTime?: string })
```
- Enable: `upsert` with the deterministic id, `onConflict:'id', ignoreDuplicates:true`. Then, if archived, update `is_archived=false` and `created_at=now`.
- Insert: `title` 'Gym', 'Meals' or 'Fasting'; `frequency:'Weekly'`; `week_days: PLAN_WEEK_SENTINEL`; `target_count:1`; `adherence_weight:1`; `habit_type:'standard'`; `points_value:0`; `notify_enabled:false`; `show_in_tasks:false`; a `color`; empty description.
- Disable: archive.
- Per row: `Switch`, `Segmented` Habit/Task, Reminders switch. Extra controls: gym lead minutes, meals summary time, per-meal toggle with time inputs prefilled by `parseMealTime`, fasting eve toggle and time.
- Request notification permission only when Reminders is switched on.
- On web without T18, show "Reminders arrive in the phone and desktop apps."
- Disable the controls when offline.

### T8. Habits screens: `Habits.web.tsx`, `Habits.ios.tsx`
- Filter `h.planDay && h.show_in_tasks` out of the displayed lists. Keep them in the adherence totals.
- Show the occurrence label and time under the title, blurred in privacy mode.
- Edit button or row edit on an anchor: `navigate('/health')`. Never open the edit form, which would overwrite the sentinel. In `handleOpenModal`: `if (habit?.planDay) { navigate('/health'); return; }`.
- Test: the anchor edit does not open the modal.

### T9. Tasks screens: `Tasks.web.tsx:830`, `Tasks.ios.tsx:1185`
- In the `habitTasks` filter, before the weekly logic: `if (h.planDay) return h.show_in_tasks && h.planDay(new Date()).due;`.
- Use the occurrence title and time. Keep id `habit-<id>` so the existing toggle works.
- Check that edit, delete, drag and batch paths still guard `habit-`.

### T10. Health screen: `TodayView.tsx`, `WorkoutSection.tsx`
- If the gym anchor is on and the day is due: "Mark workout done" / "Undo". Fasting equivalent: "Fast kept".
- `canSkip` also requires the gym not marked done.
- After a meal toggle succeeds, and only if the meals anchor is on and `selected <= today`: call `logHabit.mutate({habitId, date, completed: mealsComplete(meals, nextIds), skipPlanMirror:true})`.
- After saving at least one set: mark the gym done if it is not already.
- Skip, unskip, `useSaveOverride` and `useClearOverride` success: `clearMarksFrom(anchorIds, selected, today)`, then invalidate the plan log key.
- Tests: one meal unticked unticks the habit and keeps the other meal logs; a done day cannot be skipped.

### T11. Background sync: new `src/components/PlanHabitSync.tsx`; mount in `App.web.tsx` and `App.ios.tsx` next to `<AndroidNotifications />`
- Renders null. When user, plan and `remoteUiSettingsReady` are all present, once per date and on resume:
  1. Freeze (T2).
  2. For meals, today and yesterday only: if all are eaten and the habit is not done, complete it with `skipPlanMirror`. Never downgrade.
  3. Drain the action queue (T14).
  4. On resume, select `settings->skippedWorkoutDays` and apply it if there is no unsaved local change (expose a pending flag from `useUserAppSettingsSync.ts`).
- Add `App.android.test.tsx` coverage that it mounts.

### T12. Calendar: new `src/hooks/usePlanCalendarItems.ts`; `Calendar.web.tsx` (`allMergedEvents`, about line 313), `Calendar.ios.tsx`
```ts
export function planCalendarItems(habits: Habit[], logs: HabitLog[], start: Date, end: Date):
  (CalendarEvent & { isPlan: true; planSource: PlanSource; planDate: string })[];
```
- Gym: timed, 60 minutes. Fasting: all day. Meals: one item per meal with a known time, otherwise one all-day item.
- Fetch overrides and day meals for the visible range when it is outside the T4 window.
- Items are read-only. Tap goes to `/health`. Find every `isIcal` branch (25 in each file) and exclude `isPlan` from edit, delete, copy to task, complete and export.
- Show a check mark when done. Blur in privacy mode.

### T13. Reminder builder: new `src/lib/planReminders.ts` and `src/lib/notificationBudget.ts`, with tests
```ts
export interface PlanReminder { id: number; at: Date; title: string; body: string;
  actionTypeId?: 'plan-gym-actions'|'plan-meal-actions'|'plan-eaten-actions'|'plan-fast-actions';
  extra: { planSource: PlanSource; habitId: string; date: string; mealId?: string; kind: 'gym'|'meals'|'meal'|'eve'|'fast' } }
export function buildPlanReminders(i: { habits: Habit[]; logs: HabitLog[]; mealLogs: {date:string; meal_id:string}[];
  prefs: PlanPrefs; maghrib: (d: Date) => Date | null; now: Date; days: number; privacy: boolean; t: (s: string) => string }): PlanReminder[];
export function allocateBudget<T extends { at: Date }>(groups: Record<string, T[]>, floors: Record<string, number>, max: number): T[];
```
- Only anchors with `notify_enabled`. Skip completed dates and eaten meals, past times and days that are not due.
- Id: hash of `plan-${source}-${kind}-${date}-${mealId ?? ''}`.
- A gym lead that crosses midnight is allowed.
- Floors: prayers 10, tasks 12, habits 10, health 10, events 6.
- Maghrib uses `adhan` with the same method as `nativeBridge`.
- Tests: privacy text; skip removes the gym reminder; no repeated eve reminders in Ramadan; budget never above max; unused floors are redistributed.

### T14. Native wiring: `src/lib/nativeBridge.ts`, `src/lib/androidNotifications.ts`, `AndroidNotificationSettings.tsx`
- Add the trailing argument `plan?: Omit<Parameters<typeof buildPlanReminders>[0],'maghrib'|'now'|'days'|'t'|'privacy'>`.
- Exclude `h.planDay` from the generic habit loop. Replace the four `slice` caps with `allocateBudget`.
- Register the action types: `plan-gym-actions` (done, skip, snooze30), `plan-meal-actions` (done "All eaten", snooze30), `plan-eaten-actions` (done "Eaten", snooze30), `plan-fast-actions` (done "Fast kept", snooze30). All foreground.
- In the listener, handle `extra.planSource` **before** the `extra.habitId` branch and return. Snooze reschedules. done and skip push to `lifeos_plan_actions` and dispatch `lifeos:planAction`.
- Skip is ignored if the date is already done. A meal action with `mealId` logs that meal only.
- `channelForExtra`: `planSource` gives `'health'`. `routeForExtra`: `planSource` gives `/health`, checked first.
- Add channel `{id:'health', name:'Gym, meals and fasting', description:'Reminders from your health plan', importance:3}` and its icon.
- iOS tap: make `lifeos://health` and `lifeos://habits` work (add both hosts to the `App.ios.tsx` deep-link chain and `androidShortcuts.ts`).
- Make `replaceableReminders` and `snoozedExtra` keep snoozes on iOS too. A snooze for a now completed or skipped plan item must be cancelled.

### T15. Callers: `App.ios.tsx:218-236`, `AndroidNotifications.tsx`, `useDesktopLocalNotifications.ts`
- Do not sync until the plan context is `ready`; otherwise plan reminders are cancelled.
- Add dependencies: plan `version`, `planPrefs`, privacy, language, meal logs for the next 7 days.
- Add a resume revision on iOS (copy the Android one).
- On sign out, clear the action queue.
- Desktop: exclude anchors from the habit loop and fire `buildPlanReminders` items in its existing 15-minute window.

### T16. Offline: `src/lib/offlineSync.ts`, `useHabits.*`, `useFood.ts`
- New queue ops:
  - `{entity:'habit_logs', op:'set', payload:{habit_id,date,completed,note?,completed_at}}`, replayed as upsert on `habit_id,date`.
  - `{entity:'meal_logs', op:'set', payload:{user_id,date,meal_ids,eaten}}`.
- Both mutations use `networkMode:'always'` with an optimistic cache write, following `useSaveSets`.
- Replay in order, last write wins.
- Tests like `useWorkouts.test.tsx`.

### T17. Remaining writers and readers
- `WeeklyPlanner.tsx` (about lines 575-615) writes `habit_logs` directly: use `useLogHabit` for anchors.
- `Analytics.tsx:312`: drop notes starting with `plan:`.

### T18. Migration `20261206000000_plan_habits_analytics.sql`
- Copy the whole `analytics_daily_habits` definition from `20260505000002_prayer_logs_late_status.sql`.
- In `scheduled_habits`, add one alternative to the schedule predicate:
```sql
or (h.week_days = array[-1] and exists (select 1 from public.habit_logs l
    where l.habit_id = h.id and l.date = d.date
      and (l.note = 'plan:due' or (l.completed and l.note = 'rescue'))))
```
- Keep the columns identical and re-run `alter view ... set (security_invoker = on)`.

### T19. Web push (server)
- New `supabase/functions/_shared/planRules.ts`: dependency-free port of `toHijri`, `plannedFasting` and the `resolveDay` due and time logic.
- New `src/lib/planRules.parity.test.ts`: compare both over 400 days with skips and overrides.
- `habit-notifications-dispatch`:
  - Compute the three anchor ids per user and remove them from the generic path.
  - Load plan, today's and tomorrow's overrides, meal logs, anchor logs, and `settings` (`skippedWorkoutDays`, `planPrefs`, `privacyMode`, `language`, prayer lat/lng).
  - Apply the T13 rules in the subscription time zone. Payload `route:'/health'`.
  - Missing tables mean skip silently.
- No action buttons on web.

### T20. ICS feed: `calendar-feed/index.ts`
Recognise anchor ids and emit gym and fasting events for the existing window from `planRules`, instead of the habit loop. Categorise them under habits.

### T21. Strings and docs
- New `src/lib/i18n/phrases/plan-habits.json`, format `{"English": ["ar","ar-EG"]}`. Grep first and omit keys that already exist.
- The notification builder must `await` the phrase loader when the language is not English.
- Update `PRD.md`, `CODEBASE_SRS.md`, `CODEBASE_DOCUMENTATION.md` (required by `.agents/AGENTS.md`).

```json
{
 "Gym": ["النادي الرياضي","الجيم"],
 "Meals": ["الوجبات","الأكل"],
 "Fasting": ["الصيام","الصيام"],
 "Show in my day": ["إظهارها في يومي","ظهّرها في يومي"],
 "Habit": ["عادة","عادة"],
 "Task": ["مهمة","تاسك"],
 "Reminders": ["التذكيرات","التنبيهات"],
 "Remind me before the gym (minutes)": ["ذكّرني قبل التمرين (بالدقائق)","فكّرني قبل الجيم (بالدقايق)"],
 "Time to log meals": ["وقت تسجيل الوجبات","ميعاد تسجيل الأكل"],
 "Remind me for each meal": ["ذكّرني بكل وجبة","فكّرني بكل وجبة"],
 "Evening reminder before a fast": ["تذكير مساءً قبل يوم الصيام","فكّرني بالليل قبل يوم الصيام"],
 "Reminders arrive in the phone and desktop apps.": ["تصل التذكيرات في تطبيقي الهاتف وسطح المكتب.","التنبيهات بتوصل على تطبيق الموبايل والكمبيوتر."],
 "Mark workout done": ["تسجيل إتمام التمرين","خلّصت التمرين"],
 "Fast kept": ["أتممت الصيام","صمت الحمد لله"],
 "All eaten": ["تناولت الكل","أكلت كله"],
 "Eaten": ["تم تناولها","أكلتها"],
 "Not going": ["لن أذهب","مش رايح"],
 "In 30 min": ["بعد 30 دقيقة","كمان نص ساعة"],
 "Gym soon: {0}": ["موعد التمرين يقترب: {0}","الجيم قرّب: {0}"],
 "Log your meals": ["سجّل وجباتك","سجّل أكلك"],
 "Time for your meal: {0}": ["حان وقت وجبتك: {0}","ميعاد أكلك: {0}"],
 "Fasting tomorrow": ["غدًا يوم صيام","بكرة صيام"],
 "Did you keep your fast?": ["هل أتممت صيامك؟","كمّلت صيامك؟"],
 "Health reminder": ["تذكير صحي","تنبيه صحي"],
 "Open lifeOS": ["افتح lifeOS","افتح lifeOS"],
 "Gym, meals and fasting": ["التمرين والوجبات والصيام","الجيم والأكل والصيام"],
 "Reminders from your health plan": ["تذكيرات من خطتك الصحية","تنبيهات من خطة صحتك"]
}
```
Existing keys already cover "Done", "Undo skip" and "Not going today" in part; do not duplicate them.

## 3. Android and iOS UX improvements, ranked by value for effort

Effort: S is under half a day, M is 1 to 2 days, L is 3 days or more. Items 1 to 6 are defects found by reading the code, not reproduced on a device.

| # | Improvement | Evidence | Value | Effort |
|---|---|---|---|---|
| 1 | Prayer "Done" from a notification writes `done`/`late`, but the DB allows only Prayed, Missed, Skipped, Late. The write fails. Prayers already logged are also still re-notified. | `src/lib/nativeBridge.ts:513, 633-680, 930-936`; `supabase/migrations/20260505000002_prayer_logs_late_status.sql:16-17` | Very high | S |
| 2 | Tapping a habit or prayer reminder on iOS opens `lifeos://habits`, which the iOS deep-link chain does not handle. Replace the `window.location.href` reloads with router navigation, as Android does. | `nativeBridge.ts:808-820`; `App.ios.tsx:286-345` | High | S |
| 3 | iOS reminders reschedule only when data changes. There is no resume or new-day trigger, so the 7-day window runs down. | `App.ios.tsx:218-236` against the resume listener in `AndroidNotifications.tsx` | High | S |
| 4 | iOS snoozes are wiped by the next sync. The caps total exactly 64, leaving no room for them. Only 15 habit reminders fit, about 3 days with 5 daily habits. | `androidNotifications.ts:92-100`; `nativeBridge.ts:313, 434, 475, 537` | High | S/M (T13, T14) |
| 5 | Habit and meal ticks are not queued offline and are lost if the app is killed. Notification "Done" writes ignore returned errors. | `useHabits.web.ts:415-420`; `useFood.ts:89-93`; `nativeBridge.ts:835-895` | High | M (T16) |
| 6 | Turning reminders off on iOS cancels an empty list, and the next sync schedules everything again. The Android test notification uses channel `lifeos-general`, which is never created. | `usePushNotifications.ios.ts:77`; `usePushNotifications.android.ts:128` | High | S |
| 7 | The iOS app invalidates every query every 120 s and on each foreground. This costs battery, data and egress budget and causes reschedule churn. It affects Android too. | `App.ios.tsx:414-427, 530-534` | High | S |
| 8 | "Today" is frozen on the dashboard after midnight. Postpone writes a UTC date with a local time, so the date can be wrong just after midnight in Cairo. | `DashboardQuickView.ios.tsx:523, 756`; same pattern at `Tasks.ios.tsx:1023, 2255` | High | S |
| 9 | Notification buttons are English only, and the text language follows the item title, not the app language. | `nativeBridge.ts:305, 361, 730-760` | High for Arabic users | M |
| 10 | iOS asks for badge and notification permission at launch without context. Android has an onboarding screen; iOS has a web stub. | `nativeBridge.ts:111-127`; `PermissionsOnboarding.ios.tsx:1-2` | Medium-high | M |
| 11 | iOS habit rows have an edit target of about 20 px inside a tap-to-complete row, and table actions are visible only on hover. Use swipe or long press and 44 pt targets. | `Habits.ios.tsx:970, 1182` | Medium-high | M |
| 12 | Health Connect workouts are synced natively but nothing in `src` reads `health_workouts`. Offer to auto-complete the gym habit. | `android/.../HealthSync.kt:235-249` | High | M (after T6) |
| 13 | Workout logging shows rest seconds but has no rest timer, haptic or background alert. | `components/health/WorkoutSection.tsx:87` | Medium-high | M |
| 14 | No usable home-screen widget: Android has none and the iOS one is a launcher outside the Xcode project. Build a "Today" widget with tick actions. | `ios/App/DashboardWidget/DashboardWidget.swift`; `project.pbxproj` (no reference); `AndroidManifest.xml` (no widget receiver) | High | L |
| 15 | Zoom is disabled, which blocks low-vision users on iOS. Keep 16 px inputs and allow scaling, or add an iOS text-size setting. | `index.html:38`; `index.ios.css:238` | Medium | S/M |

Item 1 is worth shipping on its own before the integration.

## 4. Open questions for the user

1. **Meals granularity:** one daily "Meals" habit, or one habit per meal? Recommended default: one habit, done when all planned meals are ticked, with optional per-meal reminders. Per-meal habits would break whenever the plan or the fasting meal set changes.
2. **Skips and streaks:** should "Not going" stay neutral however often it is used? Recommended default: yes, matching your slide-forward design. The streak does not grow, and the skip stays visible in history.
3. **Score impact:** should gym, meals and fasting earn points and count in adherence like other habits? Recommended default: yes, weight 1 and default points. This can lower the adherence score for someone who logs meals irregularly.

### Critical Files for Implementation
- src/lib/bioPlan.ts
- src/hooks/useHabits.web.ts (and its twin src/hooks/useHabits.ios.ts)
- src/lib/nativeBridge.ts
- src/components/health/TodayView.tsx
- src/App.ios.tsx (also the Android entry)
---
# v2 (binding; replaces anything above that conflicts). Fresh review: approve with required changes.
Evidence and per-task gaps: REVIEW-B6.md.

**Adopt the simpler design.** Keep the anchor habits. Add one additive column `habits.plan_schedule jsonb`
(date -> {due, time, label}), written by the client up to about 30 days ahead, merge-safe, never overwriting past
dates. Drop the marker ledger, `planLedger`, the hydrator, `version` keys, the analytics note filtering and the
server-side Hijri port. Server surfaces and SQL read `plan_schedule`. Until the migration is applied the feature
is hidden and everything else behaves as today. Key logic on the anchor id, not on `week_days`; heal rows that an
old build edited.

Required review changes (all binding): upserts must work with the partial unique index (add a proper unique index
in the migration, or insert and treat 23505 as success); points use the plan-aware schedule; write the schedule only
after a successful fetch this session of plan, overrides, day meals and settings; an override change affects only
its own date and anchor, skip/unskip may affect later dates; streak rescue never writes meal logs; unticking the
Meals habit never silently deletes meal logs; define past-date ticks; no nextIds race; a failed settings save keeps
a dirty flag and retries; do not lose plan preferences in whole-blob saves; page large queries and keep egress low;
treat `rescue` as due; never reset `created_at`; HabitStatsModal is plan-aware; a plan query error never blocks task
or prayer reminders; snoozes count against the iOS budget; the notification action queue has user id, de-duplication,
expiry and retry; no double points across devices; stable memoisation.

User choices (defaults unless they say otherwise): one daily Meals habit; skipped gym days never break the streak;
anchors earn points and count in adherence like other habits.

**Order:** Phase A = confirmed phone defects 1-9 (include Tasks.web.tsx postpone paths and
DashboardQuickView.web.tsx frozen today). Phase B = integration. Phase C = UX items 11, 13 and, if time allows, 12.
Items 10, 14, 15 wait.
