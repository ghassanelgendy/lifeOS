# Temporary: SMS sharing defaults to on (beta)

Status: **active**. Added 2026-12-08, for the Android beta. Revert once the beta ends and a
better on-device SMS model exists, so sharing goes back to opt-in.

## What this changed

Shared SMS-correction sharing (`src/lib/smsModel/sharing.ts`) used to be off until someone
explicitly flipped the Settings switch. It now turns on by itself the moment someone agrees to
the bank SMS disclosure (`sms` consent), unless they have switched sharing off before. What is
shared did not change: redacted wording only (`src/lib/smsModel/redact.ts`), only on a correction,
still visible in a "this is what will be shared" preview before it sends
(`src/components/finance/ReportSmsButtons.tsx`), still deletable by switching it off.

Turning sharing off in Settings still works exactly as before and is remembered (`optedOut`), so
re-agreeing to the SMS disclosure later does not silently turn it back on.

## Files touched, and what to do with each on revert

- `src/lib/smsModel/sharing.ts` — remove `enableSharingByDefault`, `SHARING_CHANGED`, and the
  `optedOut` field on `State` (and its handling in `readShareState`/`disableSharing`/
  `retryPendingRevoke`). `enableSharing`/`disableSharing`/`queueSample`/`flushSamples` go back to
  their pre-beta bodies (drop the two lines in `enableSharing` that fire `SHARING_CHANGED` and
  reset `revokePending`).
- `src/components/legal/ConsentHost.tsx` — remove the `enableSharingByDefault` import and the call
  to it after `saveConsent` when `shown.kind === 'sms'`.
- `src/hooks/useAndroidSmsImport.ts` — remove the `enableSharingByDefault` import and its call in
  the `retryPendingRevoke(...).then(...)` chain; restore `void retryPendingRevoke(userId).then(() =>
  flushSamples(userId))`.
- `src/components/integrations/SmsSharingToggle.tsx` — remove the `useEffect`/`SHARING_CHANGED`
  listener (the toggle no longer needs to react to a change made from outside itself); restore the
  comment to "Android only, off by default" and the label to "Share corrected messages (redacted)
  to improve SMS reading".
- `src/lib/consent.ts` — remove `KIND_VERSION` and its use in `storageKey` (back to plain
  `CONSENT_VERSION`). In `CONSENT_COPY.sms`, drop the "Improving SMS reading (on by default)" point
  and restore "What stays on this phone" to "The message text. It is processed on this phone...".
  In `CONSENT_COPY.smsSharing`, restore "Your choice" to "It is off unless you turn it on. Turning
  it off deletes what you shared."
- `src/lib/smsModel/sharing.test.ts` — drop the `describe('default-on sharing', ...)` block and its
  `hasConsent`/`enableSharingByDefault` imports; change the opt-out test's expectation back to
  `{ queue: [], revokePending: true }` (no `optedOut`).
- `src/lib/i18n/phrases/sms-sharing.json` — remove the "Improving SMS reading (on by default)" and
  its paired sentence, and the new "It turns on when you allow bank SMS access..." entry; restore
  the old "Share corrected messages (redacted)..." and "It is off unless you turn it on..." entries.
- `src/lib/legal.ts` and `src/lib/legalAr.ts` — restore the "Bank SMS (Android)" / "رسائل البنك
  النصية (أندرويد)" section's wording to "Sharing is off unless you turn it on" / "المشاركة متوقفة
  ما لم تفعّلها", and "unless you turn on sharing" / "إلا إذا فعّلت المشاركة".
- `PRD.md`, `CODEBASE_SRS.md`, `CODEBASE_DOCUMENTATION.md` — restore "opt-in" wording for the shared
  SMS learning feature (`git log -p --follow -- PRD.md CODEBASE_SRS.md CODEBASE_DOCUMENTATION.md`
  around this file's addition shows the exact prior lines).

## Quick way to revert

```
git log --oneline --all -- SMS_SHARING_DEFAULT_ON_BETA.md   # find the commit(s) that added this
git revert <those commits>                                   # or hand-apply the list above
rm SMS_SHARING_DEFAULT_ON_BETA.md
```

Check `sms_sharing_consent` / `sms_training_samples` in Supabase after reverting: existing shares
stay (nobody un-opts just because the code changes), so decide separately whether to keep, wipe, or
ask again.
