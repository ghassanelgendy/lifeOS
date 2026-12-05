#!/usr/bin/env python3
"""Exports a trained reader to ONNX, quantises it to int8 (per channel) and checks that the int8
file still agrees with the fp32 one on the dev sets.

    python export.py --base <work>/pruned --weights <run>/weights.safetensors --out <work>/export
"""
import argparse, json, os, pathlib, shutil

os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")

from common import HERE, REPO, build_model, load_tokenizer, predict, read_jsonl, torch_logits


def onnx_logits(path, threads=2):
    import onnxruntime as ort
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = threads
    opts.inter_op_num_threads = 1
    session = ort.InferenceSession(str(path), opts, providers=["CPUExecutionProvider"])

    def run(batch):
        return session.run(None, batch)
    return run


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", required=True)
    ap.add_argument("--weights", required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    import torch
    from onnxruntime.quantization import QuantType, quantize_dynamic

    out = pathlib.Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    model = build_model(a.base, a.weights).eval()
    model.encoder.config._attn_implementation = "eager"
    ids = torch.randint(4, 1000, (2, 24))
    mask = torch.ones_like(ids)
    fp32 = out / "reader.fp32.onnx"
    axes = {0: "batch", 1: "tokens"}
    torch.onnx.export(model, (ids, mask), str(fp32), input_names=["input_ids", "attention_mask"], output_names=["kind", "dir", "tags"],
                      dynamic_axes={"input_ids": axes, "attention_mask": axes, "kind": {0: "batch"}, "dir": {0: "batch"}, "tags": axes},
                      opset_version=17, dynamo=False)
    int8 = out / "reader.int8.onnx"
    quantize_dynamic(str(fp32), str(int8), per_channel=True, weight_type=QuantType.QInt8, op_types_to_quantize=["MatMul", "Gather"])
    shutil.copy(pathlib.Path(a.base) / "tokenizer.json", out / "tokenizer.json")

    tok = load_tokenizer(a.base)
    pad = tok.token_to_id("<pad>")
    rows = read_jsonl(REPO / "scripts" / "sms-bench" / "dev-set.jsonl") + read_jsonl(HERE / "dev2.jsonl")
    runs = {"torch": torch_logits(model, "cpu"), "fp32": onnx_logits(fp32), "int8": onnx_logits(int8)}
    preds = {n: predict(rows, tok, r, pad, batch_size=1) for n, r in runs.items()}
    check = {"bytes": {p.name: p.stat().st_size for p in (fp32, int8, out / "tokenizer.json")}, "messages": len(rows)}
    for n in ("fp32", "int8"):
        check[n + "_same_prediction_as_torch"] = sum(x["pred"] == y["pred"] for x, y in zip(preds["torch"], preds[n]))
        check[n + "_max_confidence_change"] = max(abs(x["conf"] - y["conf"]) for x, y in zip(preds["torch"], preds[n]))
    json.dump(check, open(out / "export.json", "w"), indent=1)
    print(json.dumps(check, indent=1))


if __name__ == "__main__":
    main()
