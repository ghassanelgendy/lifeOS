# android-loop progress / handoff

## Current handoff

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
