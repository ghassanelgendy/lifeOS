#!/usr/bin/env python3
"""Two-reader gate: a record is saved by itself only when the model (after the hybrid guards) and the
shipped small classifier both say money moved, with the same amount and direction. If only one says
money, or they differ, the message goes to "needs review". One fixed rule, no thresholds.

    python3 scripts/sms-bench/agree.py <results-dir> <model-run> [...]     (e.g. Qwen3.5-0.8B-Q4_0.zero)
"""
import json, os, pathlib, sys

here = pathlib.Path(__file__).parent
gold = {r["id"]: r for r in map(json.loads, open(os.environ.get("SMS_SET") or here / "synthetic-set.jsonl", encoding="utf-8"))}
MONEY = {"transaction", "reversal", "refund"}
res = pathlib.Path(sys.argv[1])
load = lambda n: {r["id"]: r["pred"] for r in map(json.loads, open(res / f"{n}.jsonl", encoding="utf-8"))}
small = load("classifier")

def amount(p):
    try: return round(float(p.get("amount")), 3)
    except (TypeError, ValueError): return None

print("| model (guarded) + classifier | saved automatically | of those right | non-money saved | money sent to review | money silently lost | non-money sent to review |")
print("|---|---|---|---|---|---|---|")
for name in sys.argv[2:]:
    big = load(name + ".hybrid")
    auto = right = bad_non = rev_money = lost = rev_non = money = non = 0
    for i, row in gold.items():
        a, b, want = big[i], small[i], row["expected"]
        is_money = want["kind"] in MONEY
        money += is_money; non += not is_money
        agree = a.get("kind") in MONEY and b.get("kind") in MONEY and amount(a) is not None and amount(a) == amount(b) and a.get("direction") == b.get("direction")
        if agree:
            auto += 1
            right += is_money and amount(a) == round(want["amount"], 3) and a.get("direction") == want["direction"] and a.get("currency") == want["currency"]
            bad_non += not is_money
        elif a.get("kind") in MONEY or b.get("kind") in MONEY:
            rev_money += is_money; rev_non += not is_money
        else:
            lost += is_money
    print(f"| {name} | {auto} | {right}/{auto} | {bad_non} | {rev_money}/{money} | {lost}/{money} | {rev_non}/{non} |")
