#!/usr/bin/env python3
"""Everything in one command, on Windows or Linux: base download and pruning, training, gate
evaluation, int8 export, evaluation of the int8 file, latency.

    python run_all.py --work <dir> --gpu 6gb          # RTX 3060 laptop
    python run_all.py --work <dir> --gpu 12gb         # RTX 3060 desktop
    python run_all.py --work <dir> --gpu cpu --examples 112000 --freeze-layers 3
    add --real real/messages.jsonl to also train on and score local labelled messages
    add --curve to train several sizes and tabulate score against number of examples
"""
import argparse, json, pathlib, subprocess, sys

HERE = pathlib.Path(__file__).resolve().parent
# batch size, accumulation steps (both presets update on 192 examples), default examples
PRESETS = {"6gb": (64, 3, 1_500_000), "12gb": (192, 1, 1_500_000), "cpu": (32, 1, 96_000)}


def step(*args):
    cmd = [sys.executable, "-X", "utf8", "-B", str(HERE / args[0]), *map(str, args[1:])]
    print("\n>", " ".join(cmd), flush=True)
    subprocess.run(cmd, check=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--work", required=True, help="folder for downloads, weights and results (not in git)")
    ap.add_argument("--gpu", choices=list(PRESETS), required=True)
    ap.add_argument("--batch-size", type=int)
    ap.add_argument("--accum", type=int)
    ap.add_argument("--examples", type=int)
    ap.add_argument("--freeze-layers", type=int, default=0)
    ap.add_argument("--lr", type=float, default=8e-5)
    ap.add_argument("--seed", type=int, default=1)
    ap.add_argument("--real")
    ap.add_argument("--curve", action="store_true")
    a = ap.parse_args()
    batch, accum, examples = PRESETS[a.gpu]
    batch, accum, examples = a.batch_size or batch, a.accum or accum, a.examples or examples
    work = pathlib.Path(a.work).resolve()
    real = ["--real", pathlib.Path(a.real).resolve()] if a.real else []
    device = ["--device", "cpu" if a.gpu == "cpu" else "cuda"]
    if a.gpu != "cpu":
        import torch
        if not torch.cuda.is_available():
            raise SystemExit("PyTorch sees no CUDA GPU. Install the CUDA build (see README.md) or use --gpu cpu.")
        print("GPU:", torch.cuda.get_device_name(0), f"{torch.cuda.get_device_properties(0).total_memory / 1e9:.1f} GB")
    if not (work / "pruned" / "model.safetensors").exists():
        step("prepare_base.py", "--work", work)

    def train(name, n, extra=()):
        run = work / name
        if not (run / "train.json").exists():
            step("train.py", "--base", work / "pruned", "--out", run, "--examples", n, "--batch-size", batch, "--accum", accum,
                 "--freeze-layers", a.freeze_layers, "--lr", a.lr, "--seed", a.seed, *device, *extra)
        step("evaluate.py", "--base", work / "pruned", "--weights", run / "weights.safetensors", "--out", run / "eval", *device, *real)
        return run

    curve = []
    if a.curve:
        for n in (examples // 64, examples // 16, examples // 4):
            curve.append((f"synthetic {n}", train(f"curve-{n}", n)))
    main_run = train("synthetic", examples)
    final, name = main_run, "synthetic"
    curve.append((f"synthetic {examples}", main_run))
    if a.real:
        sys.path.insert(0, str(HERE))
        from realdata import load
        count = sum(r["part"] == "train" for r in load(a.real)[0])
        sizes = ([count // 4, count // 2] if a.curve else []) + [count]
        for k in [s for s in sizes if s]:
            final = train(f"real-{k}", min(examples // 8, 200_000), ["--init", main_run / "weights.safetensors", "--lr", a.lr / 4,
                          "--real", pathlib.Path(a.real).resolve(), "--real-limit", k])
            curve.append((f"+ real {k}", final))
        name = f"real-{count}"
    step("export.py", "--base", work / "pruned", "--weights", final / "weights.safetensors", "--out", work / "export")
    step("evaluate.py", "--base", work / "pruned", "--onnx", work / "export" / "reader.int8.onnx", "--out", work / "export" / "eval", *real)
    step("bench.py", "--model", work / "export" / "reader.int8.onnx", "--tokenizer", work / "export")
    table(curve)
    print(f"\nFinal model: {name}. int8 file and gate report in {work / 'export'}")


def table(curve):
    print("\n| training data | set | core | false money | auto-save precision | coverage |\n|---|---|---|---|---|---|")
    for label, run in curve:
        sets = json.load(open(run / "eval" / "report.json"))["sets"]
        for s in ("test81", "dev2", "heldout", "real_test"):
            if s in sets:
                g = sets[s]["guarded"]
                x = g["autosave"]
                p = "-" if x["precision"] is None else f"{100 * x['precision']:.1f}% ({x['correct']}/{x['saved']})"
                print(f"| {label} | {s} | {100 * g['core'] / max(g['money'], 1):.1f}% | {g['false_money']}/{g['non_money']} | {p} | {100 * (x['coverage'] or 0):.1f}% |")


if __name__ == "__main__":
    main()
