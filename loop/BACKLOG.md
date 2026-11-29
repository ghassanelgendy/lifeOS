# android-loop backlog

Status markers in headings: `[todo]` `[done]` `[blocked]`. The supervisor runs the first `[todo]`
task top-to-bottom. `Smoke routes:` lists the routes the gate opens on a real device.
Order is chosen so a usable APK arrives early: shell + login first, then the native feel, then the
integrations, then per-screen polish, then release.

## Route audit (2026-11-27)

| Route | Variants today | Lines | Decision |
|---|---|---|---|
| `/` Landing (PublicHome) | plain | 487 | **Skip** on Android — native start goes to `/login` or `/dashboard` |
| `/login` `/signup` `/forgot-password` `/reset-password` | plain | 380 | **Port** (M3 restyle, Google sign-in via deep link) |
| `/dashboard` | plain | 1162 | **Port** (start destination) |
| `/tasks` | web ios pake | 12398 | **Port** (bottom-nav destination) |
| `/habits` | web ios | 3304 | **Port** (bottom-nav destination) |
| `/finance` | web ios pake | 6468 | **Port** (bottom-nav destination) + SMS ingestion |
| `/calendar` | web ios pake | 5056 | **Port** |
| `/notes` | web ios | 1806 | **Port** |
| `/health` `/sleep` | web ios | 494 / 1551 | **Port** + Health Connect |
| `/screentime` | web ios | 2799 | **Port** (UsageStats worker already native) |
| `/settings` | web ios | 3683 | **Port** + Android permissions section |
| `/quran` `/azkar` `/qadaa` | plain / web ios | ~1100 | **Port** (light restyle) |
| `/weekly-planner` `/focus` `/points` `/analytics` `/chat` | plain | ~4200 | **Port** later (inherit shell + tokens) |
| `/wiki` | plain | 595 | **Skip** native restyle (works as-is inside the shell) |
| pake-only UI (LinuxTitleBar, tray), iOS-6 lite, browser extension, PWA service worker | — | — | **Skip** (not applicable to Android; SW already disabled in android mode) |
| New: permissions onboarding, Health Connect sync, on-device SMS parsing, dynamic color bridge | — | — | **Create** |

The iOS variants (`*.ios.tsx`) are the best reference for mobile layouts: when porting a screen,
start from the iOS variant's structure and apply M3 components/tokens instead of iOS styling.

---

### T-001 [done] Loop proof: document the android Vite mode in CLAUDE.md
- Why: trivial task to prove the loop end to end.
- Acceptance:
  - CLAUDE.md "Platform-variant file resolution" lists `mode=android → *.android.ts(x)`, falling back to `*.web.ts(x)`, plus `index.android.css` fallback, and the commands `pnpm build:android` / `pnpm android:apk`.
  - No other files change except loop/PROGRESS.md and loop/BACKLOG.md.
- Smoke routes: /

### T-002 [done] Native start + auth flow on Android
- Why: the APK currently opens the web marketing landing page.
- Acceptance:
  - On Android (`Capacitor.isNativePlatform()` and platform android) `/` redirects to `/dashboard` when signed in, else `/login`; web keeps the landing page (look at how `App.ios.tsx` does this).
  - Email/password login works inside the WebView; Google OAuth returns to the app via the existing `lifeos://` scheme (App `appUrlOpen` → supabase `exchangeCodeForSession`/session restore). If Google sign-in needs a redirect URL added in the Supabase dashboard, implement the code and queue the dashboard change in loop/APPROVALS.md.
  - Session persists across app restarts.
- Smoke routes: /,/login

### T-003 [done] Debug screenshot harness for protected screens
- Why: real-device screenshots of signed-in screens without touching production data.
- Acceptance:
  - A debug-only flag (`VITE_DEMO_MODE=1`, honoured only when `import.meta.env.MODE === 'android'` and never in release builds) boots with a fake signed-in session and in-memory fixture data for tasks, habits, finance, calendar, health, sleep, notes, settings — no network calls to Supabase in this mode.
  - `scripts/android/build-apk.sh` accepts `DEMO=1` to build this variant to `/mnt/data/lifeos-apk/lifeos-demo-latest.apk`; `bs-smoke.mjs` gains `--demo` to use it. Normal builds are byte-identical in behaviour (unit test the guard).
  - Tests for the guard + fixture shape.
- Smoke routes: /

### T-004 [done] Edge-to-edge, system bars and safe areas
- Why: status bar is a light strip over the dark UI; Android 15+/targetSdk 36 enforces edge-to-edge.
- Acceptance:
  - Uses Capacitor 8 core SystemBars (`insetsHandling: 'css'`, `--safe-area-inset-*`); remove reliance on StatusBar `overlaysWebView`/`backgroundColor` for Android.
  - Status/navigation bar icon colours follow light/dark theme; content never sits under bars; keyboard does not cover focused inputs.
  - `index.android.css` created (imports web CSS + android overrides) — web/iOS CSS untouched.
- Smoke routes: /login,/dashboard,/tasks

### T-005 [done] Material 3 tokens (light + dark) from DESIGN.md
- Acceptance:
  - Add `@material/material-color-utilities`; a script `scripts/android/gen-m3-tokens.mjs` generates `src/styles/m3-tokens.css` (all M3 color roles as `--md-sys-color-*`, light + dark via `prefers-color-scheme` and a `.dark` class) from the seed in DESIGN.md, plus type scale, shape and motion tokens.
  - Tokens mapped into Tailwind 4 `@theme` for android mode only. Snapshot test of generated roles.
- Smoke routes: /login,/dashboard

### T-011 [done] Fix native bridge config (Supabase project + auth)
- Why: `LifeOSAndroidBridgePlugin.configureUser` hardcodes an old Supabase project ref and stores the anon key; background workers need the *user's* session to write rows under RLS.
- Acceptance:
  - JS passes URL + anon key + a refreshable session (refresh token stored in EncryptedSharedPreferences / Android Keystore) after login; native workers refresh the access token themselves; sign-out clears it.
  - No hardcoded project refs left in `android/`. Unit test the JS side.
  - Screen time: `ScreenTimeWorker` uploads through the same refreshed session; verify the payload shape against `supabase/functions/upload-screentime/index.ts` (unit test the JSON built on the JS/Java side) and add a "Sync now" + last-sync status to the device sync UI.
  - Moved up by the human: SMS + screen time are the priority after tokens.
- Smoke routes: /dashboard

### T-012 [done] On-device bank SMS → finance transactions
- Acceptance:
  - Parsing runs on the device. Reuse the parsing rules from `supabase/functions/process-sms/index.ts` by moving them into a shared, pure TS module (imported by both the edge function and the app — keep the edge function's behaviour identical; do NOT deploy it) with tests covering Arabic and English samples from banks used in Egypt (CIB, NBE, Banque Misr, QNB, HSBC, Instapay, wallet messages) — debit, credit, card purchase, transfer, OTP/promotional (must be ignored).
  - `SmsBroadcastReceiver` stores incoming SMS bodies locally (never uploaded raw); a WorkManager job + app-resume hook hands them to the JS parser; only parsed transactions are uploaded through the normal finance hooks.
  - Dedup: stable hash of (sender, amount, currency, timestamp-minute, last4/reference) checked locally and against existing rows; replays are no-ops (tests).
  - Optional one-time backfill of the last 60 days of inbox (READ_SMS) behind an explicit button.
- Smoke routes: /finance

### T-010 [done] One-screen permissions onboarding
- Acceptance:
  - After first sign-in on Android: one screen, one row per capability with a single "Allow" tap each: Notifications (POST_NOTIFICATIONS), SMS (bank transactions), Usage access (screen time), Health Connect, Battery optimisation exemption (for reliable background sync). Each row shows live granted state on resume.
  - SMS row detects the sideload "restricted settings" block (permission request returns denied without a dialog on Android 13+/15+) and then shows exact steps + a button opening App info (`ACTION_APPLICATION_DETAILS_SETTINGS`): "⋮ → Allow restricted settings → come back and tap Allow". State plainly in-app that this step can't be automated.
  - Reachable later from Settings. Skippable.
- Smoke routes: /dashboard

### T-006 [done] Dynamic color (Material You)
- Acceptance:
  - Native method on `LifeOSAndroidBridgePlugin` returns the system tonal palettes (Android 12+: `android.R.color.system_accent1_*`, `accent2`, `accent3`, `neutral1`, `neutral2`), or `null` below API 31.
  - JS derives M3 roles from them and overrides `--md-sys-color-*` at startup and on resume (wallpaper change); falls back to the seed palette. Setting to turn it off.
  - Unit test for palette → roles mapping.
- Smoke routes: /dashboard

### T-007 [done] Bottom navigation shell (M3 NavigationBar) + top app bar
- Acceptance:
  - `AppShell.android.tsx`: M3 navigation bar with 5 destinations (Dashboard, Tasks, Habits, Finance, More); "More" opens an M3 modal bottom sheet/nav drawer listing the remaining routes. Active indicator pill, labels, 80dp height + bottom inset.
  - M3 small/center top app bar that changes container colour on scroll.
  - Visual check of all 5 destinations on a device.
- Smoke routes: /dashboard,/tasks,/habits,/finance

### T-008 [done] Back navigation + predictive back
- Acceptance:
  - `android:enableOnBackInvokedCallback="true"`; system back pops in-app history, closes open sheets/dialogs first, and on the start destination backgrounds the app (no blank WebView, no accidental exit from deep screens).
  - Works with gesture and 3-button navigation. Behaviour documented in PROGRESS.md.
- Smoke routes: /dashboard,/tasks

### T-009 [done] Native haptics and M3 motion
- Acceptance:
  - Haptics (`@capacitor/haptics`) on nav selection, toggles/checkbox completion, long-press, destructive confirm — via one `useHaptics` helper; respects system setting.
  - M3 motion tokens (emphasized/standard easing + durations) applied to route transitions (shared-axis/fade-through), sheets, FAB; `prefers-reduced-motion` honoured.
- Smoke routes: /tasks

### T-013 [done] Health Connect sync (steps, sleep, weight, workouts)
- Acceptance:
  - Pick a maintained Capacitor 8 Health Connect plugin, or write a small native one if none supports background reads; record the choice in DESIGN.md.
  - Manifest: health permissions + `READ_HEALTH_DATA_IN_BACKGROUND`, permissions-rationale activity/alias required by Health Connect, Health Connect availability check with Play Store link if missing.
  - Background: WorkManager periodic (≥ 1h, network-constrained) reading changes since last sync token; maps to existing tables via existing hooks/edge functions (`upload-sleep` etc.); no new migrations without an APPROVALS.md entry.
  - Mappers unit-tested; Health screen shows last sync time + "Sync now".
- Smoke routes: /health,/sleep

### T-014 [blocked] Port Dashboard (M3)
- Acceptance: `Dashboard` android variant using M3 cards/lists/tokens, pull-to-refresh, verified with demo-mode screenshots in light and dark.
- Smoke routes: /dashboard

### T-015 [blocked] Port Tasks (M3)
- Acceptance: tasks list/detail/create with M3 list items, FAB (extended → collapses on scroll), bottom-sheet editor, swipe actions with haptics; demo-mode screenshots.
- Smoke routes: /tasks

### T-016 [blocked] Port Habits (M3)
- Smoke routes: /habits
- Acceptance: M3 cards + checkbox/toggle states, streaks, haptic on completion; screenshots.

### T-017 [blocked] Port Finance (M3)
- Smoke routes: /finance
- Acceptance: M3 lists, segmented buttons for periods, charts themed with M3 tokens, SMS-imported transactions badged; screenshots.

### T-018 [blocked] Port Calendar (M3)
- Smoke routes: /calendar
- Acceptance: M3 date picker/agenda, readable at 360dp width; screenshots.

### T-019 [blocked] Port Health, Sleep, Screentime (M3)
- Smoke routes: /health,/sleep,/screentime
- Acceptance: themed charts, Health Connect + usage-access status rows; screenshots.

### T-020 [done] Port Notes, Settings (+ Android section)
- Smoke routes: /notes,/settings
- Acceptance: Settings gets an "Android" section (permissions, dynamic color toggle, background sync status, app version); screenshots.

### T-021 [done] Port Quran, Azkar, Qadaa, Weekly planner, Focus, Points, Analytics, Chat
- Smoke routes: /quran,/azkar,/weekly-planner,/analytics
- Acceptance: inherit shell + tokens; fix anything broken at 360–412dp; RTL Arabic text renders correctly; screenshots.

### T-022 [done] Notifications on Android
- Acceptance: notification channels (tasks, habits, prayers, finance), POST_NOTIFICATIONS handled by onboarding, local notifications scheduled through existing logic; push only if google-services.json exists (else documented in APPROVALS.md).
- Smoke routes: /settings

### T-023 [done] App identity: adaptive + themed icon, splash, name
- Acceptance: adaptive icon (foreground/background/monochrome for Android 13 themed icons) generated from existing brand assets, Android 12+ SplashScreen API with brand colour, versionCode/versionName derived from package.json.
- Smoke routes: /

### T-024 [blocked] Release signing + release APK
- Acceptance:
  - `android/app/build.gradle` reads signing config from `$LIFEOS_KEYSTORE_PROPERTIES` (default `/mnt/data/toolchain/secrets/keystore.properties`, outside git); missing file → release build stays unsigned, never fails debug.
  - `scripts/android/make-keystore.sh` creates the keystore + properties with random passwords into the secrets dir (never printed) — run it, then build `BUILD_TYPE=release` and verify with `apksigner verify`.
  - R8/minify enabled for release with keep rules for Capacitor plugins; release APK passes smoke on 2 devices.
  - Document backup of the keystore in loop/APPROVALS.md (the human must copy it somewhere safe).
- Smoke routes: /,/login

### T-025 [blocked] Final acceptance pass
- Acceptance:
  - Release APK smoke on 3 devices (Pixel 8 / Android 14, Samsung Galaxy S23 / 13, one Android 15 or 16 device), all main routes in demo mode, light + dark.
  - `loop/RELEASE_NOTES.md`: install steps (one tap from the link), the permission steps that cannot be automated, known limitations.
  - PROGRESS.md states "READY".
- Smoke routes: /,/login

---

## Discovered (agents append here; a human promotes items to tasks)
- (T-010, done in T-013) Health Connect on Android 9–13 via `connect-client`.
- (T-013) Steps, weight and workouts are uploaded (once the queued tables exist) but no screen shows them. Add them to Health in T-019, and cover the tables in account export if there is one.
- (T-013) Sleep records that are deleted or replaced in Health Connect stay in `sleep_stages`, and a more detailed second source arriving after the first upload double-counts that night. Fixing it means deleting rows in the night's range, which could also remove iOS/Shortcut data; needs a source column or a human decision.
- (T-013) `upload-sleep` uses the service role and trusts `user_id` (same issue as the T-011 item).
- (T-012) SMS from a killed app are parsed only at the next app start (parsing is JS). A headless-WebView or notification ("3 bank messages waiting") hand-off would close the gap; fits T-022.
- (T-012) Foreign-currency bank SMS are skipped (no currency column). Supporting them needs a schema decision. The shared amount rules can also pick a card number as the amount for non-EGP messages, which affects `process-sms` today.
- (T-012) The shared parser defaults unknown banks to "QNB" and captures odd HSBC entities; the app overrides both, `process-sms` still doesn't.
- (T-012) `DeviceSyncHub.tsx` still has a hardcoded fallback Supabase URL (web/iOS shortcut links).
- (T-003) Demo mode: realtime `supabase.channel()` subscriptions (useFinance, useAzkar) still try to open a websocket to `wss://demo.lifeos.invalid`. It fails harmlessly (no DNS) but retries with backoff. Consider skipping channel setup when `DEMO_MODE`.
- (T-003) Demo fixtures don't cover prayer_habits/prayer_logs, points, screentime, quran or workouts. Extend `src/lib/demo/demoFixtures.ts` when those screens get ported. Unknown tables return `[]`.
- (T-004) Dark-mode bar styling is unverified on a device: bs-smoke has no dark-mode switch and signed-out screens can't reach Settings. Add a `--dark` option to bs-smoke (e.g. `adb shell cmd uimode night yes`) or check it once the demo APK works.
- (T-004) On WebView < 140, SystemBars pads the window natively and the bar strips show the *system* theme's window background. If the in-app theme overrides the system one, the colours won't match. It could be fixed with a small native `setWindowBackground` bridge call; low priority, since Play-updated WebViews are ≥ 140.
- (T-004) `index.web.css` pads `<body>` with env(safe-area-inset-*) and AppShell/AuthShell pad again, so the iOS home-screen PWA probably gets a double top gap (web-only, not touched here).
- (T-005) The headless allowlist doesn't permit `node scripts/android/gen-m3-tokens.mjs` / `pnpm android:tokens`, so agents regenerate `src/styles/m3-tokens.css` via `pnpm exec vitest run src/lib/m3 -u` (file snapshot). Consider allowlisting the generator.
- (T-011) Security: `upload-screentime` and `process-sms` use the service role and trust `payload.user_id`. Android now sends the user's JWT, so the functions could check that `user_id` matches the JWT `sub` (or drop `user_id` and read it from the JWT). That needs a function deploy, so it goes through APPROVALS. It also breaks the anon-key iOS Shortcut and Chronos clients, so give them a migration path first.
- (T-011) Not verified on a device: the native token refresh round-trip and a real screen-time upload. Both need a signed-in real account on a device with Usage Access granted (BrowserStack can't grant it). Check logcat tags `LifeOSNativeSession` and `LifeOSScreenTimeSync`.
- (T-005) The existing Android UI still uses the web `--color-*` theme (zinc/black primary). Mapping the shadcn-style `--color-background/primary/...` onto M3 roles in `index.android.css` would make every legacy screen M3-coloured at once; decide whether that belongs in T-007 or a separate task.

- (T-007) DESIGN.md asks for a navigation rail at ≥ 600dp (tablets, foldables). `AppShell.android.tsx` shows the navigation bar at every width.
- (T-007) The navigation bar stays above the keyboard (adjustResize). Consider hiding it while the keyboard is open.
- (T-007) Screens still show their own large `<h1>` under the new top app bar (Tasks, Habits, ...). Remove them in the porting tasks (T-014 to T-021).
- (T-007) The web shell's one-off "Wrapped is ready" toast isn't in the Android shell (More is badged instead); cover the notification in T-022.
- (T-008) No predictive back-to-home preview: the app handles root back itself. Getting it needs native code that knows the activity was launched from home (or an `OnBackAnimationCallback`), without Android 14+ destroying the activity on other launches.
- (T-009) `Modal`, `DetailsSheet` and `ConfirmSheet` unmount on close, so they have no exit animation. Moving them to the M3 `BottomSheet` in the porting tasks would add it.
- (T-009) The Dashboard FAB menu (framer-motion), Azkar counter vibration (`ZekrCard`, own in-app switch, `navigator.vibrate`) and expand/collapse animations don't use M3 tokens or `useHaptics` yet.
- (T-008) Small inline popovers, dropdowns and inline rename fields (e.g. folder/platform editing, tag selector) aren't back layers; register them with `useBackLayer` in the porting tasks (T-014 to T-021).
- (T-020) Notes preview renders `marked` output with `dangerouslySetInnerHTML` and no sanitising (web and Android). Note bodies can come from the web clipper or AI, and on Android the page can reach the native bridge. Sanitise it.
- (T-020) Settings › Data & backup: Export uses a blob download, which probably does nothing in the Android WebView (yet reports success). Needs Filesystem/Share.
- (T-022) Reminders only cover what was scheduled at the last app open (7 days, capped per kind). A daily background refresh would need native or headless scheduling.
- (T-022) A prayer notification's Done runs both the habit and the prayer branch in `setupNotificationActionListeners` (possible duplicate `habit_logs` write), and failed Done writes while offline are dropped (also on iOS).
- (T-022) The in-app "Wrapped is ready" and "Brain dump organized" notices still use the web `Notification` API, which does nothing in the APK.
- (T-022) Settings › Layout & widgets rows are crushed at 360dp (labels hidden behind the switch).
- (T-020) Settings on Android is the web page plus the Android section; a full M3 restyle is not done. The "More" sheet order/visibility editor (Desktop Sidebar section) is hidden at phone width.
- (T-021) Analytics shows a spinner forever when offline with no cached data (paused queries stay "loading").
- (T-021) Chat renders AI replies with `dangerouslySetInnerHTML` and no sanitising (same risk as the T-020 notes item).
- (T-021) At 360dp the Quran audio bar truncates the reciter name and the Khatmah surah picker truncates the surah name.
- (T-021) Dialogs portaled to `<body>` on the ported screens keep the web colours.
- (T-023) The static shortcut icons (`res/drawable/ic_shortcut_*.xml`) are plain white glyphs with no background, so they are probably invisible in the launcher's long-press menu.
