# android-loop progress / handoff

## Current handoff

T-001 done (2026-11-28): CLAUDE.md now documents `mode=android` (→ `*.android.*`, web fallback,
`index.android.css` fallback) and `pnpm dev:android` / `build:android` / `android:apk`. Docs-only.
Verified: typecheck/lint/test green (33 files, 139 tests), APK built, 1 smoke run on Pixel 8 PASS
on `/` — still shows the web landing page with a light status-bar strip and content under it
(expected; T-002/T-004). Loop pipeline proven end to end.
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
