# SMS encoder: train a small bank-SMS reader on your own PC

A multilingual encoder (MiniLM-L12, Apache-2.0, vocabulary pruned to 36k pieces) with a token tagger and
message-kind and direction heads, trained on generated messages and exported to int8 ONNX. Results of
the CPU run and the gate: `docs/variety-loop/SMS-ENCODER-RESULTS.md`. Nothing here is wired into the app.

## What you need

| | |
|---|---|
| GPU | NVIDIA RTX 3060, 6 GB (laptop) or 12 GB (desktop), with a current driver. CPU works but is slow. |
| OS | Windows 10/11 or Linux |
| Python | 3.11 or newer (the CPU run used 3.14 on Linux; 3.12 is a safe choice) |
| Node.js | 24 or newer (runs the app's own safety guards during evaluation) |
| Disk | about 8 GB free |
| Network | only for installing packages and one 480 MB model download from Hugging Face |

## Setup

Run from a clone of this repository, on the branch that holds this folder.

Windows (PowerShell):

```powershell
cd scripts\sms-encoder
py -3.12 -m venv .venv
.venv\Scripts\python -m pip install torch --index-url https://download.pytorch.org/whl/cu126
.venv\Scripts\python -m pip install -r requirements.txt
.venv\Scripts\python -c "import torch; print(torch.cuda.is_available(), torch.cuda.get_device_name(0))"
```

Linux:

```sh
cd scripts/sms-encoder
python3 -m venv .venv
.venv/bin/python -m pip install torch --index-url https://download.pytorch.org/whl/cu126
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -c "import torch; print(torch.cuda.is_available(), torch.cuda.get_device_name(0))"
```

The last line must print `True`. If the `cu126` index has no build for your Python, or your driver is
newer, take the command from the selector on https://pytorch.org/get-started/locally/ (`cu130` and
`cu132` also exist). These install commands were **not run on a GPU or on Windows**.

## Run

Replace `python` with `.venv\Scripts\python` (Windows) or `.venv/bin/python` (Linux). Put the work
folder outside the repository.

```sh
python run_all.py --work ../../../sms-work --gpu 6gb --curve     # RTX 3060 laptop
python run_all.py --work ../../../sms-work --gpu 12gb --curve    # RTX 3060 desktop
```

This downloads the base model (SHA-256 checked, nothing from it is executed), generates data on the
fly, trains, scores against the gate, exports `export/reader.int8.onnx`, scores that file again and
measures latency. `--curve` also trains 1/64, 1/16 and 1/4 of the full size and prints a table of score
against number of examples.

| Setting | 6 GB preset | 12 GB preset | Flag |
|---|---|---|---|
| Batch size | 64 | 192 | `--batch-size` |
| Accumulation steps | 3 | 1 | `--accum` |
| Examples | 1,500,000 | 1,500,000 | `--examples` |

Out of memory: lower `--batch-size` and raise `--accum` (their product is the number of examples per
update). Close games and browsers first on a laptop. A finished run (`train.json` present) is not
retrained; delete its folder to repeat it.

Expected time, **estimated and not measured**: data generation is single-threaded at about 1,500
examples per second on the cloud CPU used here, which probably limits speed. 1.5 million examples
should take 20 to 60 minutes, and `--curve` adds about a third (30 to 80 minutes). Cost: electricity only (a 3060 draws
under 200 W, so a few cents per run). To try the setup quickly first: `--examples 20000`.

On a CPU (close to what was done for the results document; training took 100 minutes on 2 cores):

```sh
python run_all.py --work ../../../sms-work --gpu cpu --freeze-layers 3 --examples 112000
```

## Your real messages (optional, stays on your PC)

Make `scripts/sms-encoder/real/messages.jsonl`. The folder is git-ignored. One message per line:

```json
{"sender":"CIB","body":"...","kind":"transaction","direction":"out","amount":450,"currency":"EGP","party":"CARREFOUR","balance":1200.5,"account_last4":"1234"}
```

- `kind`: `transaction`, `reversal`, `refund`, `declined`, `otp`, `promo`, `reminder`, `balance`, `other`.
- Money kinds (`transaction`, `reversal`, `refund`) need `direction` (`in` or `out`) and `amount` as written.
- Include many messages that move **no** money (OTPs, offers, declines, reminders).
- 300 messages is a useful start; 1,000 or more gives a test part large enough to say something.

```sh
python run_all.py --work ../../../sms-work --gpu 6gb --real real/messages.jsonl --curve
```

Messages are split by a fixed hash: 60% fine-tune, 20% choose the auto-save threshold, 20% test.
Messages differing only in digits stay together. The synthetic model is trained first, then fine-tuned
with a quarter, half and all of your training part, which gives the learning curve on real messages.
The gate on `real_test` is the one that counts.

**Privacy.** Nothing is uploaded by these scripts. A model fine-tuned on your messages, and the
`*.gold.jsonl` files in the work folder, contain or derive from private data: do not commit, share or
upload them. Do not paste messages into an online tool to label them. Run `git status` before any
commit.

## The gate

On unseen formats: direction + amount + currency right on at least 90% of money messages, **and**
auto-saved records at least 99% right while covering at least 60% of money messages. Auto-save means:
passes the app's guards (`smsGuard`, payment-due notices, phone senders), the amount is literally in
the text, a currency is found in the text by code, and the model's confidence is at least a threshold
chosen on dev data only.

Showing 99% takes volume: even with no errors at all, about 300 saved records are needed before the
95% lower bound reaches 99%. The 81 synthetic test messages cannot establish it.

## Known weakness to fix before trusting a pass

Label smoothing (0.03 in `train.py`) caps confidence near 0.984, and the CPU run chose a threshold of
0.98 that only just excluded a wrong dev record. Before judging real messages, decide a better rule
(less smoothing, or calibration plus a finer threshold grid in `evaluate.py`) using dev data, and only
then look at the test part.

## Files

| File | What it does |
|---|---|
| `gen.py` | deterministic synthetic messages with labelled spans (`python gen.py --show 20`) |
| `common.py` | digit normalisation, currency reading, model, decoding |
| `prepare_base.py` | download and vocabulary pruning |
| `train.py`, `evaluate.py`, `export.py`, `bench.py` | the steps `run_all.py` calls |
| `realdata.py` | reads your labelled messages |
| `make-dev2.py`, `dev2.jsonl` | hand-written dev messages for threshold choice |
| `leakcheck.py` | overlap between generator output and the test messages |

## Rules for changing things

- Do not tune the generator, threshold or settings on `../sms-bench/synthetic-set.jsonl`. After a few
  rounds of looking at its failures it stops being a test.
- Data is a function of `--seed`. GPU training itself is not bit-exact between machines.

## Shipping it, if it ever passes

Not integrated. The intended path is in `docs/variety-loop/SMS-ENCODER-RESULTS.md`.
