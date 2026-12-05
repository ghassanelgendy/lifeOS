#!/usr/bin/env bash
# Runs model:prompt pairs over the synthetic set, in order, skipping finished ones, builds the hybrid
# variants and rewrites the score tables.
#   scripts/sms-bench/run-all.sh [bench-dir] [model:prompt ...]     (after download.sh)
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
BENCH="${1:-/mnt/data/work/sms-bench}"; shift || true
RES="$BENCH/results"
SERVER="$(find "$BENCH/runtime/b13000" -name llama-server -type f | head -1)"
[ -f "$RES/current.jsonl" ] || node "$HERE/current.ts" "$RES"
specs=("$@")
[ ${#specs[@]} -gt 0 ] || specs=(
  LFM2.5-230M-Q4_K_M:zero LFM2.5-230M-Q4_K_M:shots
  LFM2-350M-Extract-Q4_K_M:zero LFM2-350M-Extract-Q4_K_M:shots LFM2-350M-Extract-Q4_K_M:schema
  gemma-3-270m-it-Q8_0:zero gemma-3-270m-it-Q8_0:shots
  Qwen3.5-0.8B-Q4_0:zero Qwen3.5-0.8B-Q4_0:shots
  LFM2-1.2B-Extract-Q4_K_M:zero LFM2-1.2B-Extract-Q4_K_M:schema
  LFM3-1.7B-Q4_K_M:zero LFM3-1.7B-Q4_K_M:shots)
for spec in "${specs[@]}"; do
  m="${spec%%:*}"; p="${spec#*:}"; name="$m.$p"
  [ -f "$RES/$name.meta.json" ] || python3 "$HERE/run-llm.py" "$SERVER" "$BENCH/models/$m.gguf" "$RES/$name" --prompt "$p"
  node "$HERE/hybrid.ts" "$RES/$name.jsonl" "$RES/$name.hybrid.jsonl"
  node "$HERE/hybrid.ts" "$RES/$name.jsonl" "$RES/$name.hybrid-veto.jsonl" --rules
  echo "finished $name $(date +%T)"
done
runs=()
for f in "$RES"/*.meta.json; do n="$(basename "$f" .meta.json)"; case "$n" in current*|classifier*) ;; *) runs+=("$n" "$n.hybrid" "$n.hybrid-veto");; esac; done
python3 "$HERE/score.py" "$RES" current classifier classifier-varied classifier-varied.hybrid "${runs[@]}" > "$RES/scores.md"
