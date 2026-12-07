# Reading SMS from banks we have never seen: filter, review list, test collection

Implements steps 0 to 2 of `SMS-MODEL-STUDY.md`. Android APK only. No model download, no database
migration, no new upload.

## 1. Candidate filter

- `SmsQueue.isCandidate` (Java): any Unicode decimal digit, and a wider currency pattern (Egyptian,
  Gulf and other Arabic abbreviations and words, symbols, ISO codes in capitals). Phone-number senders
  stay excluded. OTPs are rejected in JavaScript, as before.
- `normalizeDigits` (in `smsGuard.ts`): Arabic-Indic digits and separators become ASCII. Used by the
  guard, the shared parser and `parseBankSms`.
- `money.ts` (new, pure): finds currency tokens and the amounts next to them, marks balances and fees.
  `detectCurrency` returns `null` when it cannot tell (for example a bare "ريال"), never `EGP`.
- The ledger has no currency column and shows everything as EGP. So anything that is not clearly EGP
  is never recorded automatically, and its foreign amount is never prefilled as the amount.

## 2. Needs review

`triage.ts` gives each message one of three outcomes. First match wins.

| Case | Outcome |
|---|---|
| Phone sender, no currency, guard decline, payment-due notice, OTP | ignore |
| Unreadable (reversed) text | review |
| Wording the owner confirmed before from this sender, read the same way, EGP | record |
| Advert wording and no confident "money" from the classifier | ignore |
| Not clearly EGP | review, unless neither reader sees money |
| The rules read a transaction: known bank or wallet sender, classifier does not disagree, direction not guessed | record |
| The rules read a transaction otherwise (new sender, disagreement) | review |
| Only the classifier reads a transaction | review |
| Neither reads one, and the classifier is confident it is not money | ignore |
| Anything else with money in it | review |

"Disagree" means the classifier is at least 90% confident of another kind or the other direction.

A review item's direction is prefilled only when nothing contradicts it: the guard (reversal,
refund), the owner's earlier correction, the rules or general words of movement that the confident
classifier does not oppose, or the classifier for a known sender. Otherwise the owner picks it.

"Wording" is the message with the merchant and every word containing a digit removed. A confirmation
trusts it only when the owner kept the amount and direction as read. Deleting or re-directing a
recorded transaction withdraws the trust.

**Storage.** One JSON list in the plugin's encrypted store (`SecureStore`, existing
`storageGetItem`/`storageSetItem`), so it survives restarts and sign-out wipes it. At most 300 items;
the oldest fall off. The list is written before the native queue is acknowledged. Identity is the
native message id and the import dedup key; a message that matches an existing row is not listed. A
confirmed or dismissed message is remembered in the seen list.

**Screen** (`/sms-review`, linked from Finance and from Bank SMS settings): message text, reason,
amount, direction, merchant, category. Actions: add, not a transaction, declined. Adding needs a
connection. The decision is recorded with the existing on-device learning. Redacted sharing happens
only with the existing opt-in, and the card shows the exact text first.

## 3. Test collection

"Export test samples" on the same screen builds JSON lines from the listed messages and the ones the
phone remembers from imports. `testExport.ts` masks: only allow-listed wording and currency tokens
survive; every other word, and anything in a name position, becomes a made-up word (the same one for
the same word); every digit run becomes random digits of the same shape (the same for the same
number); links go; senders other than known banks become `SENDERA`, `SENDERB`. The exact text is shown
in an editable box. It leaves the phone only through the share sheet or the clipboard, by the user's
tap.

`scripts/sms-bench/label.ts` asks for the true reading of each line; `current.ts`, `gate.ts` and
`score.py` accept the file through `SMS_SET`.

## Not doing

Encoder model, download manager, "ignore this sender", auto-expiry, syncing the list between devices.

## Self-critique as a newcomer

| Question | Answer, and what changed |
|---|---|
| Will the list fill with junk? | Balance notices from new senders can appear. One tap removes them and teaches the classifier; once it is confident, they are ignored. |
| Does my bank stop recording automatically? | Only if its sender is not in `banks.ts`. Then each wording is confirmed once. This is a deliberate change: the study measured the shipped reader wrong on most records it saved from unseen formats. |
| Can a confirmed wording record a wrong amount later? | Trust needs the owner to accept the amount as read, and the same wording. It cannot cover a layout the owner never saw. |
| Is the export anonymous? | No. It keeps wording, layout, number lengths and repeats. Hence the preview and editing. |
| Do scores on a masked file equal scores on real text? | No. Words outside the allow-list are replaced, which can only hide cues. Treat the numbers as approximate. |
| What if the classifier fails to load? | Known senders are read by the rules as before; everything else with money goes to review. |
