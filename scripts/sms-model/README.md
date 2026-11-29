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
