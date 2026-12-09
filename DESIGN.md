# lifeOS Android — design system

Material 3 (Material You) is the authority for the Android app. Polish skills
(`design-taste-frontend`, `ui-ux-pro-max`) may refine details; when they conflict with M3, M3 wins.

## Library choice

| Option | M3 coverage | Status (Nov 2026) | Fit for this codebase |
|---|---|---|---|
| **MUI (Material UI)** | Material Design **2**; MUI's own docs say it targets MD2, no M3 on the 2026 roadmap | Very active | Large runtime + Emotion styling engine alongside the existing Tailwind 4 setup; would look "Android 2019", not Material You |
| **@material/web** (Google's M3 web components) | Full M3 | **Maintenance mode** since 2024: Google reassigned the team, no planned work | Web components inside React 19 work but forms/events need wrappers; betting a new app on an unstaffed library is risky |
| **mdui 2** | Full M3, dynamic color helper | Active, community | Web components (same React friction); smaller ecosystem |
| **Actify / small React M3 kits** | Partial | Small maintainers | Low adoption; same risk as above |
| **M3 tokens + Tailwind 4 + own primitives** (chosen) | Whatever we build, generated from Google's official `@material/material-color-utilities` | Google's color library is actively used by Android itself | Reuses the existing Tailwind 4 + Radix-style primitives in `src/components/ui`; tokens are plain CSS variables, so **dynamic color is just overriding variables at runtime** from the native palette |

**Decision: M3 design tokens generated with `@material/material-color-utilities`, mapped into
Tailwind 4 `@theme` for android mode, with a small set of M3 primitives** (NavigationBar, TopAppBar,
FAB, Card, ListItem, Chip, Switch, Checkbox, SegmentedButton, BottomSheet, Dialog, Snackbar) built in
`src/components/m3/`. This is the only option that gives true Material You (wallpaper-driven color),
keeps one styling system, adds ~10 KB instead of a component framework, and doesn't depend on a library
in maintenance mode. The trade-off is that we own the primitives; the backlog builds them once (T-005/T-007),
and every later screen task reuses them.

## Color

Seed: brand blue `#3B82F6` (`--color-primary` in `index.web.css`), scheme **TonalSpot**
(Android's default). On Android 12+ the seed is replaced at runtime by the wallpaper palette
(T-006); these are the fallback values. Generated with material-color-utilities 0.3.0.

| Role | Light | Dark |
|---|---|---|
| `--md-sys-color-primary` | `#445e91` | `#adc6ff` |
| `--md-sys-color-on-primary` | `#ffffff` | `#112f60` |
| `--md-sys-color-primary-container` | `#d8e2ff` | `#2b4678` |
| `--md-sys-color-on-primary-container` | `#2b4678` | `#d8e2ff` |
| `--md-sys-color-secondary` | `#575e71` | `#bfc6dc` |
| `--md-sys-color-on-secondary` | `#ffffff` | `#293041` |
| `--md-sys-color-secondary-container` | `#dbe2f9` | `#3f4759` |
| `--md-sys-color-on-secondary-container` | `#3f4759` | `#dbe2f9` |
| `--md-sys-color-tertiary` | `#715573` | `#debcdf` |
| `--md-sys-color-on-tertiary` | `#ffffff` | `#402843` |
| `--md-sys-color-tertiary-container` | `#fcd7fb` | `#583e5b` |
| `--md-sys-color-on-tertiary-container` | `#583e5b` | `#fcd7fb` |
| `--md-sys-color-error` | `#ba1a1a` | `#ffb4ab` |
| `--md-sys-color-on-error` | `#ffffff` | `#690005` |
| `--md-sys-color-error-container` | `#ffdad6` | `#93000a` |
| `--md-sys-color-on-error-container` | `#93000a` | `#ffdad6` |
| `--md-sys-color-surface` | `#f9f9ff` | `#111318` |
| `--md-sys-color-on-surface` | `#1a1b20` | `#e2e2e9` |
| `--md-sys-color-surface-variant` | `#e1e2ec` | `#44474f` |
| `--md-sys-color-on-surface-variant` | `#44474f` | `#c4c6d0` |
| `--md-sys-color-surface-container-lowest` | `#ffffff` | `#0c0e13` |
| `--md-sys-color-surface-container-low` | `#f3f3fa` | `#1a1b20` |
| `--md-sys-color-surface-container` | `#eeedf4` | `#1e1f25` |
| `--md-sys-color-surface-container-high` | `#e8e7ef` | `#282a2f` |
| `--md-sys-color-surface-container-highest` | `#e2e2e9` | `#33353a` |
| `--md-sys-color-outline` | `#75777f` | `#8e9099` |
| `--md-sys-color-outline-variant` | `#c4c6d0` | `#44474f` |
| `--md-sys-color-inverse-surface` | `#2f3036` | `#e2e2e9` |
| `--md-sys-color-inverse-on-surface` | `#f0f0f7` | `#2f3036` |
| `--md-sys-color-inverse-primary` | `#adc6ff` | `#445e91` |
| `--md-sys-color-scrim` | `#000000` | `#000000` |
| `--md-sys-color-shadow` | `#000000` | `#000000` |

Dark theme follows the system (`prefers-color-scheme`) unless the user overrides it in Settings.

## Typography

Font: **Cairo** (already bundled, covers Latin + Arabic). Quran text keeps Scheherazade New / Amiri.
M3 type scale (size / line height / weight):

| Token | Size | Line | Weight |
|---|---|---|---|
| display-small | 36 | 44 | 400 |
| headline-large / medium / small | 32 / 28 / 24 | 40 / 36 / 32 | 400 |
| title-large / medium / small | 22 / 16 / 14 | 28 / 24 / 20 | 400 / 500 / 500 |
| body-large / medium / small | 16 / 14 / 12 | 24 / 20 / 16 | 400 |
| label-large / medium / small | 14 / 12 / 11 | 20 / 16 / 16 | 500 |

## Shape

Corner tokens: none 0 · extra-small 4 · small 8 · medium 12 · large 16 · extra-large 28 · full 9999 (dp).
Cards medium, FAB large, bottom sheets extra-large (top corners), chips small, nav-bar indicator full.

## Elevation

Tonal elevation (surface-container levels), not drop shadows: level0 surface · level1 container-low ·
level2 container · level3 container-high · level4/5 container-highest. Shadows only on FAB and menus.

## Motion

| Token | Easing | Duration |
|---|---|---|
| emphasized | cubic-bezier(0.2, 0, 0, 1) | 500ms |
| emphasized-decelerate (enter) | cubic-bezier(0.05, 0.7, 0.1, 1) | 400ms |
| emphasized-accelerate (exit) | cubic-bezier(0.3, 0, 0.8, 0.15) | 200ms |
| standard | cubic-bezier(0.2, 0, 0, 1) | 300ms |
| standard-decelerate / accelerate | (0, 0, 0, 1) / (0.3, 0, 1, 1) | 250 / 200ms |

Navigation-bar destination switch: fade-through. Push into detail: shared-axis X. Sheets: emphasized
decelerate in, accelerate out. Honour `prefers-reduced-motion` (cross-fade only).

## Layout and interaction

- Edge-to-edge always; insets via `--safe-area-inset-*` (Capacitor SystemBars, `insetsHandling: 'css'`).
- Touch targets ≥ 48×48dp; list items 56/72/88dp; navigation bar 80dp + bottom inset.
- Window size classes: compact (<600dp) uses the navigation bar; medium/expanded (tablets, foldables) uses a navigation rail.
- Haptics: selection tick on nav/segment change, confirm on completion, heavy on destructive confirm.
- RTL: Arabic UI mirrors layout (`dir="rtl"`); icons with direction (back, chevrons) mirror.
- Back: system back/predictive back closes the topmost layer (sheet → dialog → detail → destination root → background app).

## App identity

- Mark: the tree in a ring from `public/brand/lifeos-mark-tile.svg`, redrawn as Android vector drawables (the
  geometry is repeated in the launcher foreground, the legacy icons and the status icon; a test keeps them equal).
- Icon and splash use the **brand tile colour** `#161618` with the mark in `#F4F4F5` (`res/values/brand.xml`),
  in light and dark. This is separate from the blue UI seed above, and wallpaper colours don't replace it.
- Themed icons (Android 13+) use the mark as the monochrome layer.
- Splash: androidx `core-splashscreen` theme, gone at the activity's first frame (no artificial delay).
- Name: lifeOS. `versionName` / `versionCode` come from `package.json` (3.0.2 → 30002).

## Health Connect (native sync)

| Option | Background reads without a WebView | Fit |
|---|---|---|
| `@capgo/capacitor-health`, Capawesome Health, `@capacitor/health-fitness` | JS APIs; found nothing documenting that our WorkManager job could read changes-token deltas and upload while the app is closed | Reading would still need the app open, or a second native path beside the plugin |
| **Own Kotlin code on `androidx.health.connect:connect-client` 1.1.0** (chosen) | Yes: `HealthSyncWorker` reads and uploads with the shared native session | No new npm dependency; one bridge, one permissions screen; Android 9+ |

The app's only Kotlin is the `Health*.kt` files (the library API is coroutine based). `minSdk` is 26
(Android 8.0+, required by Capacitor 9; Android 7 devices stay on their last compatible version), matching
`connect-client`'s minimum SDK while `HealthConnect.kt` still guards calls for Android 9+ (API 28). Sleep goes to `upload-sleep`;
steps, weight and workouts go to `health_daily` / `health_workouts` (SQL queued in `loop/APPROVALS.md`).
Weight is deliberately not written to `inbody_scans`, whose rows are full body-composition scans.
The sync card sits at the top of Health and Sleep (M3 card, 48dp buttons).
