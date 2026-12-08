#!/usr/bin/env python3
"""How much does generator output overlap the 81 test messages? Reports only; nothing is filtered or
tuned from it. Digits are masked. A "run" is N consecutive words shared by a test and a generated body.

    python leakcheck.py [--count 200000]
"""
import argparse, re

from common import REPO, normalize, read_jsonl
from gen import stream


def words(text):
    masked = re.sub(r"\d+(?:[.,:/-]\d+)*", " ", normalize(text).lower())  # numbers do not count as words
    return re.findall(r"[^\W\d_]+", masked)


def grams(w, n):
    return {tuple(w[i:i + n]) for i in range(len(w) - n + 1)}


ap = argparse.ArgumentParser()
ap.add_argument("--count", type=int, default=200000)
a = ap.parse_args()
test = read_jsonl(REPO / "scripts" / "sms-bench" / "synthetic-set.jsonl")
sizes = (4, 6, 8)
generated = {n: set() for n in sizes}
bodies, parties = set(), set()
for m in stream(1, "train", 0, a.count):
    w = words(m["body"])
    bodies.add(tuple(w))
    for n in sizes:
        generated[n] |= grams(w, n)
    parties |= {" ".join(words(m["body"][s:e])) for s, e, l in m["spans"] if l == "PARTY"}
print(f"generated messages: {a.count}")
print(f"identical bodies (digits masked): {sum(tuple(words(t['body'])) in bodies for t in test)}/{len(test)}")
for n in sizes:
    have = [t for t in test if grams(words(t["body"]), n)]
    hit = [t for t in have if grams(words(t["body"]), n) & generated[n]]
    print(f"test messages sharing a {n}-word run with any generated one: {len(hit)}/{len(have)}")
gold = [" ".join(words(t["expected"]["party"])) for t in test if t["expected"]["party"]]
print(f"test party names that appear as a generated party: {sum(p in parties for p in gold)}/{len(gold)}")
