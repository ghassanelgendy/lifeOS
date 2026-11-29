# Waiting for human approval

The loop never deploys, pushes, applies migrations or touches production data. When a task needs
one of those, the agent implements everything locally and queues the action here.

Format: `- [ ] (T-xxx) what — why — exact command / SQL / dashboard step`

## Queue

- [ ] (T-024) **Back up the release keystore** once `scripts/android/make-keystore.sh` has been run. Copy BOTH `/mnt/data/toolchain/secrets/lifeos-release.keystore` and `/mnt/data/toolchain/secrets/keystore.properties` (it holds the password) to a password manager or encrypted storage off this machine. If either is lost, no later APK can update the installed app. Never commit them. A release APK can't install over the debug APK; uninstall that first (data kept only on the phone is lost).

- [ ] (T-022) **Push notifications are not set up** (there is no `android/app/google-services.json`), so the APK has local reminders only. To add push later: (1) Firebase console → add an Android app with package `com.ghassanelgendy.lifeos` → download `google-services.json` into `android/app/` (the Gradle plugin applies itself when the file exists; the root `android/build.gradle` must list the `com.google.gms:google-services` classpath); (2) new task: register with `@capacitor/push-notifications`, store the FCM token (`push_subscriptions` only holds web push keys, so it needs a migration) and make the `*-notifications-dispatch` / `send-task-reminders` functions send through FCM, without duplicating the local reminders. Don't call `PushNotifications.register()` before step 1: it crashes without Firebase.

- [ ] (T-022) Test reminders on a real phone, signed in (nothing was delivered on a device; only the Settings section was seen, with notifications not allowed). Allow notifications, use Settings → Notifications → Send test; create a task, a habit with a reminder and a calendar event a few minutes ahead and check each arrives in its category, with and without "On-time reminders". Close the app first for some. Tap one (cold and warm start) and check the screen; try Done, Postpone 1h and +5 mins, and check the snooze still arrives. Reboot and check reminders survive. Sign out and check none fire. With Bank SMS allowed, close the app, receive a bank SMS, check "bank message waiting" and that it clears on opening.

- [ ] (T-021) **Review the new `bs-smoke.mjs --offline` option.** It lets headless runs screenshot signed-in screens: it cuts the BrowserStack device's network, checks the device is offline, taps the app's own "Use offline, no account", and sets local flags to skip onboarding. No account or data is involved. Remove it if you don't want runs doing this. Note also that T-021 used 5 smoke runs over two attempts (limit: 3 per task).
- [ ] (T-021) Check on a real phone, signed in and online. Not verified: the Quran mushaf/ayah text (not cached offline), the regular Analytics page (it spins forever offline), AI chat with messages and keyboard (only the "inactive" card was seen), Qadaa "+1/+5" number order and the bottom spacing on Quran/Chat (changed after the last run), a 412dp phone, Back closing Quran sheets, and screens with real data. Known small clipping at 360dp: the reciter name in the Quran audio bar and the surah picker on the Khatmah tab.

- [ ] (T-013) **Create the Health Connect tables. Until then steps, weight and workouts are not stored** (the app shows "waiting for a database update"; sleep syncs without this). There is no existing table for them. Run in Supabase dashboard → SQL editor (or save it as a new file in `supabase/migrations/` and apply it your usual way). The app resends the last 30 days on its next sync, so nothing is lost if this is within 30 days of first use.

  ```sql
  create table if not exists public.health_daily (
    user_id uuid not null references auth.users(id) on delete cascade,
    date date not null,
    steps integer check (steps >= 0),
    weight_kg numeric(6,2) check (weight_kg > 0),
    created_at timestamptz not null default now(),
    primary key (user_id, date)
  );
  alter table public.health_daily enable row level security;
  drop policy if exists "Users own health_daily" on public.health_daily;
  create policy "Users own health_daily" on public.health_daily for all
    using (user_id = auth.uid()) with check (user_id = auth.uid());

  create table if not exists public.health_workouts (
    user_id uuid not null references auth.users(id) on delete cascade,
    source_id text not null,
    started_at timestamptz not null,
    ended_at timestamptz not null,
    duration_minutes integer not null check (duration_minutes >= 0),
    exercise_type text not null,
    title text,
    created_at timestamptz not null default now(),
    primary key (user_id, source_id)
  );
  alter table public.health_workouts enable row level security;
  drop policy if exists "Users own health_workouts" on public.health_workouts;
  create policy "Users own health_workouts" on public.health_workouts for all
    using (user_id = auth.uid()) with check (user_id = auth.uid());
  ```

- [ ] (T-013) Test Health Connect on a real phone, signed in (BrowserStack can't sign in or hold health data). Open /sleep: allow access on the Health Connect card, tap Sync now, and compare the nights with Health Connect. Tap Sync now again and check it says "up to date". Leave the app closed overnight and check new sleep arrives. On an Android 9–13 phone, also check the Play Store link without Health Connect installed, the permission dialog, and the "why" screen. If you already upload sleep from iOS or a Shortcut, check nights aren't doubled.

- [ ] (T-009) Check haptics and motion on a real phone, signed in (not felt or seen on a device). Tap bottom-bar items, tick and untick a task and a habit, flip a switch, long-press the + button and a task list, confirm a delete. Turn off Android's Touch feedback setting, return to the app and check it stays silent (test on Android 13+ too, where the setting is deprecated). Open a screen from More and go Back (slide), switch bottom-bar sections (fade), open and close sheets, then repeat with "Remove animations" on.

- [ ] (T-008) Check back on a real phone with the final APK (not yet run on a device). Run `node scripts/android/bs-smoke.mjs /mnt/data/lifeos-apk/lifeos-latest.apk --routes "/" --back` signed out, and/or sign in on a phone. With both gesture and 3-button navigation: open More, Brain dump, a task's details and the Tasks lists drawer, and check Back closes only that; go Dashboard → Tasks → Habits and back; Back on Dashboard goes home, and reopening resumes the same screen.

- [ ] (T-007) **Acceptance item not met: the new navigation shell has not been seen on a device.** Every smoke route redirects to /login without a session, and the demo APK is still blocked (see T-003 below). Unblock T-003, then run `DEMO=1 bash scripts/android/build-apk.sh` and `node scripts/android/bs-smoke.mjs --demo --routes "/dashboard,/tasks,/habits,/finance"`, or sign in on a phone. Check the four destinations and the More sheet (open, drag to close, tap an item), the top bar colour change on scroll, nothing under the status or gesture bars, the Dashboard + button sitting above the bottom bar, the Tasks lists drawer, and dark mode.

- [ ] (T-010) Check the permissions screen on a real phone (smoke runs can't sign in or tap system dialogs). Install the APK from a browser or file manager (not adb), sign in, and check the screen appears once. Tap each Allow and check the row turns "Allowed" when you return. On Android 13+/15+, check that a blocked Bank SMS request shows the "Allow restricted settings" steps and that they work. Also check dark mode, and Settings → Android → App permissions.

- [ ] (T-006) Check wallpaper colours on a real Android 12+ phone. Pick a strongly coloured wallpaper (green or red), open the app → Settings → Android → App permissions, and check the buttons follow it in light and dark. Change the wallpaper while the app is in the background and return. Then turn off Settings → Android → Wallpaper colours and check the brand blue comes back.

- [ ] (T-012) Test bank SMS import on a real phone (BrowserStack can't send SMS or sign in). Sign in, Settings → Device sync → Android → allow Bank SMS, tap "Import last 60 days", then compare /finance with the inbox. This writes real rows to your account, and the on-device parser has only been tested against made-up samples. No migration is needed: it writes the columns `process-sms` already writes. `process-sms` itself was refactored to import `../_shared/smsParsing.ts` and was NOT deployed; no deploy is needed for the app.

- [ ] (T-020) **Acceptance item not met: no screenshots of the new Notes screen or Settings → Android section.** The smoke run reaches only /login without a session (demo APK blocked, see T-003). Unblock T-003 and run `DEMO=1 bash scripts/android/build-apk.sh` then `node scripts/android/bs-smoke.mjs --demo --routes "/notes,/settings"`, or sign in on a phone. Check: Notes list, chips, + button above the bottom bar; open a note, type with the keyboard up (is there enough room?), Back saves it; folders sheet; tick a checklist row; long-press selects; Settings → Android rows, Sync now and version; Settings touch targets and switches; dark mode on both.

- [ ] (setup) Review and merge branch `android-loop` into `main` when you're happy — the loop never pushes.
- [ ] (setup) Back up the debug keystore `~/.android/debug.keystore`. If it's lost, the next APK can't update the installed app; you'd have to uninstall it first.
- [ ] (T-002) Allow the Android OAuth return URL — Google sign-in in the APK redirects to `lifeos://auth/callback`. If that URL isn't on Supabase's allowlist, Supabase falls back to the Site URL and the user ends up on the website instead of back in the app — Supabase dashboard → Authentication → URL Configuration → Redirect URLs → add `lifeos://auth/callback` (skip if it's already there for iOS). Then test on a device: tap "Continue with Google", pick an account, and check the app opens on /dashboard.
- [ ] (T-003) Let headless runs build the demo APK. The loop allowlist only permits the exact `bash scripts/android/build-apk.sh`, so agents can't run `DEMO=1 …` and the demo APK was never built or smoke-tested. Add `"Bash(DEMO=1 bash scripts/android/build-apk.sh)"` to the `allow` list in `scripts/loop/claude-settings.json` (agents can't edit `scripts/loop/`). Then check it once by hand: `DEMO=1 bash scripts/android/build-apk.sh && node scripts/android/bs-smoke.mjs --demo --routes "/,/dashboard,/tasks"`. `/` should land on the dashboard with sample data.
