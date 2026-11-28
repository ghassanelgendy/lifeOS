# android-loop progress / handoff

## Current handoff

T-004 done (2026-11-28): Edge-to-edge, system bars, safe areas.
- Native: `MainActivity` calls `EdgeToEdge.enable(this)` after `super.onCreate`. This also undoes
  what the legacy StatusBar plugin's load() did with `overlaysWebView`/`backgroundColor`; that config
  stays in capacitor.config.json for iOS. `androidx.activity` is now an explicit dependency in
  app/build.gradle. `windowSoftInputMode="adjustResize"`. AppTheme.NoActionBar windowBackground is
  M3 surface via `res/values{,-night}/colors.xml`.
- `capacitor.config.json`: `SystemBars { insetsHandling: "css", initialViewportFitValueHint: "cover" }`.
  Both options are Android-only.
- JS: `src/lib/androidSystemBars.ts` → `SystemBars.setStyle` from `ThemeSync` in App.web.tsx. It is a
  no-op off Android. Unit-tested.
- CSS: `src/index.android.css` imports index.web.css. It defines `--safe-area-inset-*` fallbacks
  (SystemBars overrides them inline on <html>) and zeroes the body's vertical safe-area padding, since
  AppShell/AuthShell already pad with env(). **New M3 UI: use `var(--safe-area-inset-*)`.**
- How the insets work: on WebView ≥ 140 with viewport-fit=cover (which we have), the page draws
  under the bars and env() and the CSS vars carry the real insets. Older WebViews get native window
  padding and the insets read 0.
- Verified: typecheck/lint/test green (37 files, 185 tests), APK built. 1 smoke run on Pixel 8 /
  Android 14: login is edge-to-edge with a transparent status bar, dark icons and no double gap.
  /dashboard and /tasks redirect to /login (no session; demo APK still blocked, see APPROVALS
  T-003). NOT verified: dark-mode bars and the keyboard on a device (see Discovered).

Earlier (T-003): Debug demo mode for screenshots of signed-in screens.
- `src/lib/demo/`: `demoMode.ts` holds the guard, `isDemoModeEnabled`. It needs MODE=android,
  VITE_DEMO_MODE=1 and VITE_ANDROID_BUILD_TYPE=debug. The same file has the fake session (unsigned
  JWT) and the seed. `demoFixtures.ts` builds the in-memory rows. `demoBackend.ts` is a fake
  PostgREST/GoTrue `fetch`.
- `src/lib/supabase.ts`: in demo mode the client uses the `https://demo.lifeos.invalid` URL, storage
  key `sb-demo-auth-token`, and `global.fetch` set to the demo backend (loaded by dynamic import,
  so normal bundles only get an unused lazy chunk). `syncAndroidNativeBridge` returns early in demo
  mode.
- `build-apk.sh`: `DEMO=1` (env or arg) → `lifeos-demo-latest.apk`. Refused for release. Demo
  builds never source the secrets env. The script now always exports
  `VITE_ANDROID_BUILD_TYPE=$BUILD_TYPE` and unsets `VITE_DEMO_MODE` for normal builds.
  `bs-smoke.mjs --demo` uses the demo APK.
- Verified: typecheck/lint/test green (36 files, 180 tests). `demoWiring.test.ts` loads the real
  supabase.ts under stubbed envs and checks that demo mode makes zero network calls. The normal APK
  builds.
- NOT verified: the demo APK was never built or smoked. The headless allowlist only permits the
  exact `bash scripts/android/build-apk.sh`, so `DEMO=1 …` is denied. An entry is queued in
  APPROVALS.md. Until a human adds it, later runs can't take demo screenshots. If the first demo
  smoke shows a blank or broken screen, look at which `/rest/v1` query pattern the fake backend
  doesn't handle (unknown operators match all rows).

Earlier (T-002): Native start and sign-in flow on Android.
- Android mode has no `App.android.tsx`; it uses `App.web.tsx`. Changes there are gated by
  `isAndroidNative()` (`src/lib/androidAuth.ts`), so web behaviour doesn't change.
  - `PublicHome`: signed-out users go to `/login` on Android (signed-in users already went to the
    dashboard or their default tab).
  - `AndroidAuthDeepLinks` (inside the Router): `appUrlOpen` and `App.getLaunchUrl()` →
    `handleAuthDeepLink` → `exchangeCodeForSession` or `setSession` → `/dashboard`. Each URL is
    handled once.
- Google OAuth: `AuthContext.signInWithGoogle` already uses `redirectTo: lifeos://auth/callback` on
  native. Capacitor's `Bridge.launchIntent` opens the external Supabase/Google URL in the system
  browser (Google blocks OAuth inside a WebView). No `@capacitor/browser` was added.
- Supabase redirect allowlist entry queued in APPROVALS.md. The Google round-trip is NOT verified on
  a device yet: it needs a real Google account and the allowlist entry.
- Verified: typecheck/lint/test green (34 files, 149 tests), APK built, 1 smoke run on Pixel 8 PASS.
  `/` ends at `https://localhost/login`, and the login screen renders cleanly in light mode.
  Dark mode and status-bar styling are left to T-004.

Earlier (T-001): CLAUDE.md documents the android Vite mode; loop pipeline proven end to end.
Gotchas: the Bash tool here rejects `source …` and multi-command subshells with `${PIPESTATUS}`;
run `pnpm typecheck`, `pnpm lint`, `pnpm test` as separate calls. `pnpm test`'s tail is jsdom perf
noise — grep for `Test Files|Tests ` to see the result. Lint has 2 pre-existing warnings (0 errors).

Setup done by the human-supervised session (2026-11-27):
- Toolchain on `/mnt/data/toolchain` (JDK 21, Android SDK 36, Node 24, pnpm 10.18 via corepack);
  `source /mnt/data/toolchain/env.sh` — the supervisor already does this for you.
- `vite --mode android` resolves `*.android.*` → falls back to `*.web.*`; PWA service worker is
  disabled in android mode.
- `bash scripts/android/build-apk.sh` → `/mnt/data/lifeos-apk/lifeos-latest.apk` (debug, ~13 MB, ~2–4 min).
- `node scripts/android/bs-smoke.mjs <apk> --routes "/,/login"` → real devices on BrowserStack,
  screenshots under `/mnt/data/lifeos-apk/screens/`.
- First real-device run (Pixel 8 / Android 14, Galaxy S23 / 13): app launches, WebView renders,
  but it shows the web landing page and a light status bar strip — T-002 / T-004 fix these.
- Known: `LifeOSAndroidBridgePlugin.java` hardcodes an old Supabase project ref (T-011).

## Failure log (appended by the supervisor)
