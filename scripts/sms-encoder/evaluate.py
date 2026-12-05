#!/usr/bin/env python3
"""Scores a trained reader against the gate.

    python evaluate.py --base <work>/pruned --weights <run>/weights.safetensors --out <results-dir>
    python evaluate.py --base <work>/pruned --onnx <work>/export/reader.int8.onnx --out <results-dir>

Steps: predict -> shipped safety guards (../sms-bench/hybrid.ts, needs Node 24 or newer) -> metrics.
The auto-save threshold is chosen on the hand-written dev sets only (and on the dev part of --real),
then applied unchanged to the 81-message test set. Nothing here learns from the test set.
"""
import argparse, json, math, os, pathlib, shutil, subprocess, sys

os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")

from common import HERE, MONEY, REPO, build_model, load_tokenizer, predict, read_jsonl, torch_logits
from gen import stream
from train import synthetic_gold

BENCH = REPO / "scripts" / "sms-bench"
GRID = [0.0, 0.3, 0.5, 0.6, 0.7, 0.8, 0.85, 0.9, 0.92, 0.94, 0.95, 0.96, 0.97, 0.975, 0.98, 0.985, 0.99, 0.992, 0.994, 0.996, 0.998, 0.999, 0.9995]


def guard(set_path, preds_path, out_path):
    node = shutil.which("node")
    if not node:
        raise SystemExit("Node.js (24 or newer) is needed for the safety guards in supabase/functions/_shared/smsGuard.ts")
    subprocess.run([node, str(BENCH / "hybrid.ts"), str(preds_path), str(out_path)], check=True, env={**os.environ, "SMS_SET": str(set_path)})
    return read_jsonl(out_path)


def right(want, got):
    try:
        amount = abs(float(got["amount"]) - float(want["amount"])) < 5e-4
    except (TypeError, ValueError):
        return False
    return got["direction"] == want["direction"] and amount and got["currency"] == want["currency"]


def metrics(gold, preds):
    by = {p["id"]: p for p in preds}
    money = [g for g in gold if g["expected"]["kind"] in MONEY]
    non = [g for g in gold if g["expected"]["kind"] not in MONEY]
    said = lambda g: by[g["id"]]["pred"]["kind"] in MONEY
    field = lambda f: sum(said(g) and by[g["id"]]["pred"].get(f) is not None and (
        abs(by[g["id"]]["pred"][f] - g["expected"][f]) < 5e-4 if f == "amount" else by[g["id"]]["pred"][f] == g["expected"][f]) for g in money)
    return {"n": len(gold), "money": len(money), "non_money": len(non),
            "false_money": sum(said(g) for g in non), "missed_money": sum(not said(g) for g in money),
            "direction": field("direction"), "amount": field("amount"), "currency": field("currency"),
            "core": sum(said(g) and right(g["expected"], by[g["id"]]["pred"]) for g in money),
            "kind": sum(by[g["id"]]["pred"]["kind"] == g["expected"]["kind"] for g in gold)}


def autosave(gold, preds, t):
    """Saved without asking: money after the guards, amount, direction and currency present, confidence >= t."""
    by = {p["id"]: p for p in preds}
    saved = correct = non = 0
    wrong = []
    for g in gold:
        p = by[g["id"]]
        q = p["pred"]
        if q["kind"] in MONEY and q["amount"] is not None and q["direction"] and q["currency"] and p["conf"] >= t:
            saved += 1
            is_money = g["expected"]["kind"] in MONEY
            ok = is_money and right(g["expected"], q)
            correct += ok
            non += not is_money
            if not ok:
                wrong.append(g["id"])
    money = sum(g["expected"]["kind"] in MONEY for g in gold)
    return {"t": t, "saved": saved, "correct": correct, "non_money_saved": non, "money": money,
            "precision": correct / saved if saved else None, "coverage": correct / money if money else None, "wrong": wrong}


def wilson_low(k, n, z=1.96):
    if not n:
        return None
    p = k / n
    return (p + z * z / (2 * n) - z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))) / (1 + z * z / n)


def choose(gold, preds):
    """Lowest threshold from which every higher one keeps dev precision at 99% or better."""
    chosen = None
    for t in reversed(GRID):
        a = autosave(gold, preds, t)
        if a["saved"] and a["precision"] < 0.99:
            break
        chosen = t
    return chosen if chosen is not None else GRID[-1]


def pct(k, n):
    return f"{100 * k / n:.1f}% ({k}/{n})" if n else "-"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", required=True)
    ap.add_argument("--weights")
    ap.add_argument("--onnx")
    ap.add_argument("--out", required=True)
    ap.add_argument("--device", default="auto")
    ap.add_argument("--threads", type=int, default=2)
    ap.add_argument("--heldout", type=int, default=3000)
    ap.add_argument("--real", help="labelled real messages; their dev and test parts are scored locally")
    ap.add_argument("--dev-only", action="store_true", help="leave the test sets unread (use while still changing things)")
    a = ap.parse_args()
    out = pathlib.Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    tok = load_tokenizer(a.base)
    pad = tok.token_to_id("<pad>")
    if a.onnx:
        from export import onnx_logits
        run = onnx_logits(a.onnx, a.threads)
    else:
        import torch
        torch.set_num_threads(a.threads)
        device = ("cuda" if torch.cuda.is_available() else "cpu") if a.device == "auto" else a.device
        run = torch_logits(build_model(a.base, a.weights).to(device).eval(), device)

    heldout = synthetic_gold(list(stream(999, "heldout", 0, a.heldout)))
    for r in heldout:
        r.update(party_alt=[], tags=[], sender=r.get("sender", ""))
        r["expected"].update(party=None, balance=None, account_last4=None)
    sets = {"test81": read_jsonl(BENCH / "synthetic-set.jsonl"), "dev24": read_jsonl(BENCH / "dev-set.jsonl"),
            "dev2": read_jsonl(HERE / "dev2.jsonl"), "heldout": heldout}
    if a.real:
        from realdata import load
        rows, problems = load(a.real)
        print(f"real data: {len(rows)} usable, {len(problems)} notes")
        for name in ("dev", "test"):
            sets["real_" + name] = [r for r in rows if r["part"] == name]

    if a.dev_only:
        del sets["test81"]
        sets.pop("real_test", None)
    raw, guarded = {}, {}
    for name, rows in sets.items():
        if not rows:
            continue
        sp = out / f"{name}.gold.jsonl"
        sp.write_text("".join(json.dumps({"id": r["id"], "sender": r["sender"], "body": r["body"]}, ensure_ascii=False) + "\n" for r in rows), encoding="utf-8")
        preds = predict(rows, tok, run, pad, batch_size=1 if name == "test81" else 32)
        pp = out / f"{name}.jsonl"
        pp.write_text("".join(json.dumps(p, ensure_ascii=False) + "\n" for p in preds), encoding="utf-8")
        raw[name] = preds
        guarded[name] = guard(sp, pp, out / f"{name}.hybrid.jsonl")

    dev_names = ["dev24", "dev2"] + (["real_dev"] if "real_dev" in guarded else [])
    dev_gold = [dict(r, id=f"{n}:{r['id']}") for n in dev_names for r in sets[n]]
    dev_preds = [dict(p, id=f"{n}:{p['id']}") for n in dev_names for p in guarded[n]]
    t = choose(dev_gold, dev_preds)

    report = {"threshold": t, "sets": {}}
    lines = [f"Auto-save threshold chosen on {' + '.join(dev_names)}: {t}", "",
             "| set | reader | false money | missed money | direction | amount | currency | core | auto-save precision | coverage | non-money saved | 9-way kind |",
             "|---|" + "---|" * 11]
    for name in guarded:
        gold = sets[name]
        entry = {}
        for label, preds in (("model", raw[name]), ("guarded", guarded[name])):
            m, s = metrics(gold, preds), autosave(gold, preds, t)
            entry[label] = {**m, "autosave": s}
            lines.append(f"| {name} | {label} | {m['false_money']}/{m['non_money']} | {m['missed_money']}/{m['money']} | "
                         f"{pct(m['direction'], m['money'])} | {pct(m['amount'], m['money'])} | {pct(m['currency'], m['money'])} | {pct(m['core'], m['money'])} | "
                         f"{pct(s['correct'], s['saved'])} | {pct(s['correct'], s['money'])} | {s['non_money_saved']} | {pct(m['kind'], m['n'])} |")
        entry["curve"] = [autosave(gold, guarded[name], g) for g in GRID]
        arabic = [g for g in gold if any("؀" <= c <= "ۿ" for c in g["body"])]
        for label, part in (("arabic", arabic), ("english", [g for g in gold if g not in arabic])):
            entry[label] = {**metrics(part, guarded[name]), "autosave": autosave(part, guarded[name], t)}
        report["sets"][name] = entry

    lines += ["", "| set (guarded) | language | false money | core | auto-save precision | coverage |", "|---|---|---|---|---|---|"]
    for name, e in report["sets"].items():
        for lang in ("arabic", "english"):
            m = e[lang]
            lines.append(f"| {name} | {lang} | {m['false_money']}/{m['non_money']} | {pct(m['core'], m['money'])} | "
                         f"{pct(m['autosave']['correct'], m['autosave']['saved'])} | {pct(m['autosave']['correct'], m['money'])} |")

    main_set = "real_test" if "real_test" in report["sets"] else "test81"
    verdicts = {}
    for name in [n for n in ["test81"] + (["real_test"] if main_set == "real_test" else []) if n in report["sets"]]:
        g = report["sets"][name]["guarded"]
        s = g["autosave"]
        core = g["core"] / g["money"] if g["money"] else 0
        ok_core = core >= 0.90
        ok_auto = bool(s["saved"]) and s["precision"] >= 0.99 and s["coverage"] >= 0.60
        low = wilson_low(s["correct"], s["saved"])
        verdicts[name] = {"core": core, "core_pass": ok_core, "precision": s["precision"], "coverage": s["coverage"],
                          "autosave_pass": ok_auto, "precision_95_low": low, "pass": ok_core and ok_auto}
        # Could any threshold have met the auto-save half? Looked at after the fact, for information only.
        best = [c for c in report["sets"][name]["curve"] if c["saved"] and c["precision"] >= 0.99]
        verdicts[name]["best_coverage_at_99_any_threshold"] = max((c["coverage"] for c in best), default=0)
        lines += ["", f"GATE on {name}: core {100 * core:.1f}% (need 90) {'ok' if ok_core else 'FAIL'}; "
                      f"auto-save precision {pct(s['correct'], s['saved'])} (need 99) at coverage {100 * (s['coverage'] or 0):.1f}% (need 60) "
                      f"{'ok' if ok_auto else 'FAIL'} -> {'PASS' if ok_core and ok_auto else 'FAIL'}",
                  f"  95% lower bound on that precision: {100 * low:.1f}%" if low is not None else "  nothing saved",
                  f"  best coverage at >=99% precision over any threshold (hindsight, not a result): {100 * verdicts[name]['best_coverage_at_99_any_threshold']:.1f}%"]
    report["gate"] = verdicts
    text = "\n".join(lines) + "\n"
    (out / "report.md").write_text(text, encoding="utf-8")
    json.dump(report, open(out / "report.json", "w"), indent=1)
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    print(text)


if __name__ == "__main__":
    main()
