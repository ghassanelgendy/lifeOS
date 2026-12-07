# Smarter categorization for lifeOS: findings and plan

All paths are relative to `/mnt/data/work/lifeOS-variety`. Nothing was modified. The wrong examples under A and B come from running `categorizeApp` and `getDefaultCategory` in memory with node, except where marked "by reading".

## A. Why screen-time categories are wrong

| Cause | Where | Examples |
|---|---|---|
| Substring regexes with no word boundaries | `supabase/functions/upload-screentime/index.ts:611-632` | `ide`: "Sideline", "Video Poker" become Development. `ai`: "Aida", "Trailer", "Paint" become Productivity. `drive`: "inDrive" becomes Cloud. `play`: "Google Play Store" becomes Gaming. `music`: `com.zhiliaoapp.musically` as a name becomes Entertainment |
| Tiny name-only map with wrong entries | same file `:451-603` (`instagram` at :494, `noon` at :549) | Instagram is Entertainment, Noon is Finance. Talabat, Uber, Careem, Anghami, Shahid, Duolingo, Zoom, Microsoft Teams, Threads, Tinder, PUBG MOBILE, Free Fire, Roblox, valU, Telda, Vodafone, Amazon, Jumia and Quran are all Uncategorized |
| Package id ignored on the server; only TikTok special-cased | `:437-441`, `:848-852`, `:974-978` | `process_path` holds the Android package, but `categorizeApp` never reads it |
| Package id never reaches the client (by reading) | `src/hooks/useScreentime.ts:38,57` do not select `process_path`; `:75,:176` call `effectiveCategory` without it | The TikTok package check in `screentimeCategory.ts` is dead code in the app |
| Android category never read; labels are localized (by reading) | `android/.../ScreenTimeSync.java` `label()` uses `getApplicationLabel`; `ScreenTimePayload.java` has no category | `ApplicationInfo.category` is unused. On an Arabic phone the name is Arabic, so the English map misses |
| Browser filter uses substrings (by reading) | `useScreentime.ts:30-33`, `:277-278`, `:402-403` (`'arc'`, `'opera'`) | Any app containing "arc" or "opera" (e.g. "Search", "Archero") is hidden from stats |
| Stored guess is final, no user fix | `src/lib/screentimeCategory.ts:4-7` | No override anywhere in `Screentime.web.tsx` or `.ios.tsx` |
| Fragmented buckets and labels | `upload-screentime:614` returns `Browsing`; `Screentime.web.tsx:222-227` and `.ios.tsx:233-238` do not merge it; `:246`/`:257` put every website in "Web domains"; `screentimeCategory.ts:8-11` uses one Arabic table for both `ar` and `ar-EG` | tiktok.com is not Social |

## B. Why money categories are wrong

1. **"in" substring marks expenses as income categories.** `_shared/smsParsing.ts:594-595` tests `/in|.../` against the merchant. "Virgin Megastore" and "Cooking Studio" card purchases get `other_income` while `type` stays `expense`. `:586` in `toSchemaCategory` has the same flaw.
2. **Unbounded merchant regexes, first match wins** (`:608-615`):

| Merchant | Result today |
|---|---|
| Uber Eats | transport |
| CAIRO METRO | food |
| TOWN GAS | transport |
| "Boltware" | transport |
| VALU | food |
| TALABAT, BreadFast, SEOUDI, EL EZABY, VEZEETA, elmenus | other_expense |
| AMAZON EG, JUMIA, shell, MOBIL, Udemy, CILANTRO, Smart Gym | other_expense |

3. **Learning from corrections is very likely silently broken.** `src/hooks/useFinance.ts:287-299` upserts with `onConflict: 'user_id,entity_pattern'`, but the only matching index is partial (`supabase/migrations/20260906171706_transaction_rules_user_rls.sql:29-31`). Postgres cannot infer a partial index without its predicate, and the returned `error` is never checked. I found no other unique index in the migrations. I could not run this against a database, so confirm on the live one.
4. **Corrections do not touch past rows.** The rule is an exact `^name$` (`useFinance.ts:291`), so another branch number misses. For SMS rows with no entity, `:284` builds a rule from the description, which `categorizeParsedTransaction` never matches (`smsParsing.ts:647`). It does work for `quick-expense`, which matches descriptions.
5. **Rule matching is OR, and ignores direction** (`smsParsing.ts:643-668`). A rule with bank and entity matches every message from that bank. A rule learned from an outgoing payment turns incoming money from the same party into an expense.
6. **The on-device model learns the defaults.** `src/lib/smsModel/history.ts:36` teaches stored `other_expense`/`ipn`. `learning.ts:110` records the unchanged category as a weight-3 correction on a direction-only edit. `androidSms/ingest.ts:157-161` lets the model override any non-rule result.

## C. Recommended design

One pure classifier per domain, in `supabase/functions/_shared/`, shared by Deno and the app. First hit wins.

| Layer | Apps (confidence) | Money (confidence) |
|---|---|---|
| 1 User override | settings map (1.0) | `transaction_rules` (1.0) |
| 2 Curated | package (0.98), name (0.95) | merchant brand (0.95) |
| 3 OS / source | Android category, on-device (0.8); stored or provided category (0.7) | on-device SMS model at 0.8 or more |
| 4 Heuristics | whole-word keywords (0.6) | whole-word keywords (0.6), then SMS type (0.5) |
| 5 Future model | optional `fallback` parameter, not wired | same |
| 6 Other | `Uncategorized`, shown as "Other" (0) | `other_expense` / `other_income` (0) |

Confidence below 0.7 shows a "Guess" chip. Any row can be tapped to fix it.

**Migrations: none required.** Screen-time fixes apply at read time, so past data is corrected without SQL. Overrides live in `user_app_settings.settings` (jsonb). Money past data changes only after the user confirms.

**Privacy.**
- The Android category stays on the phone, read through a bridge method. The trade-off is that web and desktop do not benefit from it.
- Overrides sync through the existing settings row. This is new user-authored content (app name or package plus category) in the user's own account.
- The `quick-expense` change reduces what goes to the AI provider.
- Decision for the owner: if one coarse new upload field (`os_category`) is acceptable, other devices could use the Android category too. It is not in this plan.

**Data sources.** Hand-write the lists. The optional source is OSM Name Suggestion Index, **BSD-3-Clause** (I checked its LICENSE.md); keep its notice if you vendor entries. Avoid raw OpenStreetMap extracts (ODbL 1.0, share-alike duties) and scraped Play Store datasets with unclear licenses.

## D. Tasks for the coding agent

Rules for every task:
- Touch only the listed files.
- `_shared` modules must have no I/O and import only sibling files with a `.ts` extension.
- No enums or parameter properties (`erasableSyntaxOnly`).
- Finish with `pnpm typecheck && pnpm lint && pnpm test`.
- Do not deploy and do not read `.env*`.

Order: T1, T2, T3 are money bug fixes and can ship first. T3 needs T2. T4 and T5 need T2/T3. T7 needs T6. T8 is independent. T9 needs T6. T10 needs T6-T8. T11 needs T9 and T10. T12 is independent of T2-T11. T13 is last.

### T1. Merchant knowledge module
New files: `supabase/functions/_shared/merchants.ts`, `src/lib/finance/merchants.test.ts`.

(Do T1 first, then the fixes below use it. T2 needs T1.)

```ts
export interface MerchantMatch { category: string; confidence: number; source: 'curated' | 'keyword'; brand?: string }
export function normalizeMerchant(entity: string): string
export function lookupMerchant(entity: string | null | undefined): MerchantMatch | null   // curated 0.95
export function keywordMerchant(entity: string | null | undefined): MerchantMatch | null  // 0.6
export function merchantRulePattern(entity: string): string | null
```

`normalizeMerchant`, in order:
1. NFKC and lowercase.
2. Remove Arabic diacritics and tatweel; map أ إ آ to ا, ة to ه, ى to ي.
3. Strip leading payment facilitators `^(paymob|fawry|geidea|kashier|paypal|sq)\s*\*\s*`.
4. Replace anything that is not a letter or digit (`/[^\p{L}\p{N}]+/gu`) with a space; trim.

Matching: pad with spaces and test `' ' + text + ' '` contains `' ' + alias + ' '`. Normalize aliases the same way. **The longest alias wins.** For Arabic tokens, also try with a leading `ال` removed. Never use bare substring matching.

Curated entries, as `[category, aliases]`:
- **food:** talabat, طلبات, elmenus, breadfast, instashop, mrsool, uber eats, didi food, noon food, carrefour, كارفور, spinneys, seoudi, سعودي ماركت, metro market, kazyon, كازيون, bim, hyperone, hyper one, gourmet egypt, mcdonalds, mcdonald s, ماكدونالدز, kfc, pizza hut, dominos, domino s, hardees, buffalo burger, cook door, starbucks, cilantro, costa coffee
- **transport:** uber, أوبر, careem, كريم, indrive, in drive, didi, swvl, cairo metro, مترو الانفاق, shell, mobil, totalenergies, total energies, wataniya, misr petroleum, chillout, adnoc
- **utilities:** vodafone, فودافون, orange, اورانج, etisalat, اتصالات, telecom egypt, المصرية للاتصالات, te data, town gas, taqa gas, petrotrade, بتروتريد
- **health:** el ezaby, elezaby, العزبي, seif pharmacies, misr pharmacies, vezeeta, فيزيتا, al borg, البرج, al mokhtabar, المختبر, cleopatra hospital, golds gym, gold s gym
- **shopping:** amazon, امازون, noon, نون, jumia, جوميا, b tech, 2b, raya, ikea, zara, h m, lc waikiki, defacto, town team, virgin megastore, sharaf dg
- **entertainment:** netflix, spotify, anghami, انغامي, shahid, شاهد, watch it, youtube, osn, playstation, steam, vox cinemas, apple com bill
- **education:** udemy, coursera

Do not list `we`, `fawry`, `valu` or `acceptmerchant`. They are too generic or are payment facilitators.

`كريم` is also a person's name. Give it and `shahid`/`شاهد` confidence 0.6 with source `keyword`, so a user's contact is never treated as a certain brand.

Keywords:
- food: restaurant, cafe, coffee, pizza, grill, kitchen, market, supermarket, hypermarket, grocery, bakery, مطعم, كافيه, قهوه, سوبر ماركت, سوبرماركت, مخبز, حلواني
- health: pharmacy, hospital, clinic, medical, lab, gym, صيدليه, مستشفي, عياده, معمل
- transport: petrol, fuel, gas station, parking, taxi, بنزينه, مواصلات
- education: school, university, academy, مدرسه, جامعه
- entertainment: cinema, games, سينما
- shopping: mall, store, shop, متجر

`merchantRulePattern`:
- Return null for an empty entity or `ATM`.
- Strip trailing branch numbers and a trailing `eg`, `egypt` or `oc`. If the stem is under 3 characters, keep the original.
- Escape each word, join with `[\s*#._-]*`, and return `^\s*<stem>(?:[\s#*._-]*\d+)*(?:\s+(?:eg|egypt|oc))?\s*$`.
- A pure phone number stays exact (`^<escaped>$`).

Tests: every row of table B returns the right category. Expected: Uber Eats food, CAIRO METRO transport, TOWN GAS utilities, "Boltware" null, VALU null, `FAWRY*TALABAT` food, "Virgin Megastore" shopping, `صيدلية العزبي` health. The pattern for `CARREFOUR 0123` matches `Carrefour 456` and not `Carrefour Pharmacy`.

### T2. Fix the SMS default categorizer
Files: `supabase/functions/_shared/smsParsing.ts`, `src/lib/finance/smsGuard.test.ts`.

- `getDefaultCategory(transactionType, entity, direction?: string): string`
  - `isIn = direction === 'In' || /\b(in|credit|credited|received|deposit|reversal|refund)\b|إضافة/i.test(type)`.
  - Delete the entity test.
  - Expense order: `atm|withdrawal|\bcash out\b` gives other_expense; `\b(fees?|charges?)\b|top-?up|recharge` gives utilities; `\bipn\b|transfer` gives ipn; then `lookupMerchant`, `keywordMerchant`, other_expense.
  - Replace the regexes at :608-615.
- Add `categorySource: 'rule'|'curated'|'keyword'|'type'|'default'` and `confidence: number` to `CategorizedTransaction`. Compute them through one helper that returns `{category, source, confidence}`; `getDefaultCategory` returns only its category. When an income or reversal override changes the category, set source `default`.
- Pass `parsed.direction` through.
- `toSchemaCategory`: add `\b` around `in`, `income`, `credit`.
- Rules:
  - All conditions that are set (`entity_pattern`, `bank`, `transaction_type`) must match (AND).
  - A rule with no condition never matches.
  - Skip a rule when `rule.type` contradicts a direction of `In` (income) or `Out` (expense). Reversal and Refund count as In.
  - This changes behavior for any hand-made multi-condition rule; tell the owner.

Tests: an expense never gets an income category; "Declined" and "Online Purchase" types are not read as incoming; a bank-plus-entity rule does not match another merchant; an expense rule is skipped for incoming money.

### T3. Make learning from corrections work
Files: `src/hooks/useFinance.ts` (`learnCategoryFromCorrection`, :275-303), new `src/lib/finance/learnRule.ts` and its test.

- `export function ruleKeyFor(tx: {entity?: string; description?: string; source?: string}): string | null`. Return the entity if present; else the description only when `source === 'api'`; else null.
- Use `merchantRulePattern(key)`.
- Replace the upsert: select `id` where `user_id` and `entity_pattern` equal, `limit(1)`; update that id, or insert.
- Check every `error` and throw inside the existing try. Return `Promise<{pattern: string} | null>`.
- Never block or fail the transaction update.
- Old exact `^name$` rules stay valid.

Tests with a mocked client: inserts the first time, updates the second, does nothing for `ATM` or an SMS row without entity.

### T4. SMS import ordering and learning hygiene
Files: `src/lib/androidSms/ingest.ts`, `src/lib/smsModel/history.ts`, `src/lib/smsModel/learning.ts`, and their tests.

- ingest: use the learned category only when `categorySource` is not `rule` or `curated`, it is not `other_expense`/`other_income`, and it fits income/expense.
- history: set `category: undefined` for `other_expense`, `other_income`, `ipn`. Apply the same filter to `history` inside `learnedExamples`, because phones have already saved it. Do not filter explicit corrections.
- `recordSmsCorrection`: set the category only if `change.category !== undefined && change.category !== before.category`; otherwise keep the previous correction's category.

### T5. Quick expense uses merchant knowledge before AI
File: `supabase/functions/quick-expense/index.ts`, after the learned-rules block near :464-480.

If there is no explicit category and no rule, and `lookupMerchant(description)?.confidence >= 0.9` with an expense category, use it and skip the background AI call. Manual redeploy by the owner (also `process-sms` for T1/T2).

### T6. App classifier module
New files: `supabase/functions/_shared/appCategories.ts`, `src/lib/appCategories.test.ts`.

```ts
export const APP_CATEGORIES = ['Social','Communication','Entertainment','Productivity','Development','Utilities','Media','Finance','Health','System','Cloud','Navigation','Gaming','Web Browsing','Shopping','Food','Education','Religion','News','Uncategorized'] as const;
export type AppCategory = (typeof APP_CATEGORIES)[number];
export type AppCategorySource = 'override'|'curated'|'os'|'stored'|'keyword'|'none';
export interface AppInput { appName: string; processPath?: string|null; platform?: string|null; storedCategory?: string|null; osCategory?: string|null }
export interface AppClassification { category: string; confidence: number; source: AppCategorySource }
export function normalizeAppName(s: string): string   // as normalizeMerchant, without facilitators; drop .exe/.app
export function appKeys(i: AppInput): string[]        // ['pkg:com.x'?, 'name:x']
export function classifyApp(i: AppInput, overrides?: Record<string,string>, fallback?: (i: AppInput) => AppClassification|null): AppClassification
export function categoryForDomain(domain: string): string | null
```

A package key exists only when `processPath` matches `^[a-zA-Z]\w*(\.\w+)+$`, contains no slash or backslash, does not end in `.exe`, and platform is `android` or unknown.

Order: override (pkg key, then name key); curated package; curated name; `osCategory`; `storedCategory`; keyword; fallback; Uncategorized.

`osCategory` strings: game to Gaming, audio and video to Entertainment, image to Media, social to Social, news to News, maps to Navigation, productivity to Productivity, accessibility to Utilities.

`storedCategory` handling:
- Canonicalize `Browsing`/`WebBrowsing` to `Web Browsing`.
- Ignore empty and `Uncategorized`.
- **Ignore it if it equals `legacyGuess(appName)`.** `legacyGuess` is a copy of only the regex chain at `upload-screentime/index.ts:611-632` (with `Browsing` canonicalized). This discards old bad guesses without SQL.
- Keep unknown custom strings.

Curated packages. These ids are the ones I am reasonably sure of; verify against the user's own `process_path` values or `adb shell pm list packages`.
- Social: com.zhiliaoapp.musically, com.zhiliaoapp.musically.go, com.ss.android.ugc.trill, com.instagram.android, com.instagram.barcelona, com.facebook.katana, com.facebook.lite, com.snapchat.android, com.twitter.android, com.reddit.frontpage, com.linkedin.android, com.pinterest
- Communication: com.whatsapp, com.whatsapp.w4b, com.facebook.orca, org.telegram.messenger, org.thoughtcrime.securesms, com.discord, com.google.android.apps.messaging, com.google.android.dialer, com.google.android.gm, com.microsoft.office.outlook, com.microsoft.teams, us.zoom.videomeetings
- Entertainment: com.google.android.youtube, com.google.android.apps.youtube.music, com.netflix.mediaclient, com.spotify.music, com.anghami, tv.twitch.android.app
- Navigation: com.google.android.apps.maps, com.waze, com.ubercab, com.careem.acma, sinet.startup.inDriver
- Food: com.talabat
- Shopping: com.amazon.mShop.android.shopping, com.noon.buyerapp, com.jumia.android
- Finance: com.egyptianbanks.instapay
- Education: com.duolingo
- Media: com.google.android.apps.photos, com.canva.editor, com.lemon.lvoverseas
- Cloud: com.google.android.apps.docs
- Productivity: com.openai.chatgpt, com.anthropic.claude, notion.id
- Gaming: com.tencent.ig, com.dts.freefireth, com.supercell.clashofclans, com.king.candycrushsaga, com.roblox.client
- Web Browsing: com.android.chrome
- System: com.android.vending, com.android.settings

**Do not invent other package ids** (Fawry, valU, Telda, Thndr, bank apps, Shahid and so on). Cover those by name.

Curated names: move the whole map at `upload-screentime:451-603`, with these changes: instagram to Social, noon to Shopping, tiktok and tiktok lite to Social. Add:
- Social: threads, bereal, tinder, facebook lite, تيك توك, فيسبوك, انستجرام, سناب شات
- Communication: messenger, zoom, microsoft teams, gmail, واتساب, تيليجرام, الهاتف, الرسائل
- Entertainment: twitch, anghami, shahid, watch it, يوتيوب
- Navigation: uber, careem, indrive, didi, swvl, الخرائط
- Food: talabat, elmenus, breadfast, طلبات
- Shopping: amazon, jumia, olx, shein, temu
- Finance: fawry, valu, telda, instapay, myfawry, thndr, ana vodafone cash
- Utilities: ana vodafone, my orange, my etisalat, my we
- Education: duolingo, udemy, coursera
- Religion: quran, القران الكريم, muslim pro
- Gaming: pubg mobile, free fire, roblox, candy crush saga, chess com
- System: google play store, play store, الاعدادات
- Media: camera, gallery, الكاميرا
- Productivity: notion, claude

Keywords (whole tokens only): game/games/العاب to Gaming; bank/banking/wallet/pay/بنك to Finance; browser/متصفح to Web Browsing; mail/email to Communication; quran/azkar/athan/prayer/قران/اذكار to Religion; pharmacy/clinic/fitness/gym to Health; camera/photos/gallery to Media; music to Entertainment; vpn/calculator to Utilities; launcher/keyboard to System. For packages, a segment equal to `game` or `games` is Gaming, and a remaining `com.android.` prefix is System (0.5).

Domains (exact host or subdomain): tiktok.com, instagram.com, facebook.com, x.com, twitter.com, reddit.com, linkedin.com to Social; youtube.com, netflix.com, twitch.tv to Entertainment; web.whatsapp.com, mail.google.com to Communication; github.com to Development; amazon.eg, noon.com, jumia.com.eg to Shopping.

Tests: every example in table A; the localized name `تيك توك`; a package beats a localized name; override beats curated; stored `Development` for "Sideline" is discarded; custom stored `Work` is kept.

### T7. Edge function uses the classifier
File: `supabase/functions/upload-screentime/index.ts`.

- Delete `TIKTOK_IDS`, `isTikTokApp`, `categorizeApp`.
- At both call sites: `classifyApp({appName, processPath, platform, storedCategory: providedCategory}).category`.
- Keep the `firstString(item, [...])` calls as they are; `src/lib/androidScreenTimePayload.test.ts` parses them.
- Manual redeploy.

### T8. Android category stays on the device
Files: `android/.../ScreenTimePayload.java`, `LifeOSAndroidBridgePlugin.java`, `ScreenTimePayloadTest.java`, the bridge TS interface in `src/lib/androidNativeSession.ts`, new `src/hooks/useAndroidAppCategories.ts`.

- Pure helper `static String osCategoryName(int c)`: 0 game, 1 audio, 2 video, 3 image, 4 social, 5 news, 6 maps, 7 productivity, 8 accessibility, anything else null.
- `@PluginMethod getAppCategories` takes `{packages: string[]}` and returns `{categories: {[pkg]: string}}`.
  - API 26 and up: `info.category`.
  - Older (minSdk is 24): `(info.flags & ApplicationInfo.FLAG_IS_GAME) != 0` gives `game`.
  - Skip `NameNotFoundException` and null results.
  - The existing `<queries>` launcher entry already gives visibility.
- Hook: `useAndroidAppCategories(packages: string[]): Record<string,string>`. Return `{}` off Android, in demo mode, or when an old APK rejects. Cache in localStorage. Return a stable object.
- Do **not** change the upload payload.

### T9. Overrides and labels
Files: `src/stores/useUIStore.ts`, `src/lib/userAppSettings.ts`, `src/lib/screentimeCategory.ts` and its test.

- Add `appCategoryOverrides: Record<string,string>` (default `{}`) and `setAppCategoryOverride(keys: string[], value: string|null)`. Use `withEntry` per key. Add it to `PersistedUiSlice`, `getPersistedUiSlice`, and to `parsePersistedUiFromRemote` (string values only), following `financeTransferOverrides`.
- Keep `effectiveCategory` as a thin wrapper over `classifyApp`.
- `categoryLabel(c, lang)`: English `Uncategorized` displays as `Other`; unknown strings pass through.

| Value | ar | ar-EG |
|---|---|---|
| Social | تواصل اجتماعي | سوشيال ميديا |
| Communication | مراسلة | مكالمات ورسايل |
| Entertainment | ترفيه | ترفيه |
| Productivity | إنتاجية | شغل وإنتاجية |
| Development | برمجة | برمجة |
| Utilities | أدوات | أدوات |
| Media | صور وفيديو | صور وفيديو |
| Finance | مالية | فلوس وبنوك |
| Health | الصحة | صحة ورياضة |
| System | النظام | السيستم |
| Cloud | تخزين سحابي | تخزين أونلاين |
| Navigation | خرائط وتنقّل | خرايط ومواصلات |
| Gaming | ألعاب | ألعاب |
| Web Browsing, Browsing | تصفّح الويب | تصفّح النت |
| Web domains | مواقع | مواقع |
| Shopping | تسوّق | شوبينج |
| Food | طعام وتوصيل | أكل ودليفري |
| Education | تعليم | تعليم |
| Religion | ديني | ديني |
| News | أخبار | أخبار |
| Uncategorized | أخرى | حاجات تانية |

### T10. Hook wiring
Files: `src/hooks/useScreentime.ts`, `src/types/schema.ts` (add optional `category_confidence?: number; category_source?: string`).

- Add `process_path` to both app selects (a small egress increase; add no new requests).
- Return and IDB-save **raw** rows. Classify in React Query `select` (or `useMemo`) with the overrides and the Android map, so an override applies instantly with no refetch. Remove the calls at :75 and :176.
- Replace the three substring browser checks with one `isBrowserApp(stat)`: normalized name in `{safari, chrome, google chrome, msedge, microsoft edge, firefox, opera, brave, arc, browser, samsung internet}`, or package `com.android.chrome`. Filtering must not depend on the user's override.
- Check that `useTodayScreentime`, `WeeklyPlanner` and `Chat` still receive classified rows.

### T11. "Wrong? Fix it" UI for apps
Files: new `src/components/screentime/CategoryPickerModal.tsx` and test, `Screentime.web.tsx` (Android reuses it), `Screentime.ios.tsx`, new `src/lib/i18n/phrases/categorize.json`.

- Props: `{app: {app_name; process_path?; platform; category; category_source?} | null; onClose(): void}`. Use `ui/Modal`.
- Show the source line, a grid of `APP_CATEGORIES` (labels wrapped in `data-no-translate`), and "Reset to automatic".
- Selecting saves under all `appKeys`, plus the `pkg:` keys of other rows with the same name.
- In both routes: carry `process_path`, source and confidence through `aggregatedApps`; make each row a button; show "Guess" when confidence is below 0.7; add a "Needs review" filter for `Uncategorized`.
- Websites: bucket by `categoryForDomain(domain) ?? 'Web domains'` at web :246 and iOS :257.
- Check RTL, long app names, and privacy mode.

`categorize.json` format is `{"English": ["ar", "ar-EG"]}`:

```json
{
 "Wrong category? Fix it": ["تصنيف خاطئ؟ صحّحه", "التصنيف غلط؟ صلّحه"],
 "Change category": ["تغيير التصنيف", "غيّر التصنيف"],
 "Reset to automatic": ["العودة إلى التصنيف التلقائي", "رجّعه للتلقائي"],
 "Applies to all past and future days": ["يُطبَّق على كل الأيام السابقة والقادمة", "هيتطبّق على اللي فات واللي جاي"],
 "Guess": ["تخمين", "تخمين"],
 "Needs review": ["يحتاج إلى مراجعة", "محتاج مراجعة"],
 "Chosen by you": ["من اختيارك", "إنت اللي اخترته"],
 "Recognised app": ["تطبيق معروف", "أبلكيشن معروف"],
 "From Android": ["حسب أندرويد", "من أندرويد"],
 "From your tracker": ["من أداة التتبع", "من برنامج التتبع"],
 "Guessed from the name": ["تخمين من الاسم", "متخمّن من الاسم"],
 "Not recognised": ["غير معروف", "مش متعرّف عليه"],
 "Apply to {0} past transactions from this merchant?": ["هل تريد تطبيقه على {0} من المعاملات السابقة لهذا التاجر؟", "تطبّقه على {0} معاملة قديمة من نفس المكان؟"],
 "Only this one": ["هذه فقط", "دي بس"],
 "Apply to all": ["تطبيق على الكل", "طبّقه على الكل"],
 "Suggested categories": ["تصنيفات مقترحة", "اقتراحات تصنيف"],
 "Apply selected": ["تطبيق المحدد", "طبّق المختار"],
 "Could not remember this choice": ["تعذّر حفظ هذا الاختيار", "معرفناش نحفظ الاختيار ده"]
}
```
If a key already exists elsewhere in the dictionaries, do not duplicate it.

### T12. Money: apply to past and review suggestions
Files: new `src/lib/finance/recategorize.ts` and test, `useFinance.ts`, new `src/components/finance/CategorySuggestions.tsx`, `Finance.web.tsx`, `Finance.ios.tsx`, `categorize.json` (create it with the money strings if T11 has not run). Needs T1-T3.

- `matchingPast(txs, pattern, type, category): string[]`: ids with an entity (or, for `source === 'api'`, a description) matching the pattern, the same type, and a different category.
- `suggestRecategorizations(txs, rules): {id; from; to; confidence}[]`:
  - Candidates are `other_expense`, `other_income`, or an expense carrying an income category (bug B1).
  - Suggest from rules, then `lookupMerchant`. An income-category expense with no match goes to `other_expense`.
  - Never suggest for income rows from merchant knowledge.
- After an edit changes the category, if matches exist, ask with `ConfirmSheet` ("Apply to all" / "Only this one").
- Updates: `.update({category}).in('id', chunkOf100).eq('user_id', uid)`. Invalidate the transactions and analytics queries.
- Fetch candidate history with the 1000-row pagination pattern if the cached list is limited.
- Disable when offline.
- Bulk updates must **not** call `recordSmsCorrection` or queue SMS sharing samples.
- Suggestions are preview only, with checkboxes. Nothing is rewritten without a tap.
- Show a "Guess" chip only on `other_expense` rows or rows with a pending suggestion.
- On a rule save failure, toast "Could not remember this choice".

### T13. Docs
Update `PRD.md` (around :200-203 and :229), `CODEBASE_SRS.md` and `CODEBASE_DOCUMENTATION.md`, as `.agents/AGENTS.md` requires. Check whether the privacy text in `src/lib/legal.ts` needs to mention synced category choices.

## E. Final checks and risks

- Run `pnpm typecheck`, `pnpm lint`, `pnpm test`, and for T8 `cd android && ./gradlew testDebugUnitTest`.
- Manual check: TikTok and Instagram show under Social on old dates; an override changes past charts immediately; correcting "Carrefour 12" affects "Carrefour 40".
- Settings sync is last-write-wins for the whole blob, so two devices editing overrides at once can lose one.
- Name keys are shared across platforms by design. Two different apps with the same name share an override.
- The edge functions need a manual redeploy. The app-side fixes work before that.

### Critical Files for Implementation
- /mnt/data/work/lifeOS-variety/supabase/functions/_shared/smsParsing.ts
- /mnt/data/work/lifeOS-variety/supabase/functions/upload-screentime/index.ts
- /mnt/data/work/lifeOS-variety/src/hooks/useScreentime.ts
- /mnt/data/work/lifeOS-variety/src/hooks/useFinance.ts
- /mnt/data/work/lifeOS-variety/src/lib/screentimeCategory.ts

Note on task order: T1 (the merchant module) comes first. T2 and T3 both depend on it.
---
# v2 (binding; replaces anything above that conflicts). Fresh review: approve with required changes.
Details and evidence: REVIEW-B5-3.md. Work in /mnt/data/work/lifeOS-cat-b5.
1. An `appName` that is a package id is looked up in curated packages. TikTok tests: names, Arabic name, packages, domain.
2. App keywords include the old regex vocabulary as whole tokens (code, studio, terminal, git, chrome, edge, notes,
   messenger, player, steam ...; never ai, ide, play). Distinctive curated names also match as token prefixes.
3. The server never applies the legacy discard to a tracker-provided category; with none provided it stores only
   curated results, else Uncategorized.
4. Ambiguous brands (noon, raya, shell, mobil, orange, h m, نون, البرج, careem, uber ...) never win from anywhere in
   a string at 0.95. Add "careem food". Between keywords use category priority, not alias length.
5. Merchant matching splits letters from digits, handles KFCMAADI/UBERTRIP/plurals, keeps old keywords (dining, food,
   doctor, course, mwaslat, transport, bolt), adds metro and gourmet.
6. Rule patterns are exact for generic or person stems ("User N", "Gate N", "Cash N"), never strip digit runs of 7+,
   and are never made from "Quick expense".
7. quick-expense ignores income rules and rules with bank/type conditions. Release order: redeploy process-sms and
   quick-expense before shipping the client that saves rules.
8. quick-expense skips AI only when the whole description is a brand alias (plus digits).
9. Parsed direction is authoritative; equal-priority rules ordered by updated_at; the model never overrides a
   reversal or refund.
10. Apply-to-past preselects only other_expense/other_income, shows a preview, has Undo, skips transfers and
    "Quick expense", reports partial failure, fetches minimal columns (never raw_sms).
11. One shared whole-token browser matcher used everywhere.
12. Override maps are merged, not replaced, when remote settings load.
13. Spell out .exe stripping before package detection; legacyGuess is a literal copy.
14. Add on-device suggestions from the user's own labels: a token seen on 2+ labelled merchants/apps with >=80%
    agreement gives a 0.65 "Guess" (preview only for money). No migration, nothing leaves the device.
Not included without the owner's decision: any AI/cloud suggestion, uploading the Android category.
