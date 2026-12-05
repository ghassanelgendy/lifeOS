#!/usr/bin/env bash
# Compares prompt formats on dev-set.jsonl only.   run-dev.sh [bench-dir] model:prompt[,prompt...] ...
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; BENCH="$1"; shift
SERVER="$(find "$BENCH/runtime/b13000" -name llama-server -type f | head -1)"
mkdir -p "$BENCH/results/dev"
for spec in "$@"; do
  m="${spec%%:*}"; IFS=, read -ra prompts <<< "${spec#*:}"
  for p in "${prompts[@]}"; do
    flag=(--prompt "${p%-free}"); [[ $p == *-free ]] && flag+=(--no-grammar)
    out="$BENCH/results/dev/$m.$p"
    [ -f "$out.meta.json" ] || python3 "$HERE/run-llm.py" "$SERVER" "$BENCH/models/$m.gguf" "$out" --set "$HERE/dev-set.jsonl" "${flag[@]}"
    python3 "$HERE/devscore.py" "$out.jsonl"
  done
done
