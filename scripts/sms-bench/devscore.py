#!/usr/bin/env python3
"""One line per dev-set prediction file: how many messages ended with the right outcome (money messages
with direction, amount and currency right; everything else not counted as money).

    python3 scripts/sms-bench/devscore.py <results-dir>/*.jsonl
"""
import json, pathlib, sys
sys.argv, files = [sys.argv[0]], sys.argv[1:]
here = pathlib.Path(__file__).parent
gold = {r["id"]: r for r in map(json.loads, open(here / "dev-set.jsonl", encoding="utf-8"))}
MONEY = {"transaction", "reversal", "refund"}
for f in files:
    rows = [json.loads(l) for l in open(f, encoding="utf-8")]
    core = false = money = non = bad = 0
    for r in rows:
        want, got = gold[r["id"]]["expected"], r["pred"]
        bad += got.get("kind") == "invalid"
        if want["kind"] in MONEY:
            money += 1
            try: amount_ok = abs(float(got.get("amount")) - want["amount"]) < 0.0005
            except (TypeError, ValueError): amount_ok = False
            core += got.get("kind") in MONEY and amount_ok and got.get("direction") == want["direction"] and got.get("currency") == want["currency"]
        else:
            non += 1; false += got.get("kind") in MONEY
    ms = sorted(r["ms"] for r in rows)[len(rows) // 2]
    print(f"{pathlib.Path(f).stem:48} core {core}/{money}  false money {false}/{non}  right outcomes {core + non - false}/{len(rows)}  invalid {bad}  median {ms:.0f} ms")
