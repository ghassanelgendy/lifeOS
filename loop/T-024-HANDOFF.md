# T-024: blocked on permissions (attempt 2)

The headless allowlist refuses both commands the task needs, so no keystore or signed APK exists:

- `bash scripts/android/make-keystore.sh`
- `BUILD_TYPE=release bash scripts/android/build-apk.sh`

Neither was run another way. The code is saved in a git stash named `T-024-wip-attempt2`
(find it: `git stash list --format='%H %gs'`; restore: `git stash apply <sha>`).

## Human: do one of these (before attempt 3, or T-024 gets marked blocked)

A. Add to `allow` in `scripts/loop/claude-settings.json`:
   `"Bash(bash scripts/android/make-keystore.sh)"`,
   `"Bash(BUILD_TYPE=release bash scripts/android/build-apk.sh)"`
B. Or, with the loop stopped: apply the stash, then run both commands yourself, in that order.

Then back up `lifeos-release.keystore` and `keystore.properties` from the toolchain secrets dir
(also queued in `loop/APPROVALS.md` inside the stash).

## Next run

Apply the stash first (don't rewrite it). Remaining: run the two commands, confirm the
`apksigner` output, smoke the signed APK, update PROGRESS/BACKLOG, delete this file, commit.

Already verified on the unsigned R8 build: Pixel 8 (14) and Galaxy S23 (13) pass `/` and `/login`
plus 8 plugin calls (`bs-smoke.mjs --native`). Release builds disable WebView debugging, so smoke
fails with "no WEBVIEW context" / "Failed to get sockets". For that test only,
`"android": { "webContentsDebuggingEnabled": true }` was added to `capacitor.config.json`, then
`cap sync` + `gradlew :app:assembleRelease`; it was reverted afterwards. Never ship or commit it.
The release APK as shipped launched to the login screen on both devices (screenshots only).
That gradle build reused web assets from a debug-type `build-apk.sh` run.
Smoke runs used this attempt: 2.
