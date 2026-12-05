"""Optional labelled REAL messages. The file stays on the owner's machine (scripts/sms-encoder/real/ is
git-ignored). One JSON object per line:

  {"sender":"CIB","body":"...","kind":"transaction","direction":"out","amount":450,"currency":"EGP",
   "party":"CARREFOUR","balance":1200.5,"account_last4":"1234"}

kind: transaction, reversal, refund, declined, otp, promo, reminder, balance, other (the older
"promotion" and "notice" are accepted). Money kinds need direction and amount; currency defaults to
the one read from the text. party, balance and account_last4 are optional.

Split by a hash of the body, so it never changes between runs: 60% train, 20% dev, 20% test. Messages
that differ only in their digits stay in the same part.
"""
import hashlib, re

from common import currency_for, normalize, numbers, read_jsonl
from gen import KINDS, MONEY

ALIASES = {"promotion": "promo", "notice": "reminder"}


def part(body):
    shape = re.sub(r"\d+", "0", normalize(body)).lower()
    n = int(hashlib.sha256(shape.encode()).hexdigest(), 16) % 5
    return "test" if n == 0 else "dev" if n == 1 else "train"


def load(path):
    rows, problems = [], []
    for k, r in enumerate(read_jsonl(path)):
        body, text = r["body"], normalize(r["body"])
        kind = ALIASES.get(r["kind"], r["kind"])
        if kind not in KINDS:
            problems.append(f"line {k + 1}: unknown kind {r['kind']}")
            continue
        money = kind in MONEY
        direction = (r.get("direction") or "").lower() or None
        spans, amount_span = [], None

        def find(value, label):
            for s, e, v in numbers(text):
                if abs(v - float(value)) < 0.0005 and not any(s < b and a < e for a, b, _ in spans):
                    spans.append([s, e, label])
                    return s, e
            problems.append(f"line {k + 1}: {label.lower()} is not literally in the text")

        if r.get("amount") is not None:
            amount_span = find(r["amount"], "AMOUNT")
        if r.get("balance") is not None:
            find(r["balance"], "BALANCE")
        if r.get("account_last4"):
            i = text.find(str(r["account_last4"]))
            if i >= 0:
                spans.append([i, i + 4, "ACCOUNT"])
        if r.get("party"):
            i = text.lower().find(normalize(r["party"]).lower())
            if i >= 0:
                spans.append([i, i + len(r["party"]), "PARTY"])
        if money and (direction not in ("in", "out") or amount_span is None):
            problems.append(f"line {k + 1}: money message without direction and a literal amount; skipped")
            continue
        currency = r.get("currency") or currency_for(text, amount_span)
        expected = dict(kind=kind, direction=direction if money else None, amount=float(r["amount"]) if money else None,
                        currency=currency if money else None, party=r.get("party"), account_last4=r.get("account_last4"), balance=r.get("balance"))
        rows.append(dict(id=f"r{k + 1}", sender=r.get("sender", ""), body=body, kind=kind, direction=expected["direction"],
                         spans=spans, party_alt=[], tags=[], expected=expected, part=part(body)))
    return rows, problems
