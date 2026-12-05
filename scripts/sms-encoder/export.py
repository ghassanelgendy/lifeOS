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


def quantize_embeddings(path):
    """Stores the word embedding table as int8 with one scale per row, and dequantises only the rows a
    message looks up. (onnxruntime's own Gather quantisation uses a coarser scale and moved the outputs
    noticeably.)"""
    import numpy as np
    import onnx
    from onnx import TensorProto, helper, numpy_helper

    model = onnx.load(str(path))
    graph = model.graph
    tables = {i.name: i for i in graph.initializer if len(i.dims) == 2 and i.data_type == TensorProto.FLOAT}
    node = max((n for n in graph.node if n.op_type == "Gather" and n.input[0] in tables), key=lambda n: tables[n.input[0]].dims[0])
    name, ids, result = node.input[0], node.input[1], node.output[0]
    table = numpy_helper.to_array(tables[name])
    scale = np.maximum(np.abs(table).max(1, keepdims=True), 1e-8).astype(np.float32) / 127.0
    q = np.clip(np.rint(table / scale), -127, 127).astype(np.int8)
    new = [helper.make_node("Gather", [name + "_int8", ids], [result + "_q"], axis=0),
           helper.make_node("Cast", [result + "_q"], [result + "_f"], to=TensorProto.FLOAT),
           helper.make_node("Gather", [name + "_scale", ids], [result + "_s"], axis=0),
           helper.make_node("Mul", [result + "_f", result + "_s"], [result])]
    at = list(graph.node).index(node)
    graph.node.remove(node)
    for k, n in enumerate(new):
        graph.node.insert(at + k, n)
    graph.initializer.remove(tables[name])
    graph.initializer.extend([numpy_helper.from_array(q, name + "_int8"), numpy_helper.from_array(scale, name + "_scale")])
    onnx.checker.check_model(model)
    onnx.save(model, str(path))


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
    quantize_dynamic(str(fp32), str(int8), per_channel=True, weight_type=QuantType.QInt8, op_types_to_quantize=["MatMul"])
    quantize_embeddings(int8)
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
