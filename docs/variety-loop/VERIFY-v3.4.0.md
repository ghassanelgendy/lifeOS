# Verification of the v3.4.0 release candidate

Branch `rc/v3.4.0`: v3.3.0 plus smarter categorisation (PR #105) and SMS "Needs review" (PR #107), merged and checked by someone who built neither.

## How it was tested

- **Unit and component tests**: vitest, with and without the CI placeholder Supabase variables. Android unit tests offline with Gradle.
- **Browser**: headless Chromium against production builds in the `web`, `android` and `ios` modes, in `en` and `ar-EG`, at 360 px and 1280 px, with an in-memory demo backend and synthetic data. A scratch copy of the source forced demo mode on and seeded rows; the shipped guard (Android debug builds only) is unchanged. A browser build is not a WebView or Safari.
- **Edge functions**: type-checked and run under Deno 2.9.8 with a stubbed Supabase client.
- **Database**: the repository's migrations run in order under PGlite, with Supabase's own schemas stubbed.

## Feature by feature

| Feature | Tested how | Result | Not testable here |
| --- | --- | --- | --- |
| Correct a transaction's category, rule saved | Unit tests; browser flow on all three builds; save, apply and undo under row-level security in PGlite | Pass | Real Supabase |
| Apply to past transactions, undo | Browser: only "Other" rows ticked, manual choice kept, undo restores, no new rows, totals unchanged | Pass after translating "Undo" | Large real histories; two devices editing at once |
| Suggested categories | Unit tests; browser | Pass | Quality on real merchants |
| SMS parsing: declined, reversal, currency | Unit tests, new hostile cases, rule benchmark before and after the money fix (unchanged) | Pass after fix | Wording of real banks not in the samples |
| Needs review: list, confirm, dismiss | Unit tests; browser on `android` and `ios`: new sender needs a direction, foreign amount left empty, offline keeps the message, double tap records once, typed Arabic digits | Pass after fix for a repeat confirmation during a slow upload | Receiving SMS, permissions, the encrypted store, backfill on a real phone |
| Export test samples | Unit tests; browser: names, amounts and card digits replaced | Pass | Share sheet; masking of real messages (the owner reads the text before sharing) |
| Native SMS queue | Gradle unit tests | Pass | Broadcast receiver, notification, installing the APK |
| Screen time categories: picker, guesses, needs-review filter, reset | Unit tests; browser: choice saved on the device and in synced settings, TikTok and Instagram shown as Social | Pass after aligning one translation | Real usage statistics, Android's own app category, the desktop tracker, sync between devices |
| `process-sms` | Deno: declined, foreign currency, card number and OTP skipped; purchase recorded once; newest rule wins; reversal; Arabic digits | Pass after fix | Deployed function, iOS Shortcut |
| `quick-expense` | Deno: known brand skips the AI, income and bank rules ignored, double tap once, bad amount refused | Pass | Live AI provider |
| `upload-screentime` | Deno: shared classifier, tracker category kept, user required | Pass | Deployed function |
| Finance totals | Browser: unchanged by recategorising; include exactly the confirmed review items | Pass | |
| Meal swap (v3.3.0) | Browser: options offered, "Just this day" leaves the plan alone | Pass | Real database |
| Skip gym day (v3.3.0) | Browser: plan moves one day, undo restores it | Pass | Sync between devices |
| Hijri calendar (v3.3.0) | Browser: toggle, day adjustment, English and Arabic labels | Pass | Match with the local moon sighting |
| Focus | Browser: start, pause, record early; unit tests | Pass after fix | Background timers, notifications, picture-in-picture |
| Page sweep | Dashboard, finance, screen time, health, calendar, focus, habits, tasks, settings, analytics, Needs review (`android`, `ios`) | No console errors or horizontal overflow | Real devices |

## Found and fixed during verification

1. Other currencies (and sometimes a card or account number) could be recorded as pounds by `process-sms` and by Android automatic import. This was also true of v3.3.0.
2. "Record session early" in Focus credited the whole session length instead of the time worked. Also true of v3.3.0.
3. Confirming a listed message again while its first upload was still running recorded it twice.
4. The "Undo" button on toasts was untranslated, and two features translated "Needs review" differently.
5. An Android test referred to a removed class, so no Android unit test could compile. It was removed and its case moved to the queue tests.
6. Demo screen time showed "NaN" (demo data only).

## Known limits

- A message that mentions another currency anywhere near an amount is not recorded automatically. Android lists it for review; `process-sms` skips it and it has to be added by hand.
- Android keeps unsure messages only on the phone.
- The Deno type check reports errors in `process-sms` and `quick-expense` that v3.3.0 also has.
- Some migrations do not apply to an empty database (older ordering and naming problems, also in v3.3.0), and migrations do not create every column the app uses. This release adds no migration.
- A malformed regular expression in a stored rule makes `process-sms` fail; the Android app ignores such rules.

## Release order

1. Confirm production has `20260906171706_transaction_rules_user_rls.sql`.
2. Deploy `process-sms`, `quick-expense` and `upload-screentime` from this branch, before any client that saves learned rules is released.
3. Send one test message through `process-sms` and one quick expense.
4. Set the version to 3.4.0, merge, then tag. The Android project changed, so this web bundle needs the new APK on Android.

## Check results

Run on commit `c6e8b47`, both without and with the CI placeholder variables.

| Check | Result |
| --- | --- |
| Typecheck | Pass |
| Lint | 0 errors, 6 warnings |
| Tests | 952 passed in 119 files |
| Builds: web, Android, iOS | Pass |
| Android unit tests, offline | 34 passed, 0 failures (run after the last Android change) |
