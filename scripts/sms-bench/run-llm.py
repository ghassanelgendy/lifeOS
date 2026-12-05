#!/usr/bin/env python3
"""Runs one GGUF model over the synthetic set through llama-server with a JSON-schema grammar.

    python3 scripts/sms-bench/run-llm.py <llama-server> <model.gguf> <out-prefix> [--prompt zero|shots|schema|inline|schema-inline]
        [--set file.jsonl] [--no-grammar] [--threads 2]
"""
import argparse, json, os, pathlib, subprocess, time, urllib.request

ap = argparse.ArgumentParser()
ap.add_argument("server"); ap.add_argument("model"); ap.add_argument("out")
ap.add_argument("--prompt", choices=["zero", "shots", "schema", "inline", "schema-inline"], default="zero")
ap.add_argument("--set", default=str(pathlib.Path(__file__).with_name("synthetic-set.jsonl")))
ap.add_argument("--no-grammar", action="store_true"); ap.add_argument("--threads", type=int, default=2)
ap.add_argument("--port", type=int, default=8189)
ap.add_argument("--limit", type=int, default=0, help="only this many messages, evenly spread (latency checks)")
a = ap.parse_args()

# Shared by every model. Two harness faults were fixed after looking at early outputs, and every model
# was then rerun: amounts typed as JSON numbers made the grammar cut "9,750.00" down to 9 (they are now
# copied as strings and converted in code), and an example amount in this prompt was being copied into
# answers (removed). The wording was not otherwise tuned.
SYSTEM = """You read one SMS from a bank or mobile wallet and return a JSON object with these fields:
kind: "transaction" (money has moved), "reversal" (an earlier charge was undone and the money came back), "refund" (a merchant returned money), "declined" (a payment or transfer failed, no money moved), "otp" (a one-time code), "promo" (advertising or an offer), "reminder" (a bill or instalment that is due later), "balance" (only reports a balance), "other".
direction: "in" if money came to the account owner, "out" if money left, null if no money moved.
amount: the amount that moved, digits copied exactly as written, null if no money moved. Never the balance or a fee.
currency: ISO code such as EGP, SAR, AED, KWD, QAR, USD; null if none.
party: the merchant, person or company on the other side, copied exactly from the message; null if none is named.
account_last4: last four digits of the card or account, null if not shown.
balance: the remaining balance or available limit stated in the message, digits copied exactly as written, null if not shown.
Messages may be in English or Arabic. Reply with JSON only."""

def obj(kind, direction=None, amount=None, currency=None, party=None, account_last4=None, balance=None):
    return json.dumps(dict(kind=kind, direction=direction, amount=None if amount is None else f"{amount:.2f}", currency=currency, party=party,
                           account_last4=account_last4, balance=None if balance is None else f"{balance:.2f}"), ensure_ascii=False)

SHOTS = [
    ("EXAMPLEBANK", "USD 12.00 paid to CORNER BOOKS with card 0001. Funds left USD 88.00",
     obj("transaction", "out", 12, "USD", "CORNER BOOKS", "0001", 88)),
    ("TESTPAY", "استلمت 40 جنيه من هاني سمير. رصيدك 140 جنيه",
     obj("transaction", "in", 40, "EGP", "هاني سمير", None, 140)),
    ("EXAMPLEBANK", "Your code is 000111 to confirm a USD 5.00 payment. Do not share it.", obj("otp")),
]

# Liquid's documented format for the LFM2 Extract models: a single turn, with the wanted schema in the
# system prompt. "inline" variants put the same three examples inside the system prompt.
SCHEMA_PROMPT = "Return data as a JSON object with the following schema:\n" + json.dumps({
    "kind": "one of: transaction (money has moved), reversal (an earlier charge was undone), refund (a merchant returned money), declined (a payment failed, no money moved), otp (a one-time code), promo (advertising), reminder (a payment due later), balance (only reports a balance), other",
    "direction": "in if money came to the account owner, out if money left, null if no money moved",
    "amount": "the amount that moved, digits copied exactly from the message, null if no money moved; never the balance or a fee",
    "currency": "ISO code such as EGP, SAR, AED, KWD, QAR, USD, or null",
    "party": "the merchant, person or company on the other side, copied exactly from the message, or null",
    "account_last4": "last four digits of the card or account, or null",
    "balance": "remaining balance or available limit stated in the message, digits copied exactly, or null",
}, indent=1)
EXAMPLES = "\nExamples:\n" + "\n".join(f"Sender: {s}\nSMS: {b}\nJSON: {j}" for s, b, j in SHOTS)
PROMPTS = {"zero": SYSTEM, "shots": SYSTEM, "schema": SCHEMA_PROMPT, "inline": SYSTEM + EXAMPLES, "schema-inline": SCHEMA_PROMPT + EXAMPLES}

nullable = lambda s: {"anyOf": [s, {"type": "null"}]}
NUMBER = {"type": "string", "pattern": "^[0-9٠-٩][0-9٠-٩.,٫٬]{0,14}$"}
DIGITS = str.maketrans("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹٫", "01234567890123456789.", ",٬")

def to_number(v):
    if v is None: return None
    try: return float(str(v).translate(DIGITS).rstrip("."))
    except ValueError: return None
SCHEMA = {"type": "object", "additionalProperties": False, "properties": {
    "kind": {"type": "string", "enum": "transaction reversal refund declined otp promo reminder balance other".split()},
    "direction": nullable({"type": "string", "enum": ["in", "out"]}),
    "amount": nullable(NUMBER),
    "currency": nullable({"type": "string", "enum": "EGP SAR AED KWD QAR USD EUR GBP".split()}),
    "party": nullable({"type": "string", "maxLength": 60}),
    "account_last4": nullable({"type": "string", "pattern": "^[0-9]{4}$"}),
    "balance": nullable(NUMBER),
}, "required": ["kind", "direction", "amount", "currency", "party", "account_last4", "balance"]}

base = f"http://127.0.0.1:{a.port}"
def call(path, body=None, timeout=300):
    req = urllib.request.Request(base + path, data=json.dumps(body).encode() if body else None,
                                 headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.load(r)

def status(pid):
    d = dict(l.split(":", 1) for l in open(f"/proc/{pid}/status"))
    return {k: int(d[k].split()[0]) / 1024 for k in ("VmHWM", "VmRSS", "RssAnon", "RssFile")}

rows = [json.loads(l) for l in open(a.set, encoding="utf-8")]
load_start = time.time(); load0 = os.getloadavg()[0]
log = open(a.out + ".server.log", "w")
srv = subprocess.Popen([a.server, "-m", a.model, "-t", str(a.threads), "-tb", str(a.threads), "-c", "2048", "-np", "1",
                        "--host", "127.0.0.1", "--port", str(a.port), "--jinja", "--cache-ram", "0", "--no-ui"],
                       stdout=log, stderr=subprocess.STDOUT)
try:
    while True:
        if srv.poll() is not None: raise SystemExit(f"server exited, see {a.out}.server.log")
        try:
            if call("/health", timeout=2).get("status") == "ok": break
        except Exception: pass
        time.sleep(0.2)
    load_s = time.time() - load_start
    def ask(m, cache=True):
        msgs = [{"role": "system", "content": PROMPTS[a.prompt]}]
        if a.prompt == "shots":
            for sender, body, answer in SHOTS:
                msgs += [{"role": "user", "content": f"Sender: {sender}\nSMS: {body}"}, {"role": "assistant", "content": answer}]
        msgs.append({"role": "user", "content": f"Sender: {m['sender']}\nSMS: {m['body']}"})
        start = time.time()
        body = {"messages": msgs, "temperature": 0, "seed": 1, "max_tokens": 220,
                "cache_prompt": cache, "chat_template_kwargs": {"enable_thinking": False}}
        if not a.no_grammar:
            body["response_format"] = {"type": "json_schema", "json_schema": {"name": "sms", "strict": True, "schema": SCHEMA}}
        r = call("/v1/chat/completions", body)
        return r, (time.time() - start) * 1000
    # Cold: the whole prompt is evaluated, as when Android wakes the app for one message.
    cold = [ask(rows[i * len(rows) // 81], cache=False)[1] for i in (0, 20, 40)]
    out = open(a.out + ".jsonl", "w", encoding="utf-8")
    if a.limit: rows = rows[::max(1, len(rows) // a.limit)][:a.limit]
    for m in rows:
        r, ms = ask(m)
        text = r["choices"][0]["message"]["content"] or ""
        try:
            pred = json.loads(text[text.index("{"):text.rindex("}") + 1])  # unconstrained runs may add fences
            pred.update(amount=to_number(pred.get("amount")), balance=to_number(pred.get("balance")))
        except (ValueError, AttributeError, TypeError): pred = {"kind": "invalid"}
        out.write(json.dumps({"id": m["id"], "ms": ms, "pred": pred, "raw": text, "timings": r.get("timings")}, ensure_ascii=False) + "\n")
        out.flush()
    mem = status(srv.pid)
    json.dump({"fileBytes": os.path.getsize(a.model), "loadMs": load_s * 1000, "coldMs": cold, "peakRssMb": mem["VmHWM"],
               "anonMb": mem["RssAnon"], "fileRssMb": mem["RssFile"], "threads": a.threads, "loadavgStart": load0,
               "loadavgEnd": os.getloadavg()[0]}, open(a.out + ".meta.json", "w"))
finally:
    srv.terminate(); srv.wait()
