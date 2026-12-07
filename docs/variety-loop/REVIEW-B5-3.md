# Review of DESIGN-B5-3 (smarter categorization)

## Verdict: APPROVE WITH REQUIRED CHANGES

The diagnosis is sound. As written, the plan would break an existing test (including the TikTok requirement), lose many correct app categories, activate dangerous money rules, and is not much smarter for anything outside the lists.

Method: read the code; ran B3 on PGlite (Postgres on WASM, local only); prototyped the T1/T6 lists, matching and keyword rules from the doc in /mnt/data/work/cat-review/proto/ (an approximation of the spec, not a final implementation). I did not run the repo's test suite (no node_modules; repo not edited). Test impacts below are from the prototype or by reading. Android/Java not checked beyond a grep.

## Claims checked

- B3 CONFIRMED on PGlite: with the migration's partial index, `ON CONFLICT (user_id, entity_pattern) DO UPDATE` fails with 42P10; adding `WHERE entity_pattern IS NOT NULL` succeeds. supabase-js/PostgREST `onConflict` sends no predicate, and `useFinance.ts:287` ignores `error`. No other unique index in the migrations. The live DB was not checked. Implication: probably no learned rule has ever been saved.
- B1 CONFIRMED by running `getDefaultCategory`: "VIRGIN MEGASTORE", "Dominos Pizza", "DR H M CLINIC" give other_income.
- B2 table (Uber Eats, CAIRO METRO, TOWN GAS, Boltware, VALU) CONFIRMED.
- B5, B6, A (instagram=Entertainment, noon=Finance, substring regexes, process_path not selected, substring browser filter) CONFIRMED by reading.

## Required changes

1. **Package id given as app name (breaks existing test and TikTok).** `screentimeCategory.test.ts:10-12` calls `effectiveCategory('com.zhiliaoapp.musically','Entertainment')`. Under T6 there is no curated *name* for it, and stored `Entertainment` either equals `legacyGuess` (musically, musically.go: discarded, becomes Uncategorized) or survives (trill). All three fail. Fix: if `appName` matches the package regex, also look it up in curated packages. Add TikTok cases: name, "TikTok Lite", "تيك توك", the 3 ids as name and as processPath, domain tiktok.com; all Social even with stored Entertainment.

2. **Legacy-guess discard + tiny keyword list is a big regression.** In the prototype, 25 of 71 app names went from categorised to Uncategorized (a few were wrong before, e.g. Prime Video=Development, but most were right): Google Chrome, Microsoft Edge, Mozilla Firefox, Android Studio, Visual Studio, Windows Terminal, IntelliJ, Xcode, Git Bash, GitHub, Samsung Notes, Sticky Notes, VLC, MX Player, Telegram Desktop, WhatsApp Beta, Google Messages, Facebook Messenger, Signal Private Messenger, Steam Client, Samsung Health, Control Panel, HERE WeGo Maps. Fix:
   - keyword layer = the old regex vocabulary rewritten as whole tokens: code, studio, terminal, powershell, git, github, bash, xcode, intellij, chrome, firefox, edge, safari, brave, opera, "samsung internet", notes, word, excel, messenger, messages, whatsapp, telegram, signal, chat, maps, navigation, player, vlc, video, steam, epic, health, workout, drive, onedrive, dropbox, settings, "control panel". Never `ai`, `ide`, `play`, `post`, `host`.
   - match a multi-word or distinctive curated name as a whole-token prefix ("whatsapp beta", "telegram desktop"), not only exact.
   - add test: this corpus must not become Uncategorized.

3. **T7 must not destroy tracker categories on the server.** `classifyApp({storedCategory: providedCategory})` applies the legacy discard at write time, so a tracker-provided "Development" for "Android Studio" is overwritten with Uncategorized, permanently. It also stores keyword guesses that the client later shows as "From your tracker" at 0.7, hiding the Guess chip. Fix: server keeps `providedCategory` unchanged unless override-free curated package/name matches; if nothing was provided, store only curated results, else `Uncategorized`. The client does the rest at read time.

4. **Merchant matching: curated brand anywhere at 0.95 is wrong too often.** Prototype: "AFTER NOON CAFE" shopping, "Raya Restaurant" shopping, "DR H M CLINIC" shopping, "SEA SHELL RESTAURANT" transport, "Careem Food" transport, "Cairo University Hospital" education (longest keyword wins), by the same logic "Orange juice" utilities, "كافيه البرج" health. Fix:
   - ambiguous aliases (noon, raya, shell, mobil, orange, اورانج, h m, نون, البرج, المختبر, didi, bim, careem/كريم, uber) get 0.95 only when the alias starts the string and no conflicting category keyword is present; otherwise the keyword wins or 0.6. Add `careem food` to food; `orange` should be "orange egypt"/exact.
   - keyword priority when several hit: health > food > education > transport > entertainment > shopping, not alias length.
   - add all examples above as tests.

5. **Merchant regressions for real POS strings.** Old code got these, new gets null: "CARREFOUR0123", "KFCMAADI", "UBERTRIP", "MCDONALDS123", "METRO", "Gourmet", "Abou Tarek Restaurants", "FOODCOURT", "SUPERMARKETELNOUR", "Mwaslat Misr", "Bolt", "19011 Pharmacies". Fix: in `normalizeMerchant` split letter/digit boundaries; allow prefix match for distinctive aliases of 5+ chars (carrefour, mcdonald, talabat) and kfc/uber with a small suffix list; add plurals (restaurants, pharmacies, foods, markets); restore keywords dining, food, doctor, dental, course, mwaslat, mobility, transport, bolt (whole word), تعليم; add metro (after "cairo metro"), gourmet.

6. **`merchantRulePattern` over-generalizes.** Verified: "User 1234" (the QNB IPN-in entity, `smsParsing.ts`) becomes `^\s*User…`, matching every "User N"; "Gate 3", "Cash 100", "Order #4411" likewise; "Quick expense" is a valid key. Fix: return an exact `^…$` pattern when the stem is a generic word (user, card, account, acc, order, cash, gate, branch, pos, ref, transfer, payment), or for person/IPN entities; return null for "Quick expense"; never strip a digit run of 7+ (phone/account). Tests for each. `matchingPast` must use the same exclusions.

7. **Release order: fixing B3 switches learned rules on for the first time.** Old `process-sms` (deployed until the owner redeploys) and old APKs use OR matching and ignore direction, so a rule learned from an outgoing payment would turn incoming money from that party into an expense. `quick-expense` (:464-480) ignores `rule.type`, `bank` and `transaction_type`. Fix: state that `process-sms` and `quick-expense` are redeployed BEFORE the T3 client ships (old APKs remain a stated risk, or T3 skips learning for transfer/IPN rows); T5 must also edit the rule loop: expense rules only, and skip rules that have a bank or transaction_type condition.

8. **T5 free text is not a merchant name.** `lookupMerchant(description)` on "lunch at noon", "orange juice", "gift for Raya" would skip AI with a wrong answer. Fix: skip AI only if the whole normalized description equals a curated alias (optionally plus digits).

9. **T2 details.** Direction must be authoritative: `isIn = direction==='In' || (direction!=='Out' && regex(type))` (else any future "Credit Card …" type with Out is read as income). The AND change is correct and existing tests pass by reading (ingest.test:180, smsGuard.test:141); I found no seeded multi-condition rules in the repo. Tell the owner to check live rows with bank/transaction_type set. Add a secondary rule order (`updated_at desc`) so equal-priority learned rules are deterministic. T4: never let the model override a reversal/refund category.

10. **T12 money safety.** "Apply to all" overwrites rows the user may have set by hand and has no undo. Fix: preselect only other_expense/other_income rows; other categories listed unchecked; show merchant, date, amount, old and new category; toast with Undo that restores the saved previous categories; report partial chunk failure; skip transfer rows (`transaction_type` transfer/IPN, category ipn) and "Quick expense". History fetch selects only `id,entity,description,source,type,category,date,amount,transaction_type` (never raw_sms), only when the sheet opens. Note `useTransactionsQuery` has no pagination, so it silently caps at about 1000 rows.

11. **Browser filter (T10) regresses and misses files.** An exact-name list stops filtering "Brave Browser", "Mozilla Firefox", "Opera Mini", "Samsung Internet Browser", "Google Chrome Beta", causing double counting with website time. Use whole-token matching (browser, chrome, firefox, safari, opera, brave, msedge, "microsoft edge", "samsung internet", exact "arc") plus known browser packages. `Screentime.web.tsx:31-36` and `Screentime.ios.tsx:33-38` have their own substring copies: put one shared function in `appCategories.ts` and use it in all places.

12. **Overrides can be wiped.** `useUserAppSettingsSync` upserts the whole `settings` blob from `getPersistedUiSlice`; any not-yet-updated client (old APK, iOS, desktop) saving a setting deletes `appCategoryOverrides`. This is worse than the stated two-device race. At minimum state it in section E; better, on load merge local and remote override maps, or have all clients update first.

13. **Paths.** The doc says paths are relative to `/mnt/data/work/lifeOS-variety` (also in "Critical Files"). The repo under review is `/mnt/data/work/lifeOS-cat-b5`. Replace, or a weak agent edits the wrong tree. T6 must also say: strip `.exe`/`.app` before punctuation is replaced; `legacyGuess` copies the regex chain only; paste a literal name-to-category table instead of "move the map with changes".

## Is it smarter for apps and merchants not in a list?

Barely. Unknown apps get the Android category (that phone only) or about 20 words; web/desktop get less than today. Unknown merchants get about 30 words, then other_expense. Corrections only help the exact same item.

Smallest improvement, in order:

14. **Required: items 2 and 5** (broad whole-token vocabulary and real POS string handling), so unlisted items are at least no worse.
15. **Required (small): learn from the user's own labels.** Pure `suggestFromHistory(name, labelled)`: for tokens (length 3+, minus a stop list: egypt, store, branch, city, mall, user) taken from the user's rules and non-default expense categories (apps: from overrides), suggest a category when a token has 2+ distinct merchants/apps and at least 80% agreement. Confidence 0.65 (Guess chip), money as preview suggestions only. On device, no new egress, no migration; plugs into the `fallback` parameter and T12.
16. **Recommended, owner decision: opt-in "Suggest with AI"** in Needs review, using the existing client AI helper (`src/lib/ai.ts` / `aiFallback.ts`): send only unknown app names/package ids or card-purchase merchant names (no amounts, dates, IPN/transfer parties, phone numbers, process paths), one batch, results shown for confirmation and saved as overrides/rules so each item is asked once. Without this or `os_category` upload, new unknown brands will stay "Other".

## Privacy and egress notes

- Android category staying local and no SMS body upload: fine. Overrides in the settings row: fine; mention in legal text.
- Adding `process_path` to both app selects: Windows paths are long, and Chat pulls 90 days. Acceptable but measure; it is already stored server-side. I saw Chat put only totals into the AI context, so no path leak there. Keep it that way.
