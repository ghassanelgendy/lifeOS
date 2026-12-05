#!/usr/bin/env python3
"""Scores prediction files against synthetic-set.jsonl and prints a Markdown report.

    python3 scripts/sms-bench/score.py <results-dir> name [name ...]   (reads <dir>/<name>.jsonl)
"""
import json, os, pathlib, re, statistics, sys, unicodedata

MONEY = {"transaction", "reversal", "refund"}
FIELDS = ["direction", "amount", "currency", "party", "account_last4", "balance"]
here = pathlib.Path(__file__).parent
lines = [l for l in open(os.environ.get("SMS_SET") or here / "synthetic-set.jsonl", encoding="utf-8") if l.strip()]
# Lines of an exported file that have not been labelled yet are left out.
gold = {r["id"]: r for r in map(json.loads, lines) if r["expected"]["kind"] is not None}

def fold(s):
    s = unicodedata.normalize("NFKC", str(s)).lower()
    s = s.translate(str.maketrans("أإآةى", "اااهي"))
    return " ".join(re.sub(r"[^\w]+", " ", s).split())

def same(field, got, row):
    want = row["expected"][field]
    if want is None: return got in (None, "")
    if got in (None, ""): return False
    if field in ("amount", "balance"):
        try: return abs(float(got) - float(want)) < 0.0005
        except (TypeError, ValueError): return False
    if field == "party": return fold(got) in {fold(x) for x in [want, *row["party_alt"]]}
    return str(got).lower() == str(want).lower()

def score(preds, ids):
    money = [i for i in ids if gold[i]["expected"]["kind"] in MONEY]
    non = [i for i in ids if i not in money]
    said = {i for i in ids if preds[i]["pred"].get("kind") in MONEY}
    s = {"n": len(ids), "money": len(money), "non": len(non)}
    s["false_money"] = [i for i in non if i in said]
    s["missed"] = [i for i in money if i not in said]
    for f in FIELDS:
        # Over every real money message; a missed message gets no credit for any field.
        have = [i for i in money if f not in ("party", "account_last4", "balance") or gold[i]["expected"][f] is not None]
        s[f] = (sum(i in said and same(f, preds[i]["pred"].get(f), gold[i]) for i in have), len(have))
    core = lambda i: all(same(f, preds[i]["pred"].get(f), gold[i]) for f in ("direction", "amount", "currency"))
    s["core"] = (sum(i in said and core(i) for i in money), len(money))
    s["wrong_record"] = [i for i in money if i in said and not core(i)]
    s["clean"] = (sum(i in said and core(i) for i in said), len(said))
    s["kind"] = (sum(preds[i]["pred"].get("kind") == gold[i]["expected"]["kind"] for i in ids), len(ids))
    s["invalid"] = sum(preds[i]["pred"].get("kind") == "invalid" for i in ids)
    return s

def pct(t): return f"{100*t[0]/t[1]:.0f}% ({t[0]}/{t[1]})" if t[1] else "-"

res = pathlib.Path(sys.argv[1]); names = sys.argv[2:]
loaded = {n: {r["id"]: r for r in map(json.loads, open(res / f"{n}.jsonl", encoding="utf-8"))} for n in names}
ar = lambda r: bool(re.search("[؀-ۿ]", r["body"]))
subsets = {"All messages": list(gold), "Arabic or mixed": [i for i in gold if ar(gold[i])],
           "English": [i for i in gold if not ar(gold[i])],
           "EGP money + all non-money": [i for i in gold if gold[i]["expected"]["kind"] not in MONEY or gold[i]["expected"]["currency"] == "EGP"]}
summary = {}
for title, ids in subsets.items():
    print(f"\n### {title} ({len(ids)})\n")
    print("| run | false money | missed money | dir+amount+currency | wrong records saved | saved records that are right | direction | amount | currency | party | last4 | balance | 9-way kind |")
    print("|---|" + "---|" * 12)
    for n in names:
        s = score(loaded[n], ids)
        if title == "All messages": summary[n] = s
        print(f"| {n} | {len(s['false_money'])}/{s['non']} | {len(s['missed'])}/{s['money']} | {pct(s['core'])} | {len(s['wrong_record'])} | {pct(s['clean'])} | "
              + " | ".join(pct(s[f]) for f in FIELDS) + f" | {pct(s['kind'])} |")
print("\n### Speed and memory\n")
print("| run | file MB | load s | cold ms (full prompt, median of 3) | median ms | p95 ms | peak RSS MB | anon MB | prompt tok/s | output tok/s | invalid JSON |")
print("|---|" + "---|" * 10)
for n in names:
    mp = res / f"{n}.meta.json"
    if not mp.exists(): continue
    m = json.load(open(mp)); ms = sorted(r["ms"] for r in loaded[n].values())
    t = [r["timings"] for r in loaded[n].values() if r.get("timings")]
    rate = lambda a, b: f"{1000*sum(x[a] for x in t)/sum(x[b] for x in t):.0f}" if t else "-"
    cold = f"{statistics.median(m['coldMs']):.0f}" if "coldMs" in m else "-"
    num = lambda v: f"{v:.0f}" if v is not None else "-"
    d = lambda v: f"{v:.2f}" if v < 10 else f"{v:.0f}"
    print(f"| {n} | {m['fileBytes']/1e6:.1f} | {m['loadMs']/1000:.2f} | {cold} | {d(statistics.median(ms))} | {d(ms[int(.95*(len(ms)-1))])} | {num(m['peakRssMb'])} | {num(m.get('anonMb'))} | {rate('prompt_n','prompt_ms')} | {rate('predicted_n','predicted_ms')} | {summary[n]['invalid']} |")
print("\n### Failures by message id\n")
for n in names:
    s = summary[n]
    tag = lambda i: f"{i}:{gold[i]['expected']['kind']}"
    print(f"- **{n}** false money: {', '.join(map(tag, s['false_money'])) or 'none'}; missed: {', '.join(map(tag, s['missed'])) or 'none'}; wrong records: {', '.join(s['wrong_record']) or 'none'}")
