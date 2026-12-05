# Results: a small encoder for bank SMS from unseen formats (step 4)

Date: 5 December 2026. Branch `feat/sms-encoder`. Follows `SMS-MODEL-STUDY.md`. All messages are
synthetic. Nothing is integrated into the app.

## Verdict

**Gate: not passed. Do not integrate or auto-save with this model.**

| Half of the gate | Finding |
|---|---|
| Core (direction + amount + currency) at least 90% | Met on the 81 test messages: 93.5% (int8), 95.7% (fp32). With the cautions below. |
| Auto-saved records at least 99% right at 60% coverage or better | **Not established.** The same trained weights fail as fp32 and pass as int8. |

The final model's int8 file, by the threshold rule fixed beforehand, saved 28 of 28 records right at
60.9% coverage, a nominal pass. It is an artefact:

| Reason | Evidence |
|---|---|
| Same weights, opposite result | fp32 (PyTorch): the rule picks 0.985, above any confidence the model reaches, so nothing in the test set is saved: coverage 0%, **FAIL**. int8: picks 0.98, **nominal pass**. |
| Knife-edge threshold | The most confident wrong dev record of the int8 model scored 0.97999, 0.00001 under the threshold. Confidence tops out near 0.984 (label smoothing). |
| Margin of under one message | 28/46 is 60.9%; 27/46 would fail. |
| The test was not blind | The author of the generator had read test rows s001-s031 (31 of the 46 money messages) and the study's failure notes before writing it. |
| Coverage fails on the money rows the author had not read | s032-s081, int8: core 14/15 but 5/15 money messages auto-saved (33%). Seen rows: 29/31 and 23/31 (74%). Later rows may also simply be harder (reversals, refunds, mixed script). |
| Too few records to show 99% | 95% lower bound on 28/28 is 87.9%; about 300 saved records without error are needed. On 3,000 held-out-wording messages the 16k-example model saved 1270/1290 right, 98.4%. |
| Second dev set fails coverage | 69 other hand-written messages, int8: core 91.7%, coverage 47.2%. |
| No real messages | Training, dev and test data were all written by AI. |

What did work: core accuracy on unseen synthetic formats is far above everything in the study, at
38 MB, and it held on the unread test rows (13/15 to 15/15 across the four models below). It is a
strong candidate for **prefilling the needs-review queue**, and worth training on a local GPU and
judging on real messages.

## Results of the final model (int8 ONNX, with the shipped guards)

Auto-save = money after the guards (`smsGuard`, due notices, phone senders; amount literally in the
text), currency found in the text by code, and confidence at least 0.98 (chosen on the dev sets only).

| set | messages | false money | missed money | core | auto-save precision | coverage | non-money saved |
|---|---|---|---|---|---|---|---|
| **test81** | 81 | 1/35 | 1/46 | **93.5% (43/46)** | **100% (28/28)** | **60.9% (28/46)** | 0 |
| dev (study, 24) | 24 | 0/12 | 0/12 | 100% (12/12) | 100% (9/9) | 75.0% | 0 |
| dev2 (new, hand-written) | 69 | 4/33 | 2/36 | 91.7% (33/36) | 100% (17/17) | 47.2% | 0 |
| synthetic, held-out wording | 3,000 | 92/1267 (7.3%) | 16/1733 | 95.3% | 99.9% (1257/1258) | 72.5% | 0 |

The dev sets chose the threshold, so their precision is not evidence. Held-out wording comes from the
same generator and is the easiest kind of "unseen".

### Per field on the 81 test messages

| reader | direction | amount | currency | party | last4 | balance | 9-way kind | core |
|---|---|---|---|---|---|---|---|---|
| **this encoder, guarded** | 96% (44/46) | 96% (44/46) | 98% (45/46) | 84% (32/38) | 97% (34/35) | 91% (31/34) | 91% (74/81) | **93% (43/46)** |
| LFM3-1.7B + examples, guarded (study) | 76% | 87% | - | 71% | - | - | - | 72% |
| shipped classifier alone (study) | 57% | 65% | - | 13% | - | - | 65% | 35% |
| shipped reader (study) | 15% | 20% | - | 3% | - | - | - | 13% |

| language (test81) | false money | core | auto-save precision | coverage |
|---|---|---|---|---|
| Arabic or mixed (40) | 0/18 | 95.5% (21/22) | 100% (16/16) | 72.7% |
| English (41) | 1/17 | 91.7% (22/24) | 100% (12/12) | 50.0% |

The encoder's currency comes from new code that reads Gulf and other currencies (`common.py`), and
Arabic-Indic digits are normalised first. The study's readers had neither, and the study had already listed
the missing currencies, so part of the margin is that code, not the model.

### Errors on the 81 (int8)

| id | truth | read as | confidence |
|---|---|---|---|
| s003 | spent 67 EGP | promotion (missed) | - |
| s014 | 500 EGP in (branch deposit) | 500 EGP **out** | 0.57 |
| s035 | 18.2 EGP in | refund of 1930.6 EGP | 0.006 |
| s047 | declined | 5,900 EGP out (false money) | 0.53 |

None of these would have been auto-saved.

### Threshold sensitivity (information only; picking from this table would be tuning on the test)

| threshold | 0.0 | 0.6 | 0.9 | 0.95 | 0.975 | **0.98** | 0.985 |
|---|---|---|---|---|---|---|---|
| test81 saved right | 43/46 | 42/42 | 41/41 | 38/38 | 35/35 | **28/28** | 0/0 |
| dev2 saved right | 33/38 | 33/35 | 31/33 | 25/26 | 22/23 | **17/17** | 0/0 |

This table is the int8 file. The scores rank errors well, but the 0.98 point is an artefact of the confidence ceiling. A next run
should train with less label smoothing or calibrate on a larger dev set, and fix that rule before
looking at any test.

## The model

| Item | Value |
|---|---|
| Base | `sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2`, revision `e8f8c211`, **Apache-2.0** per its model card; safetensors and tokenizer SHA-256 matched the repository listing; no repository code executed |
| Vocabulary | pruned from 250,002 to 36,016 pieces (Arabic, Latin, characters), chosen from generator output and piece scores |
| Heads | token tagger (amount, balance, fee, party, account), 9-way kind, direction |
| Values | amounts, balances and digits are picked among numbers in the text; party is a copied span; currency is read by code |
| Training | 112,000 generated messages, each seen once; embeddings and 3 of 12 layers frozen; batch 32; 99.6 minutes on 2 CPU threads shared with other jobs; one seed; run with `--max-minutes 130` |
| Reproduce | the commands in `scripts/sms-encoder/README.md` (data is deterministic; the time cap and CPU arithmetic keep weights from being bit-exact) |
| Size | int8 ONNX **36.9 MB** + tokenizer 1.5 MB = 38.3 MB (target 60 MB); fp32 141.5 MB |
| Peak RAM here | 160 MB (whole Python process with onnxruntime, no PyTorch) |
| Latency here | 2 threads: median 19 ms, p95 46 ms; 1 thread: median 10 ms, p95 29 ms; first message 14-31 ms; load 0.6-0.8 s. Other jobs were running (load about 4), so treat as rough. **Not a phone.** |

### int8 against fp32

fp32 ONNX gave the same prediction as PyTorch on all 93 dev messages. int8 matched on 82 of 93 (any
field, including party text), and single confidences moved by up to 0.66. int8 is what would ship, but its threshold and gate
result differ from fp32 (below), so any release needs its own threshold, fixed on the shipped file.

Word embeddings are stored as int8 with one scale per row; onnxruntime's own quantisation of that table
was worse on a small trial model. MatMul weights use per-channel int8 dynamic quantisation.

## Learning curve (synthetic examples)

Each row is a separate run with its own schedule (one seed). All are fp32 except the last. Guards on.
"Auto-save" uses each model's own dev-chosen threshold, so it jumps around for the reason above.

| model | threshold | test81 core | test81 false money | test81 auto-save | gate | dev2 core | held-out core | held-out false money | held-out auto-save |
|---|---|---|---|---|---|---|---|---|---|
| 4,000 examples | 0.70 | 73.9% (34/46) | 2/35 | 16/18 right, 34.8% | fail | 80.6% | 70.4% | 117/1267 | 91.3% right, 27.4% |
| 16,000 examples | 0.94 | 95.7% (44/46) | 0/35 | 30/30 right, 65.2% | nominal pass | 86.1% | 91.7% | 51/1267 | 98.4% right, 73.3% |
| 112,000 examples | 0.985 | 95.7% (44/46) | 0/35 | nothing saved | fail | 91.7% | 95.5% | 77/1267 | 2/2 right, 0.1% |
| 112,000, int8 (final) | 0.98 | 93.5% (43/46) | 1/35 | 28/28 right, 60.9% | nominal pass | 91.7% | 95.3% | 92/1267 | 99.9% right, 72.5% |

The final model was fixed as the 112,000-example one before scoring, and dev2 ranks it first. The
16,000-example run looks as good or better on the 81 messages but worse on dev2 and held-out wording;
switching to it because of its test score would be tuning on the test. Core on test81 does not separate
16k from 112k. Its pass has the same weaknesses (not blind, 8/15 coverage on unread rows, 30 records).

During the main run, on 300 held-out-wording messages (model output without the guards):

| examples | 16k | 32k | 48k | 64k | 80k | 96k | 112k |
|---|---|---|---|---|---|---|---|
| core | 95.8% | 94.0% | 95.2% | 95.2% | 95.2% | 96.4% | 96.4% |
| false money | 18.7% | 11.9% | 9.0% | 9.0% | 11.2% | 9.0% | 11.2% |

Core on the generator's own held-out wording flattens by 16k examples. More of the same data is unlikely to help
much; wider wording and real messages are the next lever. **No curve over real or real-like examples
exists**: there are none here. `run_all.py --real ... --curve` produces it on a local PC.

## Method and honesty notes

- Training data: `scripts/sms-encoder/gen.py`, invented banks, merchants and people; Egyptian and Gulf
  Arabic, English, mixed; transactions, reversals, refunds, declines, OTPs, offers, reminders, balances,
  other notices.
- The test set was never trained on, and no generator, setting or threshold was changed after a model
  was scored on it. It was scored only on finished models (int8 and fp32 of the final one, then the two
  smaller runs); the run was monitored on dev and held-out data only.
- Overlap check (`leakcheck.py`, 100,000 generated messages, numbers ignored): no test message is
  reproduced; 41/81 share a 4-word run with some generated message, 6/79 a 6-word run, 2/77 an 8-word
  run; 1 of 38 test party names occurs as a generated party.
- The study's dev set (24) and the new `dev2.jsonl` (69, written by the same author after the generator,
  with different wording) chose the threshold.
- The code change outside the new folder: `scripts/sms-bench/set.ts` accepts `SMS_SET` so the guards can
  run on other sets.

## Training on a local RTX 3060

`scripts/sms-encoder/README.md` has the exact Windows and Linux commands, 6 GB and 12 GB presets, the
optional private labelled-message file (`scripts/sms-encoder/real/`, git-ignored), the gate evaluation
and the int8 export.

```sh
python run_all.py --work ../../../sms-work --gpu 6gb --curve --real real/messages.jsonl   # or --gpu 12gb
```

Cost: electricity only. Time: estimated 30-80 minutes with `--curve` for 1.5 million examples, **not
measured**. `run_all.py` was run end to end on CPU at a tiny size (640 examples, with a stand-in
"real" file made from dev2; int8 export, scoring and timing included), which checks the wiring and
says nothing about quality. Not tested: any GPU (mixed precision, memory use at the presets), Windows,
the install commands, `--curve`, and a first-time model download through `prepare_base.py` (the files
here were fetched with curl from the same pinned revision before it ran).

A better verdict needs real messages: label at least 1,000 with many that move no money, so the 20% test
part is large enough, and decide the threshold rule before looking.

## How it would ship (only after the gate passes on real messages; not built)

1. Optional download, off by default: `reader.int8.onnx` + `tokenizer.json` (38 MB), unmetered network,
   resumable, SHA-256 checked, versioned, deletable; app-private storage; never in git or the APK.
   Include the Apache-2.0 licence text and a note that the base model was modified.
2. Runtime: ONNX Runtime. Try `onnxruntime-web` in the WebView first; else a small Android plugin with
   `onnxruntime-android` (MIT; arm64 library about 36 MB unpacked).
3. Port to TypeScript: digit normalisation, number candidates, currency reading and decoding from
   `common.py`, with golden vectors generated from Python. The tokenizer is XLM-R unigram with a
   precompiled normaliser; a JavaScript library loading the pruned file is **unverified**.
4. Pipeline: existing candidate filter (widened, see the study) -> guards -> shipped rules -> encoder.
   Everything from an unknown sender goes to Needs review, prefilled; auto-save stays off until at least
   99% is shown on real records. Shadow mode first.
5. Low-memory and 32-bit devices keep the shipped reader. Self-test after download.

## Installed on this machine

An isolated venv in `/mnt/data/work/sms-train/venv`: pip (from `bootstrap.pypa.io`), PyTorch 2.15.0 CPU
(pytorch.org index), transformers, tokenizers, safetensors, numpy, onnx, onnxruntime, sentencepiece,
huggingface_hub and their dependencies (PyPI). Nothing was installed system-wide; no install was denied.
Weights, venv and caches stay under `/mnt/data/work/sms-train` and are not committed.

## Not measured

Real bank SMS; anything on a phone or in a WebView; JavaScript tokenizer compatibility; GPU training;
Windows; learning from real messages; variation between seeds; other base models (mmBERT-small is MIT
but ships only a pickle weight file and a different tokenizer, so it was not tried).
