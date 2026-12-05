# Study: reading bank SMS from unseen banks with an on-device model

Date: 5 December 2026. Branch `b5/model`.

## Answer

**Not yet as an automatic reader.** A quantised model can run offline and do much better than the
shipped reader on unseen banks, but nothing measured here is safe enough to record money unattended.

- Best: **LFM3-1.7B** (Q4, 1.1 GB) with three example turns and the guards: 72% of money messages
  with direction, amount and currency right, and 77% of saved records right (33 of 43). Roughly one
  saved record in four is wrong. It needs 2.3 GB peak memory and about 8 s per message (15 s cold)
  on two x86 cores, and its licence stops at USD 10 million revenue.
- Every model under 600 MB, off the shelf, got at most 44% of its saved records right (leaving out
  one run that saved a single record).
- The shipped reader gets 13% core on these unseen formats; its classifier alone 35%, with 33% of
  saved records right.

Build the **needs-review path** and fix the candidate filters first. Then run one gated experiment:
a **fine-tuned multilingual encoder** (tagger plus classifier, int8, expected 50-135 MB). That is
the recommendation, and it is **not yet measured**.

## What was measured

- **Test set:** `scripts/sms-bench/synthetic-set.jsonl`, 81 hand-written messages from invented banks and
  wallets (46 move money, 35 do not; 40 Arabic or mixed). It was written by an AI model before any
  run. It is small: one message is 2.2 points on money fields. Treat gaps under about 10 points as noise.
- **Dev set:** `dev-set.jsonl`, 24 different invented messages, used only to compare prompt formats.
- **Readers:** the shipped reader (`parseBankSms`: guard, rules, ~300 KB classifier), the classifier
  alone, and six GGUF models in llama.cpp b13000 (`llama-server`, JSON-schema grammar, temperature 0).
- **Variants:** `hybrid` post-processes a model's answer (`hybrid.ts`): phone senders, guard declines
  and due notices never count; reversals and refunds are incoming; an amount that is not literally
  in the text voids the record; invented last-four, balance and party values are dropped.
- **Machine:** 2 x86 cores, 7 GB RAM, no GPU. Other jobs ran on the same machine during most of the
  study, so speeds are rough and pessimistic for this CPU. **None of this is a phone measurement.**

Metrics: *false money* = non-money messages read as money. *Core* = money messages with direction,
amount and currency all right. *Saved right* = of everything the reader would record, the share
whose core is right. *Saved right* matters most: a wrong record silently corrupts the ledger.

## Harness check

| Finding | Detail | Action |
|---|---|---|
| LFM2-350M-Extract "with examples" scored 0% on amount | Not a parsing, cache or grammar fault. Reproduced with and without grammar and prompt cache: it answers `otp` with all nulls, copying the last example. The model card says it is for single-turn conversations; the harness gave examples as earlier chat turns. | Re-run with Liquid's documented format (schema in the system prompt, one turn): `*.schema` rows. Still poor, so the model, not the harness, is the limit. |
| Prompt format of the other Extract model | Same card advice applies to LFM2-1.2B-Extract. | Run in the vendor format. |
| Chat templates | Checked with `/apply-template`: LFM and Qwen use ChatML; Gemma 3 folds the system text into the first user turn; Qwen thinking is closed with an empty block. LFM3 can still emit thinking in free text even with `enable_thinking: false`; the grammar prevents it here. | None. |
| Sampling | Vendors suggest sampling settings for chat (for example Qwen presence penalty 2.0). Penalties work against copying digits, so all runs stay greedy. | None. |
| Constrained decoding | The grammar guarantees valid JSON (0 invalid in constrained runs). Without it the 350M Extract model recorded no money at all on the dev set, produced 2 invalid replies in 24 and was slower (median 8.6 s against 2.9 s, on a loaded machine). The grammar fixes the key order, so `kind` is decided before any field is read; this was not varied. | Keep the grammar. |
| Earlier faults (fixed before this session) | Numbers typed as JSON numbers truncated `9,750.00` to `9`; an example amount was copied into answers. | Already fixed; discarded outputs are not reported. |
| App bug found on the way | See "Blockers that exist before any model". | Not changed in this study. |

## Results on the 81 test messages

| reader | prompt | false money | missed money | core | saved right | direction | amount | party |
|---|---|---|---|---|---|---|---|---|
| shipped reader | - | 4/35 | 36/46 | 13% (6/46) | 43% (6/14) | 15% | 20% | 3% |
| shipped classifier alone | - | 9/35 | 6/46 | 35% (16/46) | 33% (16/49) | 57% | 65% | 13% |
| LFM3-1.7B | + 3 example turns | 4/35 | 4/46 | 70% (32/46) | 70% (32/46) | 78% | 87% | 74% |
| LFM3-1.7B, guarded | + 3 example turns | 3/35 | 6/46 | 72% (33/46) | 77% (33/43) | 76% | 87% | 71% |
| LFM3-1.7B | instructions | 2/35 | 12/46 | 50% (23/46) | 64% (23/36) | 57% | 70% | 66% |
| LFM3-1.7B, guarded | instructions | 2/35 | 14/46 | 54% (25/46) | 74% (25/34) | 57% | 70% | 61% |
| LFM2-1.2B-Extract | vendor schema | 35/35 | 0/46 | 35% (16/46) | 20% (16/81) | 48% | 83% | 39% |
| LFM2-1.2B-Extract, guarded | vendor schema | 31/35 | 1/46 | 35% (16/46) | 21% (16/76) | 46% | 83% | 39% |
| LFM2-1.2B-Extract | instructions | 35/35 | 0/46 | 30% (14/46) | 17% (14/81) | 48% | 89% | 58% |
| LFM2-1.2B-Extract, guarded | instructions | 33/35 | 2/46 | 30% (14/46) | 18% (14/77) | 43% | 89% | 55% |
| Qwen3.5-0.8B | + 3 example turns | 2/35 | 21/46 | 22% (10/46) | 37% (10/27) | 26% | 52% | 45% |
| Qwen3.5-0.8B, guarded | + 3 example turns | 1/35 | 22/46 | 24% (11/46) | 44% (11/25) | 28% | 52% | 42% |
| Qwen3.5-0.8B | instructions | 2/35 | 39/46 | 4% (2/46) | 22% (2/9) | 4% | 15% | 16% |
| Qwen3.5-0.8B, guarded | instructions | 2/35 | 39/46 | 9% (4/46) | 44% (4/9) | 9% | 15% | 16% |
| gemma-3-270m | + 3 example turns | 27/35 | 2/46 | 39% (18/46) | 25% (18/71) | 48% | 91% | 11% |
| gemma-3-270m, guarded | + 3 example turns | 21/35 | 4/46 | 41% (19/46) | 30% (19/63) | 50% | 91% | 11% |
| gemma-3-270m | instructions | 35/35 | 0/46 | 2% (1/46) | 1% (1/81) | 48% | 2% | 32% |
| gemma-3-270m, guarded | instructions | 0/35 | 45/46 | 2% (1/46) | 100% (1/1) | 2% | 2% | 0% |
| LFM2-350M-Extract | vendor schema | 25/35 | 11/46 | 13% (6/46) | 10% (6/60) | 39% | 37% | 13% |
| LFM2-350M-Extract, guarded | vendor schema | 15/35 | 26/46 | 13% (6/46) | 17% (6/35) | 24% | 37% | 5% |
| LFM2-350M-Extract | instructions | 31/35 | 5/46 | 13% (6/46) | 8% (6/72) | 37% | 43% | 26% |
| LFM2-350M-Extract, guarded | instructions | 21/35 | 25/46 | 13% (6/46) | 14% (6/42) | 22% | 43% | 16% |
| LFM2-350M-Extract | + 3 example turns | 7/35 | 41/46 | 0% (0/46) | 0% (0/12) | 7% | 0% | 5% |
| LFM2-350M-Extract, guarded | + 3 example turns | 0/35 | 46/46 | 0% (0/46) | - | 0% | 0% | 0% |
| LFM2.5-230M | instructions | 35/35 | 0/46 | 26% (12/46) | 15% (12/81) | 48% | 76% | 16% |
| LFM2.5-230M, guarded | instructions | 27/35 | 9/46 | 26% (12/46) | 19% (12/64) | 37% | 76% | 13% |
| LFM2.5-230M | + 3 example turns | 16/35 | 18/46 | 13% (6/46) | 14% (6/44) | 35% | 43% | 39% |
| LFM2.5-230M, guarded | + 3 example turns | 14/35 | 23/46 | 15% (7/46) | 19% (7/37) | 30% | 46% | 32% |

`guarded` = `hybrid`. Adding the shipped OTP and offer wording as a veto (`hybrid-veto`) changed false money by at most two messages in any run and core in none. LFM2.5-230M and LFM2-350M-Extract `shots` are multi-turn; gemma-3-270m `zero` was re-run from the start.

### Arabic or mixed only (40)

| reader | prompt | false money | missed money | core | saved right |
|---|---|---|---|---|---|
| shipped reader | - | 0/18 | 19/22 | 9% (2/22) | 67% (2/3) |
| shipped classifier alone | - | 4/18 | 4/22 | 32% (7/22) | 32% (7/22) |
| LFM3-1.7B, guarded | + 3 example turns | 0/18 | 4/22 | 55% (12/22) | 67% (12/18) |
| LFM3-1.7B, guarded | instructions | 1/18 | 8/22 | 41% (9/22) | 60% (9/15) |
| LFM2-1.2B-Extract, guarded | vendor schema | 16/18 | 1/22 | 27% (6/22) | 16% (6/37) |
| LFM2-1.2B-Extract, guarded | instructions | 17/18 | 2/22 | 23% (5/22) | 14% (5/37) |
| Qwen3.5-0.8B, guarded | + 3 example turns | 0/18 | 10/22 | 18% (4/22) | 33% (4/12) |
| Qwen3.5-0.8B, guarded | instructions | 0/18 | 19/22 | 9% (2/22) | 67% (2/3) |
| gemma-3-270m, guarded | + 3 example turns | 13/18 | 2/22 | 27% (6/22) | 18% (6/33) |
| gemma-3-270m, guarded | instructions | 0/18 | 21/22 | 5% (1/22) | 100% (1/1) |
| LFM2-350M-Extract, guarded | vendor schema | 9/18 | 10/22 | 9% (2/22) | 10% (2/21) |
| LFM2-350M-Extract, guarded | instructions | 13/18 | 10/22 | 0% (0/22) | 0% (0/25) |
| LFM2-350M-Extract, guarded | + 3 example turns | 0/18 | 22/22 | 0% (0/22) | - |
| LFM2.5-230M, guarded | instructions | 14/18 | 6/22 | 18% (4/22) | 13% (4/30) |
| LFM2.5-230M, guarded | + 3 example turns | 11/18 | 9/22 | 0% (0/22) | 0% (0/24) |

For comparison, the best run on the 41 English messages: core 88% (21/24), saved right 84% (21/25).

### Size, speed, memory (2-core x86, shared machine; not a phone)

| reader | prompt | file MB | load s | cold s | median s | p95 s | peak RSS MB |
|---|---|---|---|---|---|---|---|
| shipped reader | - | 0.3 | <0.01 | - | <0.001 | 0.002 | 86 |
| LFM3-1.7B | + 3 example turns | 1100 | 1.43 | 15.3 | 7.7 | 10.9 | 2282 |
| LFM3-1.7B | instructions | 1100 | 1.43 | 11.9 | 8.8 | 10.5 | 2277 |
| LFM2-1.2B-Extract | vendor schema | 731 | 6.05 | 9.1 | 8.3 | 11.9 | 1516 |
| LFM2-1.2B-Extract | instructions | 731 | 0.82 | 8.7 | 8.7 | 11.1 | 1530 |
| Qwen3.5-0.8B | + 3 example turns | 563 | 1.22 | 7.9 | 3.7 | 4.5 | 1366 |
| Qwen3.5-0.8B | instructions | 563 | 1.23 | 7.0 | 4.9 | 5.6 | 1348 |
| gemma-3-270m | + 3 example turns | 292 | 1.02 | 2.8 | 1.8 | 2.1 | 767 |
| gemma-3-270m | instructions | 292 | 3.03 | 2.8 | 2.6 | 3.0 | 681 |
| LFM2-350M-Extract | vendor schema | 229 | 0.62 | 2.9 | 2.8 | 3.4 | 545 |
| LFM2-350M-Extract | instructions | 229 | 0.42 | 2.8 | 2.9 | 13.4 | 549 |
| LFM2-350M-Extract | + 3 example turns | 229 | 0.42 | 3.3 | 2.8 | 3.2 | 555 |
| LFM2.5-230M | instructions | 153 | 0.42 | 1.8 | 1.9 | 2.2 | 390 |
| LFM2.5-230M | + 3 example turns | 153 | 0.42 | 2.4 | 2.7 | 11.0 | 396 |

*Cold* evaluates the whole prompt, which is closest to one message waking an idle app. Peak RSS
includes the memory-mapped model file.

### Prompt formats on the dev set (24 messages)

Right outcome = money message with core right, or non-money message not read as money. The dev set
is easier than the test set (LFM3 core 11/12 against 72%), so use it only to rank formats.

| model | prompt | core | false money | right outcomes |
|---|---|---|---|---|
| LFM2-350M-Extract | + examples inside system text | 0/12 | 9/12 | 3/24 |
| LFM2-350M-Extract | vendor schema, no grammar | 0/12 | 0/12 | 12/24 |
| LFM2-350M-Extract | vendor schema + examples | 0/12 | 4/12 | 8/24 |
| LFM2-350M-Extract | vendor schema | 2/12 | 9/12 | 5/24 |
| LFM2-350M-Extract | + 3 example turns | 0/12 | 1/12 | 11/24 |
| LFM2-350M-Extract | instructions | 3/12 | 10/12 | 5/24 |
| LFM2.5-230M | instructions | 3/12 | 12/12 | 3/24 |
| LFM3-1.7B | + examples inside system text | 12/12 | 5/12 | 19/24 |
| LFM3-1.7B | + 3 example turns | 11/12 | 1/12 | 22/24 |
| LFM3-1.7B | instructions | 9/12 | 0/12 | 21/24 |
| Qwen3.5-0.8B | + examples inside system text | 3/12 | 0/12 | 15/24 |
| Qwen3.5-0.8B | + 3 example turns | 5/12 | 0/12 | 17/24 |
| Qwen3.5-0.8B | instructions | 2/12 | 0/12 | 14/24 |

Not run on the dev set for lack of time: gemma-3-270m, most LFM2.5-230M variants and LFM2-1.2B-Extract (both its prompts were run on the test set instead and both are reported). Test runs for LFM3 and Qwen include the dev-chosen format (example turns) and the first one tried.

### Two-reader gate (save automatically only on agreement)

`agree.py`: save by itself only when the guarded model and the shipped classifier both say money
moved, with the same amount and direction. One fixed rule, no thresholds, but it was chosen after
seeing single-reader results, so confirm it on new data.

| model (guarded) + classifier | saved automatically | of those right | non-money saved | money sent to review | money silently lost | non-money sent to review |
|---|---|---|---|---|---|---|
| LFM3-1.7B-Q4_K_M.shots | 20 | 17/20 | 1 | 26/46 | 1/46 | 9/35 |
| LFM3-1.7B-Q4_K_M.zero | 13 | 12/13 | 0 | 31/46 | 2/46 | 11/35 |
| gemma-3-270m-it-Q8_0.shots | 22 | 11/22 | 2 | 25/46 | 1/46 | 22/35 |
| Qwen3.5-0.8B-Q4_0.shots | 4 | 3/4 | 0 | 40/46 | 2/46 | 10/35 |
| LFM2-1.2B-Extract-Q4_K_M.zero | 6 | 2/6 | 1 | 41/46 | 0/46 | 32/35 |
| LFM2.5-230M-Q4_K_M.zero | 7 | 3/7 | 1 | 40/46 | 0/46 | 27/35 |
| LFM2-350M-Extract-Q4_K_M.schema | 3 | 2/3 | 0 | 39/46 | 4/46 | 20/35 |

## What the numbers say

1. **Only the largest model handled both jobs.** The others either call nearly everything money
   (LFM2-1.2B-Extract, gemma-3-270m, LFM2.5-230M without examples) or miss much of it
   (Qwen3.5-0.8B).
2. **Extract models extract; they do not decide.** LFM2-1.2B-Extract copied amounts well (83-89%) but
   read all 35 non-money messages as money, and still 31 to 33 of them after the guards. gemma-3-270m is similar
   (91% amounts with examples, 19-27 false money). A small model could supply fields only behind a
   separate, reliable message classifier. That pairing was not measured.
3. **Prompt format swings results more than expected** (Qwen core 4% to 22%, LFM3 50% to 70% from
   adding example turns), and examples can be copied verbatim into answers. Any shipped prompt needs
   its own regression set.
4. **Guards help but cannot rescue.** The literal-amount check removes invented or garbled numbers;
   it cannot catch a wrong direction, a balance taken as the amount, or an offer read as a payment.
5. **Remaining LFM3 errors** (guarded, with examples): offers/other confusion on real payments,
   wrong direction, two currencies read as `GBP` (a "pound" mix-up and a dirham message), two amounts
   in Arabic messages lost to the literal check, and a declined, an OTP and a reminder read as money.
6. **Agreement between two readers raises precision but not enough.** LFM3 plus the classifier saved
   17 of 20 correctly with examples and 12 of 13 without, covering well under half of money messages.
   Sample sizes this small cannot show 99% precision either way.
7. **Latency is acceptable only because parsing is deferred.** Seconds per message on a desktop-class
   CPU means a backlog after a week offline could take many minutes on a phone.

## Cheap training experiment on CPU (limited, labelled as such)

The planned experiment (a small multilingual encoder as token classifier) **was not run**: PyTorch
was not installed and bootstrapping pip was refused by the session's permission rules. Instead, a
copy of the shipped ~300 KB hashed-feature network was retrained with 3,000 extra messages assembled
from random fragments (`make-varied.py`, `train-varied.sh`; about 80 s). This is not an encoder and
says little about one. The generator was written after reading the test set (no sentence or name is
reused, but the coverage choice is not blind). The shipped weights were not changed.

| classifier | false money | core | saved right | direction | party | 9-way kind |
|---|---|---|---|---|---|---|
| shipped | 9/35 | 35% (16/46) | 33% (16/49) | 57% | 13% | 65% |
| retrained with varied wording | 12/35 | 35% (16/46) | 29% (16/56) | 67% | 21% | 69% |
| retrained + guards | 4/35 | 35% (16/46) | 46% (16/35) | 48% | 16% | 60% |

On held-out messages **from its own generator** the retrained copy scored 99% on kind and 98% on
direction; on the test set, 69% and 67%. Scores on data from the training generator say almost
nothing about unseen banks. More templates did not fix a network this small: it has no pretrained
knowledge of either language.

Earlier project work (`scripts/sms-model/README.md`, November 2026) found that frozen
`multilingual-e5-small` features with linear heads did about as well as the tiny network on one
owner's messages. That does not test a **fine-tuned** encoder.

## Blockers that exist before any model

`SmsQueue.isCandidate` (Java) and `CURRENCY_TOKEN` (`bankSms.ts`) decide which messages are looked at.
Run with the Java patterns against the test set, **11 of 46 money messages never reach JavaScript**:

- no recognised currency token (10): `ج.م`, `ر.س`, `ريال` forms, `درهم`, `د.ك`, `QAR`, `KWD`;
- no ASCII digit (1): amounts written only in Arabic-Indic digits.

In addition `detectCurrency` defaults to EGP and the app records foreign-currency messages as
ignored. No model changes this. Fix first: widen the candidate pattern, accept Unicode digits,
normalise Arabic-Indic digits before any reader, and decide what to do with non-EGP money. (The
LFM3 run read `٤٥٠٫٧٥` as `45.75`; the literal-amount guard caught it. Digit normalisation was not
applied to the measured runs.)

## Licences, Arabic, runtimes, training (web research, December 2026)

### Licences

| Model | Licence | Shipping commercially |
|---|---|---|
| LFM2, LFM2.5, LFM3 | [LFM Open License v1.0](https://huggingface.co/LiquidAI/LFM2-350M-Extract/raw/main/LICENSE) (text read) | Allowed, including redistribution and derivatives, **only while the legal entity's annual revenue is under USD 10 million**. Above that, no licence for commercial use. Ship the licence text and mark modified files. |
| Qwen3.5-0.8B | [Apache 2.0](https://huggingface.co/Qwen/Qwen3.5-0.8B/blob/main/LICENSE) | Yes, no revenue limit. |
| Gemma 3 270M | [Gemma Terms of Use](https://gemma.ai/resources/terms/) | Possible, but use restrictions must be passed on to users, a notice file is required, and Google may restrict use it considers in breach. |
| Gemma 4 | [Apache 2.0](https://opensource.googleblog.com/2026/03/gemma-4-expanding-the-gemmaverse-with-apache-20.html) | Yes; the smallest (E2B) is far larger than the models here and was not tested. |
| mmBERT-small / multilingual MiniLM-L12 / distilBERT multilingual | MIT / MIT or Apache 2.0 / Apache 2.0 (Hugging Face tags) | Yes. Confirm the chosen repository's files before shipping. |

Not legal advice.

### Arabic

LFM2-Extract, LFM2.5-230M and LFM3 list Arabic on their cards; Qwen3.5 claims 201 languages. No
published benchmark for Arabic SMS or Arabic extraction with these small checkpoints was found. A
language list is not evidence of dialect or bank-wording ability; the Arabic table above is the only
evidence here, and it covers 40 synthetic messages.

### Android runtimes and Capacitor

Parsing already runs in JavaScript in the WebView (`SmsHandoffWorker` only wakes a running app;
otherwise messages wait until the app opens). So a model needs to run only while the app is alive.

| Option | Fits | Notes |
|---|---|---|
| [onnxruntime-web](https://onnxruntime.ai/) inside the WebView | encoder | No native code. WASM speed and WebView memory on cheap phones unmeasured. |
| ONNX Runtime Android 1.32.0 ([Maven](https://central.sonatype.com/artifact/com.microsoft.onnxruntime/onnxruntime-android), MIT) | encoder | Small Kotlin Capacitor plugin. The arm64 `libonnxruntime.so` is 36 MB unpacked (checked in the AAR). Tokenizer must be implemented or ported. |
| llama.cpp ([Android docs](https://github.com/ggml-org/llama.cpp/blob/master/docs/android.md), MIT) | GGUF models | The official binding is a Gradle module to build from source, not a Maven artifact. Needs NDK and a Kotlin plugin. |
| [llama-cpp-capacitor](https://www.npmjs.com/package/llama-cpp-capacitor) 0.1.5 (February 2026, MIT) | GGUF models | Third party, little visible adoption. Not recommended for software that reads bank SMS. |
| [LiteRT-LM](https://github.com/google-ai-edge/LiteRT-LM) | mostly Gemma | Stable Kotlin API; none of the tested checkpoints measured on it. |
| Liquid LEAP SDK | LFM | Search results indicate it is deprecated in favour of llama.cpp (documentation page could not be fetched). |

### Fine-tuning without a local GPU

- [Hugging Face Jobs](https://huggingface.co/docs/hub/jobs-pricing): T4 small USD 0.40/h, L4 USD 0.80/h,
  A10G small USD 1.00/h, billed per minute.
- Free Colab T4: [Unsloth](https://unsloth.ai/docs/models/tutorials/lfm2.5) offers LFM2.5-1.2B LoRA
  notebooks with direct GGUF export. Free GPU access and session length are
  [not guaranteed](https://research.google.com/colaboratory/faq.html).
- Estimate (not measured): one fine-tune of a ~120M-parameter encoder, or a LoRA on a 230M-350M
  model, on 50k-100k synthetic messages takes well under two GPU hours, so under USD 2 per run and
  roughly USD 10-30 including iterations. Data and evaluation are the real cost.
- Only synthetic or consented, redacted data may leave the device. Real owner messages must not be
  uploaded to a GPU service without explicit consent.

### Encoder (token classifier) alternative

An encoder tags spans that exist in the text, so it cannot invent an amount, and a message class plus
direction head gives a probability that can be thresholded. Sizes: multilingual MiniLM-L12 int8
ONNX is [118 MB](https://huggingface.co/sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2/tree/main/onnx)
(listed file); full-vocabulary int8 [mmBERT-small](https://huggingface.co/jhu-clsp/mmBERT-small) exports
are about 135 MB, and third-party cards report 44-88 MB after pruning the vocabulary or layers (not
verified; one reports that careless per-tensor int8 quantisation broke the outputs). **No fine-tuned
encoder was measured in this study.**

## Recommended architecture

**Rules as guard, a small fine-tuned encoder as optional reader, and a review queue as the safety net.**

```
SMS -> native candidate filter (widened) -> guard: phone sender, declined, OTP, due notice
    -> shipped rules + 300 KB classifier              (always present, no download)
    -> optional downloaded encoder: message kind, direction, amount / party / account / balance spans
    -> gate:  known confirmed format, or both readers agree with high confidence -> save
              either reader sees money otherwise                                 -> Needs review
              neither sees money                                                 -> ignore (kept 30 days)
    -> a confirmation or correction trains the on-phone layer and marks the sender's format
```

| Item | Choice |
|---|---|
| Model | Multilingual encoder fine-tuned as token classifier with kind and direction heads. First candidates: mmBERT-small (MIT), multilingual MiniLM-L12 (MIT). Amounts are spans of the text, so they cannot be invented. |
| Download | Target 60 MB or less (pruned vocabulary), accept up to about 135 MB. Plus the runtime in the APK or WebView bundle (ONNX Runtime arm64 library: 36 MB unpacked). Targets, not measurements. |
| Delivery | Optional and off by default; offered when the first unrecognised bank appears. Wi-Fi (unmetered) only unless the owner overrides, resumable, SHA-256 checked, versioned, deletable in settings. Stored in app-private files; never in git or the base APK. |
| Weak phones | No download offered on low-RAM devices (`isLowRamDevice`, or under about 4 GB total, to be tuned), 32-bit ARM, or after a failed 3-message self-test (load time, latency, crash flag). Fallback is the shipped reader plus review; every feature still works. |
| Needs review | A local, encrypted list showing the raw text with prefilled fields: confirm, edit, "not a transaction", "ignore this sender". Nothing counts in balances until confirmed. Foreign-currency money goes here too. |
| Currency and numbers | Detected by code from the text after digit normalisation, never taken from a model. |
| Auto-save bar | Only after precision of at least 99% on auto-saved records is shown on a held-out set of real messages. Until then everything from an unknown sender goes to review. |
| Privacy | All inference on the phone. No SMS text leaves it unless the owner opts in to share redacted templates (existing flow). |

**Why not ship an LLM now:** 0.5-1.1 GB downloads, 1.4-2.3 GB peak memory, seconds per message, 23% of
the best model's saved records wrong, and (LFM) a revenue-limited licence. Revisit if a LoRA
fine-tune of LFM2.5-230M or LFM2-350M-Extract beats the encoder in step 3; the same gate, download
and review design applies, with llama.cpp in place of ONNX Runtime.

## Implementation plan

Effort is an estimate for one developer.

| Step | Work | Effort | Gate to continue |
|---|---|---|---|
| 0 | Widen `SmsQueue.isCandidate` and `CURRENCY_TOKEN` (Gulf currencies, `ج.م`, Arabic-Indic digits), normalise digits, stop defaulting unknown currency to EGP; tests | 1-2 days | All 46 money messages in the test set reach the parser |
| 1 | Needs-review queue: local store, screen (Arabic and English, RTL), confirm/edit/reject, feed `personal.ts`, per-sender confirmed formats | 5-8 days | Useful on its own, with no download |
| 2 | Real evaluation set: owner and consenting users label 300-500 messages on their own machine; score locally with `evaluate.ts`; add a second, independently written synthetic set | 2-3 days plus collection time | Enough non-OTP, non-money and unseen-bank examples |
| 3 | Training experiment on rented or free GPU: generator for 50k-100k synthetic messages (written without sight of the test sets), fine-tune the encoder, int8 export, per-channel quantisation check; optionally a LoRA on a 230M-350M LFM for comparison | 5-8 days, about USD 10-30 GPU | On unseen formats: core at least 90%; auto-saved precision at least 99% at 60% coverage or better |
| 4 | Android: tokenizer and inference (onnxruntime-web first; native ONNX Runtime plugin if too slow), download manager, low-end gating | 6-10 days | Measured on at least one low-end and one mid-range phone |
| 5 | Shadow mode: model runs, everything still goes to review; compare with what the owner confirms, then enable auto-save per confidence | 2-4 weeks elapsed | The 99% bar on real traffic |

| Risk | Mitigation |
|---|---|
| Synthetic training data does not transfer (seen above: 99% on own generator, 69% on the test set with the tiny network) | Pretrained encoder, several independent generators, real held-out set as the only gate |
| Wrong money records | Review by default, guards, literal spans, one-tap undo, source SMS on every record |
| Quantisation breaks the model | Compare int8 with fp32 on the dev set before shipping |
| Arabic dialects and mixed script underperform | Report Arabic separately; require the bar on it too |
| WebView memory or speed on cheap phones | Native runtime fallback; low-RAM gating |
| Play SMS permission review | File the money-management declaration; keep processing on device |
| Licence | Prefer MIT or Apache 2.0 bases; recheck at release |

## Not measured

- Anything on a phone: latency, memory, battery, heat, low-memory kills, WebView WASM speed.
- Real bank SMS. All messages are synthetic and AI-written; real banks may be easier or harder.
- Any fine-tuned model or encoder.
- Q8/Q5 quantisations of the same models, other key orders, GBNF variants, and prompt wording beyond
  the listed formats.
- Gemma 4, LFM2.5-350M, Qwen3.5 above 0.8B.
- Download and install flow, and Play review of the SMS permission with a model download.

Play policy: the [SMS permission page](https://support.google.com/googleplay/android-developer/answer/10208820?hl=en)
lists "SMS-based money management" as an exception needing a declaration, and says budgeting apps may
not exfiltrate non-financial or personal SMS. On-device reading fits that. Whether lifeOS is, or will
be, distributed through Play, and the full current policy text, were not verified.

## Reproduce

```sh
source /mnt/data/toolchain/env.sh
scripts/sms-bench/download.sh <bench-dir>          # runtime and official GGUF files, SHA-256 checked
python3 scripts/sms-bench/make-set.py && python3 scripts/sms-bench/make-dev.py
scripts/sms-bench/run-dev.sh <bench-dir> LFM3-1.7B-Q4_K_M:zero,shots,inline
scripts/sms-bench/run-all.sh <bench-dir>           # test runs, hybrids, scores.md
python3 scripts/sms-bench/agree.py <bench-dir>/results LFM3-1.7B-Q4_K_M.zero
scripts/sms-bench/train-varied.sh <empty-dir> <bench-dir>/results
```
