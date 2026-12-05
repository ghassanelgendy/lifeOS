#!/usr/bin/env bash
# CPU experiment: retrain a COPY of the shipped ~300 KB classifier with extra, randomly assembled
# wordings, then score the copy on the test set. The shipped weights are not touched.
#   scripts/sms-bench/train-varied.sh <work-dir (empty or new)> <results-dir>
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; REPO="$HERE/../.."; W="$1"; RES="$2"
mkdir -p "$W/scripts" "$W/src/lib" "$W/supabase/functions"
cp -r "$REPO/scripts/sms-model" "$W/scripts/"; cp -r "$REPO/src/lib/smsModel" "$W/src/lib/"
cp -r "$REPO/supabase/functions/_shared" "$W/supabase/functions/"; cp "$REPO/package.json" "$W/"
python3 "$HERE/make-varied.py" "$W/varied.jsonl" 3000
(cd "$W" && node scripts/sms-model/train.ts --real varied.jsonl)
SMS_WEIGHTS="$W/src/lib/smsModel/weights.json" SMS_TAG=-varied node "$HERE/current.ts" "$RES"
for n in current classifier; do node "$HERE/hybrid.ts" "$RES/$n-varied.jsonl" "$RES/$n-varied.hybrid.jsonl"; done
