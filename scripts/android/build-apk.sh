#!/usr/bin/env bash
# Builds the lifeOS Android debug APK (or release with BUILD_TYPE=release).
#   web bundle (vite --mode android) -> cap sync android -> gradle assemble
# Output: android/app/build/outputs/apk/<type>/app-<type>.apk, copied to $APK_OUT/.
#
# Public build config (Supabase URL + anon key) comes from $LIFEOS_BUILD_ENV, a file
# outside git. Values are exported for Vite, never echoed.
set -euo pipefail
cd "$(dirname "$0")/../.."
ROOT=$PWD
TOOLCHAIN="${TOOLCHAIN:-/mnt/data/toolchain}"
. "$TOOLCHAIN/env.sh"
BUILD_TYPE="${BUILD_TYPE:-debug}"
LIFEOS_BUILD_ENV="${LIFEOS_BUILD_ENV:-$TOOLCHAIN/secrets/android-build.env}"
APK_OUT="${APK_OUT:-/mnt/data/lifeos-apk}"

if [ -f "$LIFEOS_BUILD_ENV" ]; then
  set -a; . "$LIFEOS_BUILD_ENV"; set +a
else
  echo "[build-apk] WARNING: $LIFEOS_BUILD_ENV missing — APK will point at a placeholder backend" >&2
fi

[ -d node_modules ] || pnpm install --frozen-lockfile
echo "[build-apk] vite build --mode android"
pnpm exec vite build --mode android --logLevel warn
echo "[build-apk] cap sync android"
pnpm exec cap sync android >/dev/null

TASK="assemble$(tr '[:lower:]' '[:upper:]' <<<"${BUILD_TYPE:0:1}")${BUILD_TYPE:1}"
echo "[build-apk] gradle $TASK"
( cd android && bash ./gradlew --no-daemon -q "$TASK" )

APK="$ROOT/android/app/build/outputs/apk/$BUILD_TYPE/app-$BUILD_TYPE.apk"
[ "$BUILD_TYPE" = release ] && [ ! -f "$APK" ] && APK="$ROOT/android/app/build/outputs/apk/release/app-release-unsigned.apk"
[ -f "$APK" ] || { echo "[build-apk] FAILED: no APK at $APK" >&2; exit 1; }

mkdir -p "$APK_OUT"
SHA=$(git rev-parse --short HEAD)
DIRTY=$(git diff --quiet HEAD -- . 2>/dev/null || echo "-dirty")
DEST="$APK_OUT/lifeos-$BUILD_TYPE-$SHA$DIRTY.apk"
cp "$APK" "$DEST"
ln -sfn "$DEST" "$APK_OUT/lifeos-latest.apk"
echo "[build-apk] OK $(du -h "$DEST" | cut -f1) $DEST"
