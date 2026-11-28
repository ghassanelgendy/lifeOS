#!/usr/bin/env bash
# The definition of "done" for an android-loop task. Exit 0 only if ALL pass:
#   1. typecheck  2. lint  3. unit tests  4. debug APK build
#   5. secret scan of the commits being gated (no value from secrets/*.env may appear)
#   6. real-device smoke test on BrowserStack (skipped with a warning, not failed,
#      when BrowserStack itself is unavailable or out of minutes — exit code 3)
#
#   scripts/loop/gate.sh [BASE_SHA] [SMOKE_ROUTES]
set -uo pipefail
cd "$(dirname "$0")/../.."
TOOLCHAIN="${TOOLCHAIN:-/mnt/data/toolchain}"
. "$TOOLCHAIN/env.sh"
BASE="${1:-}"
ROUTES="${2:-/}"
fail() { echo "[gate] FAIL: $*"; exit 1; }

echo "[gate] 1/6 typecheck";  pnpm -s typecheck  >/tmp/gate-tc.$$ 2>&1 || { tail -40 /tmp/gate-tc.$$; fail typecheck; }
echo "[gate] 2/6 lint";       pnpm -s lint       >/tmp/gate-lint.$$ 2>&1 || { tail -40 /tmp/gate-lint.$$; fail lint; }
echo "[gate] 3/6 tests";      pnpm -s test       >/tmp/gate-test.$$ 2>&1 || { grep -E 'FAIL|✗|×|Error' /tmp/gate-test.$$ | head -40; fail tests; }
echo "[gate] 4/6 apk build";  bash scripts/android/build-apk.sh >/tmp/gate-apk.$$ 2>&1 || { tail -40 /tmp/gate-apk.$$; fail "apk build"; }
rm -f /tmp/gate-tc.$$ /tmp/gate-lint.$$ /tmp/gate-test.$$

echo "[gate] 5/6 secret scan"
if [ -n "$BASE" ]; then
  DIFF=$(git diff "$BASE"..HEAD 2>/dev/null)
  for f in "$TOOLCHAIN"/secrets/*.env; do
    [ -f "$f" ] || continue
    while IFS='=' read -r k v; do
      [ "${#v}" -ge 12 ] || continue
      case "$k" in VITE_SUPABASE_URL) continue;; esac   # public, may legitimately appear
      if grep -qF -- "$v" <<<"$DIFF"; then fail "secret value of $k found in committed diff"; fi
    done < "$f"
  done
fi

echo "[gate] 6/6 device smoke ($ROUTES)"
node scripts/android/bs-smoke.mjs "${APK_OUT:-/mnt/data/lifeos-apk}/lifeos-latest.apk" --routes "$ROUTES" 2>&1 | tail -15
rc=${PIPESTATUS[0]}
if [ "$rc" = 3 ]; then echo "[gate] WARN: BrowserStack unavailable — smoke skipped"; rc=0; fi
[ "$rc" = 0 ] || fail "device smoke"
grep -h '^\[build-apk\] OK' /tmp/gate-apk.$$ ; rm -f /tmp/gate-apk.$$
echo "[gate] PASS"
