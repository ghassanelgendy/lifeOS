#!/usr/bin/env python3
"""Downloads the base encoder (pinned revision, SHA-256 checked) and prunes its vocabulary to the
pieces Arabic and English bank messages need.

    python prepare_base.py --work <dir>      writes <dir>/base (download) and <dir>/pruned

Base: sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2, Apache-2.0 (model card), 12 layers,
384 wide, XLM-R unigram tokenizer with 250k pieces. Only config, tokenizer and safetensors are fetched;
nothing from the repository is executed. Vocabulary choice uses generator output and the tokenizer's
own piece scores, never an evaluation set.
"""
import argparse, collections, hashlib, json, pathlib, shutil, unicodedata, urllib.request

from gen import stream
from common import normalize

REPO_ID = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
REVISION = "e8f8c211226b894fcb81acc59f3b34ba3efd5f42"
FILES = {
    "model.safetensors": "eaa086f0ffee582aeb45b36e34cdd1fe2d6de2bef61f8a559a1bbc9bd955917b",
    "tokenizer.json": "2c3387be76557bd40970cec13153b3bbf80407865484b209e655e5e4729076b8",  # gitleaks:allow (sha256 of a public model file)
    "config.json": None,
    "README.md": None,
}


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def download(base):
    base.mkdir(parents=True, exist_ok=True)
    for name, digest in FILES.items():
        path = base / name
        if not path.exists():
            print("downloading", name)
            with urllib.request.urlopen(f"https://huggingface.co/{REPO_ID}/resolve/{REVISION}/{name}") as r, open(f"{path}.part", "wb") as f:
                shutil.copyfileobj(r, f, 1 << 20)
            pathlib.Path(f"{path}.part").rename(path)
        if digest and sha256(path) != digest:
            raise SystemExit(f"{path}: SHA-256 mismatch")


def script_of(piece):
    letters = [c for c in piece.lstrip("▁") if c.isalpha()]
    if not letters:
        return "other"
    names = {unicodedata.name(c, "?").split()[0] for c in letters}
    return "latin" if names == {"LATIN"} else "arabic" if names == {"ARABIC"} else "foreign"


def prune(base, out, latin=16000, arabic=12000, corpus=100000):
    from safetensors.torch import load_file, save_file
    from tokenizers import Tokenizer

    tj = json.load(open(base / "tokenizer.json", encoding="utf-8"))
    vocab = tj["model"]["vocab"]
    tok = Tokenizer.from_file(str(base / "tokenizer.json"))
    seen = collections.Counter()
    batch = []
    for m in stream(7, "train", 0, corpus):
        batch.append(normalize(m["body"]))
        if len(batch) == 2000:
            for e in tok.encode_batch(batch):
                seen.update(e.ids)
            batch = []
    keep = {0, 1, 2, tj["model"]["unk_id"]}
    keep |= {i for i, n in seen.items() if n >= 3 and i < len(vocab)}
    by_score = sorted(range(4, len(vocab)), key=lambda i: (-vocab[i][1], i))
    quota = {"latin": latin, "arabic": arabic, "other": 3000}
    for i in by_score:
        piece = vocab[i][0]
        kind = script_of(piece)
        if kind == "foreign":
            continue
        if len(piece.lstrip("▁")) <= 1:  # every single character, so nothing common becomes <unk>
            keep.add(i)
        if quota[kind] > 0:
            keep.add(i)
            quota[kind] -= 1
    ids = sorted(keep)

    out.mkdir(parents=True, exist_ok=True)
    tj["model"]["vocab"] = [vocab[i] for i in ids]
    tj["added_tokens"] = [t for t in tj["added_tokens"] if t["content"] != "<mask>"]
    json.dump(tj, open(out / "tokenizer.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    state = load_file(str(base / "model.safetensors"))
    key = next(k for k in state if k.endswith("word_embeddings.weight"))
    state[key] = state[key][ids].clone()
    save_file(state, str(out / "model.safetensors"))
    config = json.load(open(base / "config.json"))
    config["vocab_size"] = len(ids)
    json.dump(config, open(out / "config.json", "w"), indent=1)
    shutil.copy(base / "README.md", out / "BASE_MODEL_CARD.md")
    print(f"vocabulary {len(vocab)} -> {len(ids)}; saved to {out}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--work", required=True)
    a = ap.parse_args()
    work = pathlib.Path(a.work)
    download(work / "base")
    prune(work / "base", work / "pruned")
