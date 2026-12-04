# B3-6: the on-device SMS model improves from every consenting user

## Context (verified in code)
- Model: `src/lib/smsModel/` (two small TypeScript nets, ~308 KB `weights.json`, bundled with the app).
  Trained offline by `scripts/sms-model/train.ts [--real labelled.jsonl]` on synthetic templates (`data.ts`).
- Per user, on device: `learning.ts` / `personal.ts` learn from the user's own edits and deletes. Nothing is
  shared. SRS FR-AND-022 says learned data is not uploaded; the SMS consent copy (`src/lib/consent.ts`) and
  `src/lib/legal.ts` say message text stays on the phone.
- Hard guard `supabase/functions/_shared/smsGuard.ts` blocks declined/unreadable text before any model.

## Goal
Corrections from users who opt in improve the model everyone gets, without anyone's message content,
names, numbers or amounts leaving their phone.

## Design
1. **Consent.** New consent kind `smsSharing`, separate from `sms`, default OFF, its own switch in
   Android SMS settings, revocable. Turning it off deletes the user's uploaded samples.
2. **Redaction on device** (`src/lib/smsModel/redact.ts`, pure). Allow-list, not block-list:
   - normalise with `normalizeSms`;
   - every digit becomes `0`; runs of 0s longer than 4 collapse to `0000`;
   - a word survives only if it is in a bundled banking vocabulary (`vocab.json`, generated from the synthetic
     templates in `scripts/sms-model/data.ts` with name/merchant slots excluded, plus the guard keywords);
     every other word becomes `§` (consecutive ones collapse to one);
   - URLs, e-mail addresses and anything containing `@` become `§`;
   - sender is kept only if it is in the known bank sender list (`banks.ts`), else empty.
   - A sample with fewer than 3 surviving words is not sent.
3. **What is sent**, only on an explicit correction (user deletes an SMS transaction, or changes its direction):
   `{ template, sender, kind: 'transaction'|'other'|'declined', direction: 'In'|'Out'|null, model_version }`.
   No amount, account, date, merchant or category. At most 20 per user per day.
4. **Storage.** Migration `sms_training_samples` with RLS: a user may insert, select and delete only rows with
   `user_id = auth.uid()`; no one else reads through the API. Unique on (user_id, template, kind, direction).
   Check constraints: template length <= 600, no digit other than 0. Rows deleted with the account.
5. **Aggregation** (`scripts/sms-model/aggregate.ts`, run by the owner on an exported JSONL; no service key in
   the repo). A (sender, template) is used only if at least **3 distinct users** sent it and >= 80% agree on
   the label. Output is labelled training lines for `train.ts --real`.
6. **Release gate** (`scripts/sms-model/gate.ts`). New weights are accepted only if: accuracy on the held-out
   synthetic templates is not more than 1 point below the shipped model for kind and direction, and every
   golden guard case is still handled. Prints the manifest `{version, sha256, buckets, url}`.
7. **Delivery** (`src/lib/smsModel/remote.ts`). Public Storage bucket `sms-model` holding `manifest.json` and
   weights files. The app checks at most once a day, downloads when version is newer, verifies sha256 and
   bucket count, runs the golden cases on device, and only then uses it; any failure keeps the bundled model.
   Download needs no consent (nothing about the user is sent).
8. The guard and the confirmed-money rules stay above the model: a bad or poisoned model cannot make a declined
   message count.
9. Docs: privacy policy and consent text updated; FR-AND-022 amended to "not uploaded unless the user opts in
   to sharing, and then only redacted templates".

## Not done without the owner's approval
Applying the migration, creating the Storage bucket, publishing weights, shipping an app release.

## Out of scope
The iOS Shortcut path (server parser) does not run the model; it gets the shared guard only. Stored `raw_sms`
is never used for training.

## Acceptance
Unit tests: redaction removes synthetic names, account numbers, amounts, phone numbers, merchant names in
Latin and Arabic; nothing is queued without consent; aggregation drops templates with fewer than 3 users;
loader rejects wrong hash, wrong bucket count and a model failing golden cases.

---
# v2 (binding; replaces anything above that conflicts). Fresh-reviewer verdict on v1: rejected.
1. **Sources.** A sample is queued only on native Android, with `smsSharing` consent, from the on-device
   `memory.messages[processing_notes]` text. Never from `raw_sms`, never on web/iOS. Only after an explicit
   "Not a transaction", "Declined" or direction change; duplicate deletions and category edits are never sent.
2. **Redaction.** NFKC, then every Unicode digit (`\p{Nd}`) mapped; each whole number with its separators
   becomes one typed placeholder (`{AMT}`, `{BAL}`, `{ACC}`, `{REF}`, else `{NUM}`). Party spans found by
   rules or model, and the run after from|to|at|@|من|إلى|الى|لدى|عند up to a stop word, become `{PARTY}` BEFORE the
   vocabulary check. Then only words in a hand-reviewed banking `vocab.json` (no single letters, no words that
   are also names such as علي، العزيز، will, total, home) survive; the rest become `§`. Output may contain
   only vocabulary words, placeholders, `§` and `. , : - ( )`. Sender is the canonical bank name or empty.
   The user sees the exact text before it is first sent; it is described as redacted, not anonymous.
3. **Consent.** Server table `sms_sharing_consent`; the sample insert policy requires a row. Revoking clears the
   local queue and deletes consent and samples, retried until it succeeds.
4. **Database.** `user_id default auth.uid()` referencing auth.users on delete cascade; select/insert/delete own
   only, no update, nothing for anon; CHECK enums for kind/direction/sender; reject any digit in template
   (including Arabic-Indic ranges); trigger enforcing 20/day and 500 lifetime from a counter deletes do not
   reset, and setting created_at; `UNIQUE NULLS NOT DISTINCT (user_id, sender, template)`.
5. **Aggregation.** At least 5 distinct accounts older than 30 days, one vote each, 80% agreement, vocabulary
   re-checked, then the owner approves each template in the review file. Placeholders are expanded with
   synthetic fillers with exact spans; contributed rows are capped at 10% of training data.
6. **Gate.** A frozen hand-written evaluation file never used for training (seeded from `smsSamples.ts`); all
   model tests must pass; no metric (kind, direction, amount, party, non-transaction rejection) drops > 1 point.
7. **Delivery.** No remote weight download. New weights ship inside the app bundle, which already updates over
   the air. `weights.json` gets a `version` field, included in the sample's `model_version`.
