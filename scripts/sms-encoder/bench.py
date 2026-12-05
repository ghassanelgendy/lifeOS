#!/usr/bin/env python3
"""Size, memory and latency of the ONNX reader on this machine, one message at a time, without PyTorch.

    python bench.py --model <work>/export/reader.int8.onnx --tokenizer <work>/export --threads 2
"""
import argparse, json, os, pathlib, statistics, sys, time

os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")


def rss_mb():
    try:
        import resource
    except ImportError:  # Windows
        return None
    scale = 1 if sys.platform == "darwin" else 1024
    return resource.getrusage(resource.RUSAGE_SELF).ru_maxrss * scale / 1e6


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", required=True)
    ap.add_argument("--tokenizer", required=True)
    ap.add_argument("--threads", type=int, default=2)
    a = ap.parse_args()
    start_rss = rss_mb()
    t0 = time.perf_counter()
    from common import REPO, load_tokenizer, predict, read_jsonl
    from export import onnx_logits
    tok = load_tokenizer(a.tokenizer)
    run = onnx_logits(a.model, a.threads)
    pad = tok.token_to_id("<pad>")
    load = time.perf_counter() - t0
    rows = read_jsonl(REPO / "scripts" / "sms-bench" / "synthetic-set.jsonl")
    t0 = time.perf_counter()
    predict(rows[:1], tok, run, pad, batch_size=1)
    first = 1000 * (time.perf_counter() - t0)
    ms = sorted(p["ms"] for _ in range(3) for p in predict(rows, tok, run, pad, batch_size=1))
    files = [pathlib.Path(a.model), pathlib.Path(a.tokenizer) / "tokenizer.json"]
    out = {"threads": a.threads, "model_mb": files[0].stat().st_size / 1e6, "tokenizer_mb": files[1].stat().st_size / 1e6,
           "load_s": load, "first_message_ms": first, "median_ms": statistics.median(ms), "p95_ms": ms[int(0.95 * (len(ms) - 1))],
           "peak_rss_mb": rss_mb(), "interpreter_rss_mb": start_rss}
    print(json.dumps(out, indent=1))


if __name__ == "__main__":
    main()
