#!/usr/bin/env bash
# Fetches the llama.cpp release and the official GGUF files used by the SMS model study, and checks
# each against the SHA-256 published by GitHub / Hugging Face. Nothing is committed.
#   scripts/sms-bench/download.sh [bench-dir]
set -euo pipefail
BENCH="${1:-/mnt/data/work/sms-bench}"
LLAMA_TAG=b13000
LLAMA_SHA=a36d4c8c7e7cd80f6bef6d99289a6141d5adc6810c3854eaf3e0fe193179ed7a
mkdir -p "$BENCH/models" "$BENCH/runtime"

tgz="$BENCH/runtime/llama-$LLAMA_TAG-bin-ubuntu-x64.tar.gz"
[ -f "$tgz" ] || curl -fsSL -o "$tgz" "https://github.com/ggml-org/llama.cpp/releases/download/$LLAMA_TAG/llama-$LLAMA_TAG-bin-ubuntu-x64.tar.gz"
echo "$LLAMA_SHA  $tgz" | sha256sum -c -
if [ ! -d "$BENCH/runtime/$LLAMA_TAG" ]; then
  mkdir "$BENCH/runtime/$LLAMA_TAG"
  tar -xzf "$tgz" -C "$BENCH/runtime/$LLAMA_TAG"
fi

fetch() { # repo file
  local out="$BENCH/models/$2" want
  want=$(curl -fsSL "https://huggingface.co/api/models/$1/tree/main" |
    python3 -I -c 'import json,sys; print(next(f["lfs"]["oid"] for f in json.load(sys.stdin) if f["path"]==sys.argv[1]))' "$2")
  [ -f "$out" ] || { curl -fsSL -o "$out.part" "https://huggingface.co/$1/resolve/main/$2" && mv "$out.part" "$out"; }
  echo "$want  $out" | sha256sum -c -
}
fetch LiquidAI/LFM2.5-230M-GGUF LFM2.5-230M-Q4_K_M.gguf
fetch LiquidAI/LFM2-350M-Extract-GGUF LFM2-350M-Extract-Q4_K_M.gguf
fetch ggml-org/gemma-3-270m-it-GGUF gemma-3-270m-it-Q8_0.gguf
fetch ggml-org/Qwen3.5-0.8B-GGUF Qwen3.5-0.8B-Q4_0.gguf
fetch LiquidAI/LFM2-1.2B-Extract-GGUF LFM2-1.2B-Extract-Q4_K_M.gguf
fetch LiquidAI/LFM3-1.7B-GGUF LFM3-1.7B-Q4_K_M.gguf
echo ALL DONE
