# lifeOS Code Map

> **Generated** — do not hand-edit. Regenerate with `node scripts/build-codemap.mjs`.
> Companions: [`graph.json`](./graph.json) (full node/edge graph), [`tables.json`](./tables.json) (data index).

**Read this file first.** It is designed so an agent can locate the right 2–5 files
for a task without grepping the tree. 548 source files,
143,759 LOC, 1797 internal import edges.

## 0. How to use this map

1. Find your task in **§1 Task router**.
2. Confirm the file set in **§4 Feature map** (route → hook → tables).
3. **Before editing any file, check §3 Platform variants.** Editing only the file you
   opened is the single most common mistake in this repo.
4. Need callers/callees of a specific module? `jq` into `graph.json`:
   ```bash
   jq '.nodes[] | select(.id=="src/hooks/useTasks.web.ts") | {imports, importedBy}' .agents/codemap/graph.json
   jq -r '.tables[] | select(.table=="tasks") | .readWrite[]' .agents/codemap/tables.json
   ```

## 1. Task router

| If the task is… | Start here |
|---|---|
| Add/change a screen | `src/routes/<Name>.{web,ios,desktop}.tsx` + route table in `src/App.web.tsx` + `src/components/navItems.ts` |
| Add/change persisted data | `src/hooks/use<Domain>.ts` (React Query) → `src/types/schema.ts` → `supabase/migrations/` |
| Networking / sync / egress | `src/lib/api-limiter.ts`, `src/lib/queryClient.ts`, `src/lib/offlineSync.ts` — **read `API_EGRESS_FIX.md` first** |
| Auth / session | `src/contexts/AuthContext.tsx`, `src/hooks/useAuth.ts` |
| Client-only UI state | `src/stores/use*Store.ts` (Zustand) — never put server state here |
| Server-side job / webhook | `supabase/functions/<name>/index.ts` (Deno) or `api/` (Vercel) |
| Scheduled job | `api/cron/*.ts` + `vercel.json` crons + `docs/CRON.md` |
| Notifications | `src/hooks/usePushNotifications.{web,ios,desktop}.ts`, `src/lib/push.ts`, `supabase/functions/*-notifications-dispatch` |
| Native bridge (haptics/tray/badge) | `src/lib/nativeBridge.ts`, `src/hooks/useNative*.ts`, `src/lib/otaUpdater.ts` |
| Shared UI primitive | `src/components/ui/` (export via `src/components/ui/index.ts`) |
| Browser extension | `extension/` — separate codebase, duplicates its own Supabase client |
| Any feature-level change | **Also update `PRD.md`, `CODEBASE_SRS.md`, `CODEBASE_DOCUMENTATION.md`** (in-app Wiki reads them) |
| Verifying your change | `pnpm typecheck` • `pnpm lint` • `pnpm test` — note typecheck is *baselined*, see §8 |

## 2. Entry points & shell

```
index.html → src/main.tsx → src/App.tsx ──(.platform)──> App.web.tsx | App.ios.tsx
                                                              │
   PersistQueryClientProvider (localStorage, 7d)  ────────────┤
   AuthProvider → ErrorBoundary → AppInner                    │
                                                              ▼
   BrowserRouter  →  ProtectedRoute → AppShell → <Outlet/>
```

Public routes: `/`, `/login`, `/signup`, `/wiki`, `/wiki/:pageTitle`.
Everything else sits behind `ProtectedRoute` + `AppShell`.

Background workers mounted once in `AppInner`: `useTransactionsRealtime`,
`useAzkarRealtime`, `useDesktopLocalNotifications`, `useNativeTraySync`,
`useDailyPointsSync`, offline-queue drain, midnight brain-dump organizer.

## 3. Platform variants — read before editing

`.platform` is a **fake extension** rewritten at resolve time by
`platformResolvePlugin` (`vite.config.ts`, mirrored in `vitest.config.ts` pinned to `web`):

| mode | resolves `./X.platform` to |
|---|---|
| default / web | `X.web.tsx` |
| `--mode ios` | `X.ios.tsx` — **no fallback; missing file = build error** |
| `--mode desktop` | `X.desktop.tsx` if present, else `X.web.tsx` |

Bare `index.css` is rewritten the same way → `index.web.css` / `index.ios.css` / `index.desktop.css`.

27 variant families exist. Families **missing an `.ios` variant are an
iOS-build risk**; families with `.desktop` silently diverge from web.

| Base | shim | web | ios | desktop |
|---|---|---|---|---|
| `App` | ✓ | ✓ | ✓ | · |
| `components/AppFooter` | ✓ | ✓ | ✓ | · |
| `components/AppShell` | ✓ | ✓ | ✓ | · |
| `components/CompactPrayerHabit` | ✓ | ✓ | ✓ | · |
| `components/dashboard/DashboardQuickView` | ✓ | ✓ | ✓ | · |
| `components/DataCard` | ✓ | ✓ | ✓ | · |
| `components/FinanceHeroCard` | ✓ | ✓ | ✓ | · |
| `components/PrayerBacklog` | ✓ | ✓ | ✓ | · |
| `components/PullToRefresh` | ✓ | ✓ | ✓ | · |
| `components/SwipeableRow` | ✓ | ✓ | ✓ | · |
| `components/TaskDetailsContent` | ✓ | ✓ | ✓ | · |
| `components/ui/Button` | ✓ | ✓ | ✓ | · |
| `hooks/useHabits` | ✓ | ✓ | ✓ | · |
| `hooks/usePrayerHabits` | ✓ | ✓ | ✓ | · |
| `hooks/usePushNotifications` | ✓ | ✓ | ✓ | ✓ |
| `hooks/useTasks` | ✓ | ✓ | ✓ | · |
| `routes/Azkar` | ✓ | ✓ | ✓ | · |
| `routes/Calendar` | ✓ | ✓ | ✓ | · |
| `routes/Finance` | ✓ | ✓ | ✓ | · |
| `routes/Habits` | ✓ | ✓ | ✓ | · |
| `routes/Health` | ✓ | ✓ | ✓ | · |
| `routes/Notes` | ✓ | ✓ | ✓ | · |
| `routes/PermissionsOnboarding` | — | ✓ | ✓ | · |
| `routes/Screentime` | ✓ | ✓ | ✓ | · |
| `routes/Settings` | ✓ | ✓ | ✓ | · |
| `routes/Sleep` | ✓ | ✓ | ✓ | · |
| `routes/Tasks` | ✓ | ✓ | ✓ | · |

## 4. Feature map (route → hooks → tables)

| Route | Component | Primary hooks | Tables touched |
|---|---|---|---|
| `/analytics` | `Analytics` | useAnalytics, useAuth, useHabits, usePoints | custom_rewards, habit_logs, habits, points_transactions, prayer_habits, prayer_logs … (+3) |
| `/azkar` | `Azkar` | useAuth, useAzkar, useFitText, useSleep | azkar_daily_progress, azkar_favorites, habit_logs, habits, sleep_stages |
| — *(not mounted directly)* | `Calendar.android` | — | — |
| `/calendar` | `Calendar` | useAuth, useCalendar, useIcalSubscriptions, usePoints, useTaskCalendarFeed … (+1) | calendar_events, calendar_task_links, habits, notes, points_transactions, set_logs … (+5) |
| `/chat` | `Chat` | useAuth, useCalendar, useFinance, useHabits, useHealthData … (+7) | calendar_events, habit_logs, habits, inbody_scans, note_folders, notes … (+16) |
| `/dashboard` | `Dashboard` | useAuth, useCalendar, useHabits, useIcalSubscriptions, usePoints … (+1) | calendar_events, habit_logs, habits, notes, points_transactions, prayer_habits … (+7) |
| — *(not mounted directly)* | `Finance.android` | — | — |
| `/finance` | `Finance` | useAuth, useFinance, useInvestments, useUserBanks | investment_accounts, investment_transactions, set_logs, transaction_rules, transactions, user_banks |
| `/focus` | `Focus` | useAuth, usePoints, useTasks | habits, notes, points_transactions, tags, task_lists, tasks |
| `/forgot-password` | `ForgotPassword` | — | — |
| — *(not mounted directly)* | `Habits.android` | — | — |
| `/habits` | `Habits` | useAuth, useAzkar, useHabits, usePoints, useSleep | azkar_daily_progress, azkar_favorites, custom_rewards, habit_logs, habits, points_transactions … (+6) |
| — *(not mounted directly)* | `Health.android` | — | — |
| — *(not mounted directly)* | `Health` | useAuth, useBioPlan | day_overrides, plan_days, plan_meals, training_plans |
| — *(not mounted directly)* | `Landing` | — | — |
| `/privacy` `/delete-account` | `Legal` | — | — |
| `/login` | `Login` | useAuth | — |
| — *(not mounted directly)* | `Notes.android` | useAuth, useNotes | note_folders, notes, set_logs |
| `/notes` | `Notes` | useAuth, useNotes, usePoints, useTasks | habit_logs, habits, note_folders, notes, points_transactions, prayer_logs … (+4) |
| — *(not mounted directly)* | `PermissionsOnboarding.android` | useAuth | — |
| `/points` | `Points` | useAuth, usePoints | custom_rewards, points_transactions, set_logs, tasks |
| `/qadaa` | `Qadaa` | — | — |
| `/quran` | `Quran` | useAuth, useCalendar, useHabits, useIcalSubscriptions, useNotes … (+3) | calendar_events, habit_logs, habits, note_folders, notes, points_transactions … (+10) |
| `/reset-password` | `ResetPassword` | useAuth | — |
| — *(not mounted directly)* | `Screentime.android` | — | — |
| `/screentime` | `Screentime` | useAuth, useScreentime | screentime_daily_app_stats, screentime_daily_summary, screentime_daily_website_stats |
| — *(not mounted directly)* | `Settings.android` | — | — |
| `/settings` | `Settings` | useAuth, useHabits, usePoints, usePrayerHabits, usePrayerTimes … (+2) | habit_logs, habits, notes, points_transactions, prayer_habits, prayer_logs … (+6) |
| `/signup` | `Signup` | useAuth | — |
| — *(not mounted directly)* | `Sleep.android` | — | — |
| `/sleep` | `Sleep` | useAuth, useSleep | sleep_stages |
| — *(not mounted directly)* | `Tasks.android` | — | — |
| `/tasks` | `Tasks` | useAuth, useCalendar, useHabits, useHaptics, useIcalSubscriptions … (+4) | calendar_events, habit_logs, habits, notes, points_transactions, prayer_habits … (+8) |
| `/weekly-planner` | `WeeklyPlanner` | useAuth, useCalendar, useHabits, useIcalSubscriptions, useNotes … (+4) | calendar_events, habit_logs, habits, note_folders, notes, points_transactions … (+12) |
| `/wiki` `/wiki/:pageTitle` | `Wiki` | useAuth | — |

> Hook/table columns are computed transitively (depth ≤ 2) from import edges, so they
> show *reachable* data, not necessarily data used on first paint.

## 5. Data layer

- **Source of truth:** Supabase Postgres via `src/lib/supabase.ts`.
  `installApiLimiter()` runs **before** `createClient` so the SDK's own fetch is gated.
- **Cache/transport:** React Query (`src/lib/queryClient.ts`) — `staleTime` 30 min,
  `gcTime` 24 h, `refetchOnWindowFocus: false`, `refetchOnReconnect: true`.
  `invalidateQueries` is monkey-patched to **no-op during limiter emergency mode**.
- **Legacy/offline cache:** `src/db/database.ts`, `src/db/indexedDb.ts` — *not* source of truth.
- **Offline writes:** queued in `src/lib/offlineSync.ts`, drained on `online` +
  `visibilitychange` + a 120 s interval + service-worker message.

### Tables by consumer count

| Table | Modules |
|---|---|
| `tasks` | 19 — components/dashboard/DashboardQuickView.ios.tsx, components/dashboard/DashboardQuickView.web.tsx, hooks/useCalendar.ts, hooks/usePoints.ts … (+15) |
| `habits` | 14 — db/seed.ts, hooks/useAzkar.ts, hooks/useHabits.ios.ts, hooks/useHabits.web.ts … (+10) |
| `habit_logs` | 13 — hooks/useAzkar.ts, hooks/useHabits.ios.ts, hooks/useHabits.web.ts, hooks/usePrayerHabits.ios.ts … (+9) |
| `notes` | 10 — App.ios.tsx, App.web.tsx, hooks/useNotes.ts, hooks/useTasks.ios.ts … (+6) |
| `prayer_logs` | 10 — App.ios.tsx, components/AndroidNotifications.tsx, components/PrayerBacklog.ios.tsx, components/PrayerBacklog.web.tsx … (+6) |
| `push_subscriptions` | 9 — hooks/usePushNotifications.android.ts, hooks/usePushNotifications.ios.ts, hooks/usePushNotifications.web.ts, supabase/functions/calendar-notifications-dispatch/index.ts … (+5) |
| `prayer_habits` | 8 — components/PrayerBacklog.ios.tsx, components/PrayerBacklog.web.tsx, hooks/useHabits.ios.ts, hooks/useHabits.web.ts … (+4) |
| `points_transactions` | 7 — hooks/useHabits.ios.ts, hooks/useHabits.web.ts, hooks/usePoints.ts, hooks/usePrayerHabits.ios.ts … (+3) |
| `tags` | 7 — db/seed.ts, hooks/useTasks.ios.ts, hooks/useTasks.web.ts, routes/Calendar.ios.tsx … (+3) |
| `transactions` | 6 — hooks/useFinance.ts, hooks/useUserBanks.ts, lib/demo/demoMode.test.ts, supabase/functions/process-sms/index.ts … (+2) |
| `note_folders` | 5 — App.ios.tsx, App.web.tsx, hooks/useNotes.ts, supabase/functions/append-braindump/index.ts … (+1) |
| `prayer_notification_settings` | 5 — App.ios.tsx, components/AndroidNotifications.tsx, hooks/usePrayerHabits.ios.ts, hooks/usePrayerHabits.web.ts … (+1) |
| `task_lists` | 5 — hooks/useTasks.ios.ts, hooks/useTasks.web.ts, supabase/functions/braindump-organizer/index.ts, supabase/functions/create-task/index.ts … (+1) |
| `calendar_events` | 4 — hooks/useCalendar.ts, api/calendar/tasks.ts, supabase/functions/calendar-feed/index.ts, supabase/functions/calendar-notifications-dispatch/index.ts |
| `user_app_settings` | 4 — hooks/useUserAppSettingsSync.ts, lib/demo/demoMode.test.ts, supabase/functions/braindump-organizer/index.ts, supabase/functions/quick-expense/index.ts |
| `qadaa_logs` | 3 — hooks/useHabits.web.ts, hooks/useQadaaTracker.ts, lib/qadaaSync.ts |
| `qadaa_settings` | 3 — components/onboarding/OnboardingWizardModal.tsx, hooks/useQadaaTracker.ts, lib/qadaaSync.ts |
| `task_calendar_feeds` | 3 — hooks/useTaskCalendarFeed.ts, api/calendar/tasks.ts, supabase/functions/calendar-feed/index.ts |
| `transaction_rules` | 3 — hooks/useFinance.ts, supabase/functions/process-sms/index.ts, supabase/functions/quick-expense/index.ts |
| `calendar_task_links` | 2 — routes/Calendar.ios.tsx, routes/Calendar.web.tsx |
| `inbody_scans` | 2 — hooks/useHealthData.ts, supabase/functions/sync-inbody/index.ts |
| `plan_meals` | 2 — hooks/useBioPlan.ts, hooks/useFood.ts |
| `quran_khatmah_plans` | 2 — hooks/useQuranCloudSync.ts, supabase/functions/habit-notifications-dispatch/index.ts |
| `screentime_daily_app_stats` | 2 — hooks/useScreentime.ts, supabase/functions/upload-screentime/index.ts |
| `screentime_daily_summary` | 2 — hooks/useScreentime.ts, supabase/functions/upload-screentime/index.ts |
| `screentime_daily_website_stats` | 2 — hooks/useScreentime.ts, supabase/functions/upload-screentime/index.ts |
| `set_logs` | 2 — hooks/useWorkouts.ts, lib/offlineSync.ts |
| `sleep_stages` | 2 — hooks/useSleep.ts, supabase/functions/upload-sleep/index.ts |
| `user_banks` | 2 — hooks/useUserBanks.ts, supabase/functions/process-sms/index.ts |
| `azkar_daily_progress` | 1 — hooks/useAzkar.ts |

Full index (every table + every consumer): `tables.json`.

### Edge functions

| Function | Defined | Called from |
|---|---|---|
| `append-braindump` | ✓ | — (cron/webhook only) |
| `braindump-organizer` | ✓ | api/cron/braindump-organizer.ts |
| `calendar-feed` | ✓ | hooks/useTaskCalendarFeed.ts |
| `calendar-notifications-dispatch` | ✓ | api/cron/calendar-notifications-dispatch.ts |
| `create-task` | ✓ | — (cron/webhook only) |
| `delete-account` | ✓ | lib/accountSecurity.ts |
| `habit-notifications-dispatch` | ✓ | api/cron/habit-notifications-dispatch.ts |
| `prayer-notifications-dispatch` | ✓ | api/cron/prayer-notifications-dispatch.ts |
| `process-sms` | ✓ | components/integrations/DeviceSyncHub.test.tsx, components/integrations/DeviceSyncHub.tsx |
| `quick-expense` | ✓ | — (cron/webhook only) |
| `r2-presign` | ✓ | — (cron/webhook only) |
| `reconcile-statement` | ✓ | — (cron/webhook only) |
| `report-notification-dispatch` | ✓ | — (cron/webhook only) |
| `send-task-reminders` | ✓ | api/cron/send-task-reminders.ts |
| `send-test-notification` | ✓ | hooks/usePushNotifications.android.ts, hooks/usePushNotifications.ios.ts, hooks/usePushNotifications.web.ts |
| `send-welcome-email` | ✓ | — (cron/webhook only) |
| `sync-inbody` | ✓ | — (cron/webhook only) |
| `sync-reminders` | ✓ | — (cron/webhook only) |
| `upload-screentime` | ✓ | components/integrations/DeviceSyncHub.tsx |
| `upload-sleep` | ✓ | components/integrations/DeviceSyncHub.tsx, routes/Sleep.ios.tsx |

## 6. Change-risk hubs

Most-imported modules — editing these has the widest blast radius.

| Module | Imported by | Kind | LOC |
|---|---|---|---|
| `src/lib/utils.ts` | 94 | lib | 72 |
| `src/stores/useUIStore.ts` | 75 | store | 802 |
| `src/types/schema.ts` | 74 | types | 536 |
| `src/components/ui/index.ts` | 68 | ui-primitive | 9 |
| `src/hooks/useAuth.ts` | 64 | hook | 14 |
| `src/lib/supabase.ts` | 58 | lib | 74 |
| `src/components/ui/cn.ts` | 35 | ui-primitive | 22 |
| `src/lib/nativeBridge.ts` | 31 | lib | 995 |
| `src/lib/backStack.ts` | 28 | lib | 47 |
| `src/lib/androidAuth.ts` | 27 | lib | 92 |
| `src/hooks/useTasks.ts` | 25 | hook | 2 |
| `src/lib/offlineSync.ts` | 23 | lib | 199 |
| `src/lib/ai.ts` | 21 | lib | 615 |
| `src/hooks/useHabits.ts` | 20 | hook | 2 |
| `src/types/bioPlan.ts` | 19 | types | 76 |
| `src/db/indexedDb.ts` | 18 | local-db | 634 |
| `src/components/ui/Button.tsx` | 17 | ui-primitive | 2 |
| `src/hooks/useCalendar.ts` | 17 | hook | 272 |
| `lib/quran-memorizer/src/services/quranData.ts` | 17 | workspace-pkg | 756 |
| `src/lib/androidNativeSession.ts` | 15 | lib | 171 |

## 7. Hooks inventory

| Hook | Variants | Exports |
|---|---|---|
| `useAnalytics` | single | AnalyticsDailyFinanceRow, AnalyticsDailyHabitsRow, AnalyticsDailyScreentimeRow, AnalyticsDailySleepRow, AnalyticsDailyTasksRow … (+9) |
| `useAndroidDynamicColor` | single | useAndroidDynamicColor |
| `useAndroidFont` | single | useAndroidFont |
| `useAndroidKeyboardInset` | single | useAndroidKeyboardInset |
| `useAndroidSmsImport` | single | useAndroidSmsImport, useRunSmsImport |
| `useAuth` | single | useAuth |
| `useAzkar` | single | CATEGORY_METADATA, getAzkarHabitCategory, stripTashkeel, useAllAzkar, useAzkarCategories … (+4) |
| `useBioPlan` | single | PLAN_KEY, useClearOverride, useDayOverrides, useDeleteMeal, usePlanWrite … (+4) |
| `useCachedImage` | single | useCachedImage |
| `useCalendar` | single | useCalendarEvents, useCreateCalendarEvent, useDeleteCalendarEvent, useExpandedCalendarEvents, useIcalSubscriptionEvents … (+4) |
| `useConnectionStatus` | single | useConnectionStatus |
| `useDashboardUpcomingItems` | single | DashboardUpcomingItem, DashboardUpcomingItemKind, habitMatchesDay, isHabitShownInQuickView, useDashboardUpcomingItems |
| `useDesktopLocalNotifications` | single | useDesktopLocalNotifications |
| `useExerciseDb` | single | useExerciseDb |
| `useFinance` | single | fetchSmsHistory, fetchSmsImportContext, getBreakdownFromTransactions, useBankAccounts, useCategoryBreakdown … (+6) |
| `useFitText` | single | useFitText |
| `useFood` | single | FoodInput, MealInput, useDeleteFood, useFoods, useMealLogs … (+3) |
| `useGrocery` | single | useCreateGroceryList, useDeleteGroceryItem, useFillGroceryItems, useGroceryItems, useGroceryRuns … (+2) |
| `useHabits.android` | single | — |
| `useHabits` | web/ios | HabitInsight, formatHourLabel, getHabitAdherenceWeight, getHabitRescueCost, getHabitStreak … (+19) |
| `useHaptics` | single | useAndroidHaptics, useHaptics |
| `useHealthData` | single | useCreateInBodyScan, useDeleteInBodyScan, useHealthMetrics, useInBodyScan, useInBodyScans … (+1) |
| `useIcalSubscriptions` | single | IcalSubscription, useIcalSubscriptions |
| `useInvestments` | single | INVESTMENT_TRANSACTION_TYPES, InvestmentTransactionTypeValue, getInvestmentAccountBalance, getInvestmentBreakdown, useAddInvestmentAccount … (+8) |
| `useMediaDownload` | single | useMediaDownload |
| `useNativeInteraction` | single | useNativeInteraction |
| `useNativeLocalNotifications` | single | useNativeLocalNotifications |
| `useNativeTraySync` | single | useNativeTraySync |
| `useNotes` | single | useCreateNote, useCreateNoteFolder, useDeleteNote, useDeleteNoteFolder, useNoteFolders … (+4) |
| `usePoints` | single | CUSTOM_REWARDS_KEY, POINTS_TX_KEY, PointsConfig, getPointsConfig, isDateEligibleForPoints … (+11) |
| `usePrayerHabits.android` | single | — |
| `usePrayerHabits` | web/ios | PrayerTrackerItem, usePrayerNotificationSettings, usePrayerTracker, useSetPrayerStatusAtDate |
| `usePrayerTimes` | single | PrayerTimeData, usePrayerTimes |
| `usePushNotifications.android` | single | usePushNotifications |
| `usePushNotifications` | web/ios/desktop | usePushNotifications |
| `useQadaaTracker` | single | LUNAR_DAYS_PER_YEAR, MADHAB_MINIMUMS, QadaaCalculationParams, QadaaPrayerKey, SOLAR_DAYS_PER_YEAR … (+3) |
| `useQuranCloudSync` | single | useQuranCloudSync |
| `useQuranMediaSession` | single | useQuranMediaSession |
| `useReport` | single | DayMetrics, Outlier, ReportData, TopApp, TopCategory … (+4) |
| `useScreentime` | single | useScreentimeAppStats, useScreentimeDailySummaries, useScreentimeMetrics, useScreentimeWebsiteStats, useTodayScreentime |
| `useSleep` | single | groupSegmentsByNight, useLastNightSleepMinutes, useSleepMetrics, useSleepMinutesForDay, useSleepStages |
| `useSyncStatus` | single | useSyncStatus |
| `useTaskCalendarFeed` | single | TaskCalendarFeed, useTaskCalendarFeed |
| `useTasks.android` | single | — |
| `useTasks` | web/ios | syncTaskCompletionToLinkedNote, useBatchDeleteTasks, useCompletedTasks, useConvertTaskToHabit, useCreateSubtask … (+21) |
| `useUserAppSettingsSync` | single | useUserAppSettingsSync |
| `useUserBanks` | single | DEFAULT_BANK_NAMES, ensureUserBankRegistered, useAddBank, useRemoveBank, useRenameBank … (+2) |
| `useWorkouts` | single | ExerciseInput, ProgramDayInput, SessionInput, SlotInput, useAddProgramDay … (+9) |

## 8. Invariants / landmines

1. **No polling.** Short-interval `setInterval` refetch loops caused an egress
   incident (`API_EGRESS_FIX.md`). Don't shorten `staleTime`/`gcTime`; don't add
   refetch intervals. `screentime` and `sleep` are deliberately throttled.
2. **All Supabase traffic goes through `src/lib/supabase.ts`** so the limiter wraps it.
   A bare `fetch` to Supabase bypasses the circuit breaker.
3. **Edit every platform variant**, not just the one you opened (§3).
4. **Server state → React Query. Client UI state → Zustand.** Don't mix.
5. **Docs sync is mandatory** for feature changes: `PRD.md`, `CODEBASE_SRS.md`,
   `CODEBASE_DOCUMENTATION.md` feed the in-app Wiki (`src/lib/wikiData.ts`).
6. **TypeScript is pinned oddly** (`typescript` → `@typescript/typescript6`, plus a
   `@typescript/native` 7.x devDep). `scripts/lint.mjs` self-skips on TS 7.x — that is
   intentional; don't "fix" it by downgrading TS.
7. **`extension/` is standalone** vanilla JS with its own Supabase/AI client. Changes in
   `src/lib` do **not** propagate there.
8. **`pnpm typecheck` is a baselined gate, not a clean build.** Root `tsconfig.json` is a
   solution file (`"files": []` + `references`) and plain `tsc --noEmit` follows no
   references — so the old gate checked *zero* files and always passed, hiding 79 genuine
   `TS2304 Cannot find name` bugs (since fixed). `scripts/typecheck.mjs` now:
   - checks `tsconfig.app.json` + `tsconfig.node.json`;
   - structurally drops `.platform` resolution errors — `tsc` cannot follow the fake
     extension, and every `TS2305` in the tree is verified to come from one of the 25
     shim families, so this is a build-design artifact rather than a defect;
   - fails only on errors absent from `scripts/typecheck-baseline.json`.

   | command | purpose |
   |---|---|
   | `pnpm typecheck` | the gate — fails on new errors only |
   | `pnpm typecheck:raw` | unfiltered `tsc` output |
   | `pnpm typecheck:baseline` | re-record the baseline after fixing debt (shrink, don't grow) |

   Pre-existing debt is baselined (mostly implicit-`any` params and unused vars).
   A green gate means *no regression*, not a clean tree.
9. Gate checks before done: `pnpm typecheck` • `pnpm lint` • `pnpm test`.

## 9. Possibly-unreferenced modules

No inbound import edges found. Some are legitimately entry points or
dynamically/string-referenced — verify before deleting.

- `src/components/PrayerTimesWidget.tsx` (component, 76 LOC)
- `src/components/PullToRefresh.android.tsx` (component, 197 LOC)
- `src/components/SwipeableRow.android.tsx` (component, 154 LOC)
- `src/components/dashboard/DashboardQuickView.android.tsx` (component, 5 LOC)
- `src/components/ui/Button.android.tsx` (ui-primitive, 62 LOC)
- `src/components/ui/Skeleton.tsx` (ui-primitive, 24 LOC)
- `src/hooks/useHabits.android.ts` (hook, 4 LOC)
- `src/hooks/useNativeLocalNotifications.ts` (hook, 58 LOC)
- `src/hooks/usePrayerHabits.android.ts` (hook, 4 LOC)
- `src/hooks/usePushNotifications.android.ts` (hook, 167 LOC)
- `src/hooks/useTasks.android.ts` (hook, 4 LOC)
- `src/lib/m3Ripple.ts` (lib, 47 LOC)
- `lib/api-client-react/src/index.ts` (workspace-pkg, 5 LOC)
- `lib/api-zod/src/index.ts` (workspace-pkg, 3 LOC)
- `lib/db/src/index.ts` (workspace-pkg, 17 LOC)
- `lib/quran-memorizer/src/index.ts` (workspace-pkg, 12 LOC)

## 10. Counts

- component: 141
- lib: 94
- test: 84
- hook: 57
- route: 57
- edge-fn: 25
- workspace-pkg: 25
- ui-primitive: 22
- extension: 7
- app-entry: 6
- store: 6
- types: 6
- static-data: 5
- vercel-cron: 5
- vercel-fn: 4
- local-db: 3
- context: 1
