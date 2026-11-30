#!/usr/bin/env bash
# Builds the lifeOS Android debug APK (or release with BUILD_TYPE=release).
# AAB=1 (with BUILD_TYPE=release) builds the signed app bundle for Google Play → lifeos-release-latest.aab.
# DEMO=1 (env or argument) builds the demo-mode debug APK → $APK_OUT/lifeos-demo-latest.apk.
#   web bundle (vite --mode android) -> cap sync android -> gradle assemble
# Output: android/app/build/outputs/apk/<type>/app-<type>.apk, copied to $APK_OUT/.
#   debug → lifeos-latest.apk; signed release (verified with apksigner) → lifeos-release-latest.apk;
#   release without a keystore (scripts/android/make-keystore.sh) → *-unsigned.apk, no "latest" link.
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

# DEMO=1: debug-only variant with a fake signed-in session + in-memory fixtures (src/lib/demo).
# It gets NO real backend config at all, so it cannot reach production even by accident.
DEMO="${DEMO:-0}"
for arg in "$@"; do [ "$arg" = "DEMO=1" ] && DEMO=1; done
if [ "$DEMO" = 1 ] && [ "$BUILD_TYPE" != debug ]; then
  echo "[build-apk] FAILED: DEMO=1 is debug-only (BUILD_TYPE=$BUILD_TYPE)" >&2
  exit 2
fi

if [ "$DEMO" = 1 ]; then
  export VITE_DEMO_MODE=1
  export VITE_SUPABASE_URL=https://demo.lifeos.invalid VITE_SUPABASE_ANON_KEY=demo-anon-key
  unset VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY
elif [ -f "$LIFEOS_BUILD_ENV" ]; then
  set -a; . "$LIFEOS_BUILD_ENV"; set +a
  unset VITE_DEMO_MODE
else
  echo "[build-apk] WARNING: $LIFEOS_BUILD_ENV missing — APK will point at a placeholder backend" >&2
  unset VITE_DEMO_MODE
fi
export VITE_ANDROID_BUILD_TYPE="$BUILD_TYPE"

AAB="${AAB:-0}"
if [ "$AAB" = 1 ] && [ "$BUILD_TYPE" != release ]; then
  echo "[build-apk] FAILED: AAB=1 needs BUILD_TYPE=release" >&2
  exit 2
fi

[ -d node_modules ] || pnpm install --frozen-lockfile
echo "[build-apk] vite build --mode android"
pnpm exec vite build --mode android --logLevel warn
echo "[build-apk] cap sync android"
pnpm exec cap sync android >/dev/null

if [ "$AAB" = 1 ]; then
  BUNDLE="$ROOT/android/app/build/outputs/bundle/release/app-release.aab"
  rm -f "$BUNDLE"
  echo "[build-apk] gradle bundleRelease"
  ( cd android && bash ./gradlew --no-daemon -q bundleRelease )
  [ -f "$BUNDLE" ] || { echo "[build-apk] FAILED: no bundle at $BUNDLE" >&2; exit 1; }
  # Gradle leaves the bundle unsigned when there is no keystore, and Play rejects that.
  jarsigner -verify "$BUNDLE" | grep -q '^jar verified' || { echo "[build-apk] FAILED: bundle is not signed" >&2; exit 1; }
  mkdir -p "$APK_OUT"
  DEST="$APK_OUT/lifeos-release-$(git rev-parse --short HEAD)$(git diff --quiet HEAD -- . 2>/dev/null || echo "-dirty").aab"
  cp "$BUNDLE" "$DEST"
  ln -sfn "$DEST" "$APK_OUT/lifeos-release-latest.aab"
  echo "[build-apk] OK $(du -h "$DEST" | cut -f1) $DEST"
  exit 0
fi

TASK="assemble$(tr '[:lower:]' '[:upper:]' <<<"${BUILD_TYPE:0:1}")${BUILD_TYPE:1}"
echo "[build-apk] gradle $TASK"
OUT_DIR="$ROOT/android/app/build/outputs/apk/$BUILD_TYPE"
rm -f "$OUT_DIR"/*.apk # never pick up an APK from an earlier build
( cd android && bash ./gradlew --no-daemon -q "$TASK" )

APK="$OUT_DIR/app-$BUILD_TYPE.apk"
UNSIGNED=0
if [ "$BUILD_TYPE" = release ] && [ ! -f "$APK" ]; then
  APK="$OUT_DIR/app-release-unsigned.apk"; UNSIGNED=1
fi
[ -f "$APK" ] || { echo "[build-apk] FAILED: no APK at $APK" >&2; exit 1; }

mkdir -p "$APK_OUT"
SHA=$(git rev-parse --short HEAD)
DIRTY=$(git diff --quiet HEAD -- . 2>/dev/null || echo "-dirty")
if [ "$DEMO" = 1 ]; then
  DEST="$APK_OUT/lifeos-demo-$SHA$DIRTY.apk"; LATEST="$APK_OUT/lifeos-demo-latest.apk"
elif [ "$UNSIGNED" = 1 ]; then
  DEST="$APK_OUT/lifeos-release-$SHA$DIRTY-unsigned.apk"; LATEST=""
  echo "[build-apk] WARNING: no release keystore — APK is UNSIGNED and cannot be installed" >&2
elif [ "$BUILD_TYPE" = release ]; then
  APKSIGNER=$(find "$ANDROID_HOME/build-tools" -maxdepth 2 -name apksigner | sort -V | tail -1)
  [ -n "$APKSIGNER" ] || { echo "[build-apk] FAILED: apksigner not found" >&2; exit 1; }
  "$APKSIGNER" verify --verbose --print-certs "$APK" || { echo "[build-apk] FAILED: signature check" >&2; exit 1; }
  DEST="$APK_OUT/lifeos-release-$SHA$DIRTY.apk"; LATEST="$APK_OUT/lifeos-release-latest.apk"
else
  DEST="$APK_OUT/lifeos-$BUILD_TYPE-$SHA$DIRTY.apk"; LATEST="$APK_OUT/lifeos-latest.apk"
fi
cp "$APK" "$DEST"
[ -z "$LATEST" ] || ln -sfn "$DEST" "$LATEST"
echo "[build-apk] OK $(du -h "$DEST" | cut -f1) $DEST"
