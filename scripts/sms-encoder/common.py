"""Text handling, model and decoding shared by training, evaluation and export.

The model never produces a value: amounts, balances and account digits are chosen among numbers that
are literally in the text, parties are copied spans, and the currency is read from the text by code.
"""
import json, math, os, pathlib, re

import numpy as np

from gen import DIRS, KINDS, LABELS, MONEY

HERE = pathlib.Path(__file__).resolve().parent
REPO = HERE.parent.parent
MAX_LEN = 128
IGNORE = -100

_DIGITS = {ord(c): str(i % 10) for i, c in enumerate("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹")}
_DIGITS.update({ord("٫"): ".", ord("٬"): ",", ord("ـ"): " "})
_DIGITS.update({c: " " for c in [*range(0x200B, 0x2010), *range(0x202A, 0x202F), *range(0x2066, 0x206A), 0x061C, 0xFEFF, 0xA0]})


def normalize(text):
    """One character in, one character out, so spans keep their offsets."""
    return text.translate(_DIGITS)


NUMBER = re.compile(r"\d+(?:,\d{3})*(?:\.\d+)?")


def numbers(text):
    return [(m.start(), m.end(), float(m[0].replace(",", ""))) for m in NUMBER.finditer(text)]


# Ambiguous words resolve by their qualifier; a bare "ريال" is SAR, "دينار" KWD, "جنيه" EGP.
_L, _R = r"(?<![A-Za-z])", r"(?![A-Za-z])"
CURRENCY_PATTERNS = [
    ("GBP", rf"{_L}GBP{_R}|£|جنيه\s*[اإ]سترليني"),
    ("EGP", rf"{_L}(?:EGP|L\.E\.?|LE){_R}|ج\.\s?م\.?|جنيه(?:ا)?(?:\s*مصري)?|جنية|(?<![ء-ي])جم(?![ء-ي])"),
    ("QAR", rf"{_L}(?:QAR|QR){_R}|ر\.ق\.?|ريال\s*قطري"),
    ("OMR", rf"{_L}(?:OMR|RO){_R}|ر\.ع\.?|ريال\s*عماني"),
    ("SAR", rf"{_L}(?:SAR|SR){_R}|ر\.س\.?|(?<![ء-ي])رس(?![ء-ي])|ريال(?:\s*سعودي)?|﷼"),
    ("AED", rf"{_L}(?:AED|DHS?){_R}|د\.[إا]\.?|درهم(?:\s*[إا]ماراتي)?|دراهم"),
    ("BHD", rf"{_L}(?:BHD|BD){_R}|د\.ب\.?|دينار\s*بحريني"),
    ("JOD", rf"{_L}(?:JOD|JD){_R}|د\.أ\.?|دينار\s*[أا]ردني"),
    ("KWD", rf"{_L}(?:KWD|KD){_R}|د\.ك\.?|دينار(?:\s*كويتي)?|دنانير"),
    ("USD", rf"{_L}(?:USD|US\$)|\$|دولار(?:\s*[أا]مريكي)?"),
    ("EUR", rf"{_L}EUR{_R}|€|يورو"),
]
CURRENCY_RE = [(code, re.compile(p, re.I)) for code, p in CURRENCY_PATTERNS]


def currencies(text):
    found = []
    for code, rx in CURRENCY_RE:
        for m in rx.finditer(text):
            # Earlier, more specific patterns claim their characters.
            if not any(m.start() < e and s < m.end() for s, e, _ in found):
                found.append((m.start(), m.end(), code))
    return found


def currency_for(text, span):
    """The currency written next to the amount, else the only one in the message."""
    found = currencies(text)
    if span:
        near = []
        for s, e, code in found:
            gap = span[0] - e if e <= span[0] else s - span[1]
            if 0 <= gap <= 3:
                near.append((gap, 0 if e <= span[0] else 1, code))
        if near:
            return min(near)[2]
    codes = {c for _, _, c in found}
    return codes.pop() if len(codes) == 1 else None

# ---------------------------------------------------------------- tokenising


def load_tokenizer(model_dir):
    from tokenizers import Tokenizer
    t = Tokenizer.from_file(str(pathlib.Path(model_dir) / "tokenizer.json"))
    t.no_padding()
    t.enable_truncation(MAX_LEN)
    return t


def featurize(tok, rows):
    """rows: dicts with body, and for training kind, direction, spans."""
    encs = tok.encode_batch([normalize(r["body"]) for r in rows])
    out = []
    for r, e in zip(rows, encs):
        item = {"ids": e.ids, "offsets": e.offsets}
        if "kind" in r:
            tags = []
            for s, t in e.offsets:
                if s == t:
                    tags.append(IGNORE)
                    continue
                lab = next((l for a, b, l in r.get("spans", []) if s < b and a < t), "O")
                tags.append(LABELS.index(lab))
            if r.get("spans") is None:
                tags = [IGNORE] * len(e.offsets)
            item.update(kind=KINDS.index(r["kind"]), dir=DIRS.index(r.get("direction")), tags=tags)
        out.append(item)
    return out


def collate(items, pad_id, train=True):
    if not train:  # numpy only, so the ONNX reader runs without PyTorch
        n = max(len(i["ids"]) for i in items)
        ids = np.full((len(items), n), pad_id, dtype=np.int64)
        mask = np.zeros((len(items), n), dtype=np.int64)
        for k, it in enumerate(items):
            ids[k, : len(it["ids"])] = it["ids"]
            mask[k, : len(it["ids"])] = 1
        return {"input_ids": ids, "attention_mask": mask}
    import torch
    n = max(len(i["ids"]) for i in items)
    ids = torch.full((len(items), n), pad_id, dtype=torch.long)
    mask = torch.zeros((len(items), n), dtype=torch.long)
    tags = torch.full((len(items), n), IGNORE, dtype=torch.long)
    for k, it in enumerate(items):
        m = len(it["ids"])
        ids[k, :m] = torch.tensor(it["ids"])
        mask[k, :m] = 1
        tags[k, :m] = torch.tensor(it["tags"])
    return {"input_ids": ids, "attention_mask": mask, "tags": tags,
            "kind": torch.tensor([i["kind"] for i in items]), "dir": torch.tensor([i["dir"] for i in items])}

# ---------------------------------------------------------------- model


def build_model(model_dir, weights=None):
    """Encoder from model_dir (safetensors, no remote code) plus three small heads."""
    import torch
    from torch import nn
    from safetensors.torch import load_file
    from transformers import BertConfig, BertModel

    model_dir = pathlib.Path(model_dir)
    config = BertConfig(**{k: v for k, v in json.load(open(model_dir / "config.json")).items() if k != "architectures"})

    class Reader(nn.Module):
        def __init__(self):
            super().__init__()
            self.encoder = BertModel(config, add_pooling_layer=False)
            h = config.hidden_size
            self.drop = nn.Dropout(0.1)
            self.kind = nn.Linear(2 * h, len(KINDS))
            self.dir = nn.Linear(2 * h, len(DIRS))
            self.tags = nn.Linear(h, len(LABELS))

        def forward(self, input_ids, attention_mask):
            x = self.encoder(input_ids=input_ids, attention_mask=attention_mask).last_hidden_state
            m = attention_mask.unsqueeze(-1).to(x.dtype)
            pooled = self.drop(torch.cat([x[:, 0], (x * m).sum(1) / m.sum(1)], -1))
            return self.kind(pooled), self.dir(pooled), self.tags(self.drop(x))

    model = Reader()
    if weights:
        model.load_state_dict(load_file(str(weights)))
    else:
        state = load_file(str(model_dir / "model.safetensors"))
        state = {k.removeprefix("bert."): v for k, v in state.items() if not k.removeprefix("bert.").startswith(("pooler.", "embeddings.position_ids"))}
        missing, unexpected = model.encoder.load_state_dict(state, strict=False)
        assert not [k for k in missing if "position_ids" not in k] and not unexpected, (missing, unexpected)
    return model

# ---------------------------------------------------------------- decoding


def softmax(x):
    x = x - x.max(-1, keepdims=True)
    e = np.exp(x)
    return e / e.sum(-1, keepdims=True)


def decode(body, offsets, kind_logits, dir_logits, tag_logits):
    """One message's logits to a prediction in the sms-bench format, plus a confidence in [0,1]."""
    text = normalize(body)
    pk, pd, pt = softmax(kind_logits), softmax(dir_logits), softmax(tag_logits)
    kind = KINDS[int(pk.argmax())]
    p_money = float(sum(pk[KINDS.index(k)] for k in MONEY))
    if p_money >= 0.5:
        kind = max(MONEY, key=lambda k: pk[KINDS.index(k)])
    elif kind in MONEY:
        kind = max((k for k in KINDS if k not in MONEY), key=lambda k: pk[KINDS.index(k)])
    pred = {"kind": kind, "direction": None, "amount": None, "currency": None, "party": None, "account_last4": None, "balance": None}

    spans = [(i, s, e) for i, (s, e) in enumerate(offsets) if e > s]

    def scored(label):
        j = LABELS.index(label)
        out = []
        for s, e, v in numbers(text):
            ps = [pt[i, j] for i, a, b in spans if a < e and s < b]
            if ps:
                out.append((float(np.mean(ps)), s, e, v))
        return sorted(out, reverse=True)

    amounts = scored("AMOUNT")
    best = amounts[0] if amounts and amounts[0][0] >= 0.2 else None
    bal = scored("BALANCE")
    if bal and bal[0][0] >= 0.5:
        pred["balance"] = bal[0][3]
    acc = scored("ACCOUNT")
    if acc and acc[0][0] >= 0.5:
        pred["account_last4"] = text[acc[0][1]:acc[0][2]][-4:]

    j = LABELS.index("PARTY")
    runs, cur = [], None
    for i, s, e in spans:
        if int(pt[i].argmax()) == j:
            if cur and s - cur[1] <= 1:
                cur = [cur[0], e, cur[2] + [pt[i, j]]]
            else:
                if cur:
                    runs.append(cur)
                cur = [s, e, [pt[i, j]]]
    if cur:
        runs.append(cur)
    if runs:
        s, e, _ = max(runs, key=lambda r: sum(r[2]))
        pred["party"] = body[s:e].strip(" .,،:;-|") or None

    conf = 0.0
    if kind in MONEY:
        d = 1 + int(pd[1:].argmax())
        pred["direction"] = DIRS[d]
        if best:
            pred["amount"] = best[3]
            pred["currency"] = currency_for(text, (best[1], best[2]))
            second = next((a[0] for a in amounts[1:] if a[3] != best[3]), 0.0)
            if pred["currency"]:
                conf = min(p_money, float(pd[d]), best[0], 1.0 - second)
    elif kind == "balance":
        pred["currency"] = currency_for(text, None)
    return pred, {"conf": conf, "p_money": p_money}


def read_jsonl(path):
    with open(path, encoding="utf-8") as f:
        return [json.loads(l) for l in f if l.strip()]


def torch_logits(model, device):
    import torch

    def run(batch):
        with torch.inference_mode():
            k, d, t = model(torch.from_numpy(batch["input_ids"]).to(device), torch.from_numpy(batch["attention_mask"]).to(device))
        return k.float().cpu().numpy(), d.float().cpu().numpy(), t.float().cpu().numpy()
    return run


def predict(rows, tok, run, pad_id, batch_size=32):
    """run(batch) -> (kind, dir, tag logits) as numpy arrays. Returns sms-bench prediction rows."""
    import time
    out = []
    for i in range(0, len(rows), batch_size):
        chunk = rows[i:i + batch_size]
        t0 = time.perf_counter()
        items = featurize(tok, [{"body": r["body"]} for r in chunk])
        k, d, t = run(collate(items, pad_id, train=False))
        ms = 1000 * (time.perf_counter() - t0) / len(chunk)
        for n, (r, it) in enumerate(zip(chunk, items)):
            pred, extra = decode(r["body"], it["offsets"], k[n], d[n], t[n])
            out.append({"id": r.get("id", str(i + n)), "ms": ms, "pred": pred, **extra})
    return out
