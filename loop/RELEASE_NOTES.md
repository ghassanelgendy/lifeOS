# lifeOS for Android: release notes (READY)

Version 3.0.2 (30002). Updated 2026-11-29. **Signed, R8-minified release APK built and verified with `apksigner verify`.**

## Install

1. Download the signed release APK (`lifeos-release-latest.apk`) onto your Android phone.
2. Open the downloaded `.apk`.
3. The first time, Android asks to let that browser or file manager install apps. Allow it, go back and tap Install.

> Note: A release-signed APK cannot overwrite a previously installed debug-signed APK; uninstall the debug build once before installing the release build. Back up `/mnt/data/toolchain/secrets/lifeos-release.keystore` and `keystore.properties` somewhere safe (see `loop/APPROVALS.md`).

## Steps you must do yourself

The app's permissions screen appears once after sign-in (later: Settings → Android → App permissions).

| What | Step |
|---|---|
| Notifications | Tap Allow. If blocked earlier, turn them on in Android's app notification settings. |
| Bank SMS | Tap Allow. If Android 13+ blocks it: Settings → Apps → lifeOS → ⋮ → Allow restricted settings, then try again. |
| Screen time | Turn on Usage Access for lifeOS in the screen that opens. Sideloaded installs may need the restricted-settings step first. |
| Health Connect | Allow in the Health Connect dialog. On Android 9–13, install Health Connect from the Play Store first. |
| Battery | Allow unrestricted battery use so background sync is not deferred. Some makers have extra battery limits. |
| Google sign-in | Once, in the Supabase dashboard: add `lifeos://auth/callback` to Redirect URLs (`APPROVALS.md`, T-002). |
| Steps, weight, workouts | Once, create the two tables with the SQL in `APPROVALS.md` (T-013). |

## What's included

- **Material 3 (Material You) across all core & secondary screens:** Dashboard, Tasks (M3 collapsible Extended FAB + haptic swipeable rows), Habits, Finance (M3 segmented tabs, themed charts, SMS-imported transaction badges), Calendar (360dp-safe grid), Health & Sleep (Health Connect card + Android copy), Screen Time (Android Usage Access status card + Sync now), Notes, Settings (+ Android section), Quran, Azkar, Qadaa, Weekly Planner, Focus, Points, Analytics, Chat.
- **Native Android capabilities:** Edge-to-edge system bars, Keystore-backed native Supabase session, delta screen-time WorkManager sync, on-device Egyptian bank SMS parser, Health Connect sync, local notification channels, adaptive/monochrome vector icons, SplashScreen API, R8 minification and release APK signing.

## Known limitations

- **Local reminders only, no FCM push yet:** `google-services.json` is not configured (see `APPROVALS.md` T-022).
- **Bank SMS parsing:** Parsed when the app runs or at next start; foreign-currency SMS are skipped.
- **Real-device checks remaining:** Google OAuth round-trip, live bank SMS backfill, Health Connect real-data sync, and on-device notification delivery require a signed-in physical device (see `loop/APPROVALS.md`).
