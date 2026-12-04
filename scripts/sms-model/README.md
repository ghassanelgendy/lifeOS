# On-device bank SMS model

Two small neural networks (about 250k int8 weights, ~300 KB) in `src/lib/smsModel/`:

| Network | Input | Output |
|---|---|---|
| Message classifier | hashed words, word pairs, character trigrams, sender ID | kind (transaction, declined, otp, promotion, notice, other), direction, bank |
| Field tagger | each token and its neighbours | amount, balance, counterparty, account |

Inference is plain TypeScript: no dependency and no network call. The Android app uses it to assist
the rules in `src/lib/androidSms/bankSms.ts`; the header of that file says exactly what it may change.
The iOS Shortcut path (`process-sms` edge function) does not use it.

## Train

    node scripts/sms-model/train.ts

Takes about 20 seconds on two CPU cores. Retrain after changing `features.ts` or `labels.ts`.

## How much to trust it

Training data is synthetic (`data.ts`). Scores on wordings it has seen are close to 100% and say
little. The trainer first prints scores on wordings held out entirely; at the first version these
were about 77% for message kind, 68% for direction and 73% for counterparty. Real-world accuracy is
unmeasured until it is scored on real messages.

## Real messages

Make a JSONL file **outside the repository**, one message per line:

    {"sender":"CIB","body":"...","kind":"transaction","direction":"Out","bank":"CIB","amount":450,"party":"CARREFOUR","account":"****1234"}

    node scripts/sms-model/evaluate.ts /path/labelled.jsonl      # score the current weights
    node scripts/sms-model/train.ts --real /path/labelled.jsonl  # train; every 5th message is test only

Saved transactions only contain messages that became transactions, so OTPs, offers and declines must
be added from the phone's inbox. Weights trained on real messages are derived from private data:
review before committing them.

## Learning on the phone

`src/lib/smsModel/personal.ts` trains a small layer on top of the shipped weights from the owner's
saved SMS transactions and later edits. It takes well under a second for a few hundred messages.

Measured on one owner's 591 saved messages (November 2026), learning from the oldest 70% and testing
the newest 30%: direction 94.5% → 97.5% for the model alone; categories it was at least 80% sure of
were right 55 of 60 times. A pretrained `multilingual-e5-small` (int8, about 135 MB with tokenizer)
with linear heads scored about the same on type and direction and clearly worse on confident
categories, so it was not adopted. The rules were also fixed against these messages, so their scores
on this set are optimistic.

## Shared templates (opt-in users)

1. Export rows with the SQL in `aggregate.ts`, then `node scripts/sms-model/aggregate.ts rows.jsonl > candidates.jsonl`.
2. Read every candidate and set `"approved": true` on the good ones.
3. Keep the current `weights.json` aside, run `node scripts/sms-model/train.ts --templates candidates.jsonl`.
4. `node scripts/sms-model/gate.ts old-weights.json src/lib/smsModel/weights.json`, then `pnpm test`.
5. Bump `MODEL_VERSION` in `src/lib/smsModel/sharing.ts` and ship an app update.

Do not commit the exported rows or candidates.
