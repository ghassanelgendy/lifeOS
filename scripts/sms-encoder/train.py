#!/usr/bin/env python3
"""Fine-tunes the pruned encoder on generated messages (and optionally local real ones).

    python train.py --base <work>/pruned --out <work>/run --examples 96000 --batch-size 32

Data is generated on the fly: no message repeats, so "examples" is also the training-set size.
"""
import argparse, json, math, os, pathlib, random, time

os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")

import numpy as np

from common import MONEY, build_model, collate, featurize, load_tokenizer, predict, torch_logits
from gen import make, stream


def synthetic_gold(rows):
    for i, r in enumerate(rows):
        r["id"] = f"h{i}"
        r["expected"] = {k: r.get(k) for k in ("kind", "direction", "amount", "currency")}
    return rows


def quick_score(rows, preds):
    money = core = false = non = 0
    for r, p in zip(rows, preds):
        w, g = r["expected"], p["pred"]
        if w["kind"] in MONEY:
            money += 1
            core += g["kind"] in MONEY and g["direction"] == w["direction"] and g["amount"] is not None and abs(g["amount"] - w["amount"]) < 5e-4 and g["currency"] == w["currency"]
        else:
            non += 1
            false += g["kind"] in MONEY
    return core / max(money, 1), false / max(non, 1)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--examples", type=int, default=96000)
    ap.add_argument("--batch-size", type=int, default=32)
    ap.add_argument("--accum", type=int, default=1, help="gradient accumulation steps")
    ap.add_argument("--lr", type=float, default=8e-5)
    ap.add_argument("--freeze-layers", type=int, default=0, help="freeze embeddings and the first N layers")
    ap.add_argument("--seed", type=int, default=1)
    ap.add_argument("--device", default="auto")
    ap.add_argument("--threads", type=int, default=2)
    ap.add_argument("--real", help="labelled real messages (see realdata.py); only its train part is used")
    ap.add_argument("--real-share", type=float, default=0.2, help="share of training examples drawn from --real")
    ap.add_argument("--real-limit", type=int, help="use only this many real training messages (learning curve)")
    ap.add_argument("--init", help="start from these weights instead of the base encoder (fine-tuning)")
    ap.add_argument("--max-minutes", type=float, default=0, help="stop early and save")
    ap.add_argument("--log-every", type=int, default=100)
    a = ap.parse_args()

    import torch
    torch.set_num_threads(a.threads)
    random.seed(a.seed)
    np.random.seed(a.seed)
    torch.manual_seed(a.seed)
    device = ("cuda" if torch.cuda.is_available() else "cpu") if a.device == "auto" else a.device
    amp = device.startswith("cuda")
    dtype = torch.bfloat16 if amp and torch.cuda.is_bf16_supported() else torch.float16
    scaler = torch.amp.GradScaler(enabled=amp and dtype == torch.float16)

    out = pathlib.Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    tok = load_tokenizer(a.base)
    pad = tok.token_to_id("<pad>")
    model = build_model(a.base, a.init).to(device)
    frozen = []
    if a.freeze_layers:
        frozen = [model.encoder.embeddings, *model.encoder.encoder.layer[: a.freeze_layers]]
        for m in frozen:
            for p in m.parameters():
                p.requires_grad_(False)
    heads, body, plain = [], [], []
    for n, p in model.named_parameters():
        if p.requires_grad:
            (body if n.startswith("encoder.") and p.dim() > 1 else plain if n.startswith("encoder.") else heads).append(p)
    opt = torch.optim.AdamW([{"params": body, "lr": a.lr, "weight_decay": 0.01}, {"params": plain, "lr": a.lr, "weight_decay": 0.0},
                             {"params": heads, "lr": a.lr * 15, "weight_decay": 0.01}])

    effective = a.batch_size * a.accum
    updates = math.ceil(a.examples / effective)
    warm = max(10, updates // 20)
    clock = {"done": 0.0}  # share of --max-minutes used, so a run cut by time still ends at a low rate

    def rate_at(s):
        if s < warm:
            return (s + 1) / warm
        progress = min(1.0, max((s - warm) / max(1, updates - warm), clock["done"]))
        return max(0.02, 0.5 * (1 + math.cos(math.pi * progress)))
    sched = torch.optim.lr_scheduler.LambdaLR(opt, rate_at)

    real = []
    if a.real:
        from realdata import load
        rows, problems = load(a.real)
        for p in problems[:20]:
            print("real data:", p)
        real = [r for r in rows if r["part"] == "train"]
        random.Random(a.seed).shuffle(real)
        real = real[: a.real_limit] if a.real_limit is not None else real
        print(f"real training messages: {len(real)}")

    watch = synthetic_gold(list(stream(1000 + a.seed, "heldout", 0, 300)))
    rng = random.Random(a.seed)
    chunk = a.batch_size * 40
    seen = step = 0
    index = 0
    losses = []
    t0 = time.time()
    model.train()
    for m in frozen:
        m.eval()
    stop = False
    while seen < a.examples and not stop:
        n = min(chunk, a.examples - seen)
        rows = []
        for _ in range(n):
            if real and rng.random() < a.real_share:
                rows.append(real[rng.randrange(len(real))])
            else:
                rows.append(make(a.seed, "train", index))
                index += 1
        items = featurize(tok, rows)
        items.sort(key=lambda i: len(i["ids"]))  # similar lengths together: less padding
        batches = [items[i:i + a.batch_size] for i in range(0, len(items), a.batch_size)]
        rng.shuffle(batches)
        for group in batches:
            b = collate(group, pad)
            b = {k: v.to(device) for k, v in b.items()}
            with torch.autocast("cuda" if amp else "cpu", dtype=dtype, enabled=amp):
                kind, direction, tags = model(b["input_ids"], b["attention_mask"])
                ce = torch.nn.functional.cross_entropy
                loss = (ce(kind.float(), b["kind"], label_smoothing=0.03) + ce(direction.float(), b["dir"], label_smoothing=0.03)
                        + 2.0 * ce(tags.float().flatten(0, 1), b["tags"].flatten(), ignore_index=-100))
            scaler.scale(loss / a.accum).backward()
            losses.append(float(loss.detach()))
            seen += len(group)
            step += 1
            if step % a.accum == 0 or seen >= a.examples:
                scaler.unscale_(opt)
                torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
                scaler.step(opt)
                scaler.update()
                opt.zero_grad(set_to_none=True)
                if a.max_minutes:
                    clock["done"] = (time.time() - t0) / 60 / a.max_minutes
                sched.step()
            if step % a.log_every == 0 or seen >= a.examples:
                rate = seen / (time.time() - t0)
                print(f"{seen}/{a.examples} loss {np.mean(losses[-a.log_every:]):.3f} {rate:.0f} ex/s eta {(a.examples - seen) / rate / 60:.0f} min", flush=True)
            if step % (a.log_every * 5) == 0 or seen >= a.examples:
                model.eval()
                core, false = quick_score(watch, predict(watch, tok, torch_logits(model, device), pad))
                print(f"  unseen-wording synthetic: core {core:.3f} false money {false:.3f}", flush=True)
                save(model, out)
                model.train()
                for m in frozen:
                    m.eval()
            if a.max_minutes and time.time() - t0 > a.max_minutes * 60:
                stop = True
                break
    save(model, out)
    info = {**vars(a), "seen": seen, "minutes": (time.time() - t0) / 60, "device": device}
    if amp:
        info["gpu"] = torch.cuda.get_device_name(0)
        info["peak_gpu_gb"] = torch.cuda.max_memory_allocated() / 1e9
    info.pop("real", None)  # a private path
    json.dump(info, open(out / "train.json", "w"), indent=1)
    print(json.dumps(info))


def save(model, out):
    from safetensors.torch import save_file
    save_file({k: v.detach().cpu().contiguous() for k, v in model.state_dict().items()}, str(out / "weights.tmp"))
    os.replace(out / "weights.tmp", out / "weights.safetensors")


if __name__ == "__main__":
    main()
