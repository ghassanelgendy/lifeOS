# Backlog (status: todo / doing / done / blocked)
| id | task | status |
|---|---|---|
| T00 | Design + Goldfish review (2 reviewers; v2 addendum) | done |
| T01 | muscles.ts, alternativesFor, catalog filter fix | done |
| T02 | Alternatives UI + day-swap store | done |
| T03 | USDA food list + build script + foodDb.json | done |
| T04 | Meal templates + mealGen engine | done |
| T05 | day_meals migration (file only), hooks, overlay, grocery | done |
| T06 | Meal swap UI | done |
| T07 | i18n + product docs | done |
| T08 | Independent verification + browser check, then fixes | done |
| T09 | Fix verifier findings (B2, S1-S5, nits); B1+B3 fixed by supervisor | done |

## Batch 3 (user, 2026-12-04), branch fix/batch3-ui-i18n-sms
| id | item | status |
|---|---|---|
| B3-1 | Screentime: Arabic category label "وقت الترفيه والخروجات" is wrong; should be "ترفيه"; TikTok must not count as entertainment | triage |
| B3-2 | Graphs: overlapping text, text colour too close to background (incl. "time by category"), same on cards (focus module) | triage |
| B3-3 | Text overflowing buttons (demo, "ابدأ جولة سريعة ٣٠ ث") | triage |
| B3-4 | About half the site is English only; RTL missing in most of it | triage |
| B3-5 | Declined/reversed bank SMS (e.g. "مرفوضة", reversed text) still counted; needs guardrails | triage |
| B3-6 | SMS handling should self-improve from other users' training: backend and on-device model | triage |

## Batch 4 (user, 2026-12-04)
| id | item | status |
|---|---|---|
| B4-1 | "I'm not going today": the missed workout moves to tomorrow and the whole cycle, rest days included, slides one day (user chose both) | done |
| B5 | Android Focus card text overlapping / leaving the card / spilling out of buttons at large text sizes (reproduced and fixed, branch b5/focus) | done |
| B4-2 | Hijri dates on the Calendar (requested via the resumed audit agent, built there, merged here) | done |

## Batch 5 (user, 2026-12-04)
| id | item | status |
|---|---|---|
| B5-1 | Focus card on Android: the text itself is broken (colour does not matter) | reproducing |
| B5-2 | SMS reader should be a real quantized on-device AI model that reads unseen bank formats: study, report, then build | studying |
| B5-3 | Much smarter categorisation (apps and money); TikTok stays in Social | designing |

## Batch 6 (user, 2026-12-05)
| id | item | status |
|---|---|---|
| B6-1 | Health plan (gym, meals, other biometrics) appears natively as habits or tasks when the user wants: scheduled from the plan, with notifications, shown in Habits and Calendar | designing |
| B6-2 | Better Android and iOS user experience | to audit |

## Next release (user, 2026-12-11)
| id | item | status |
|---|---|---|
| B7-1 | InstaPay fees are counted on IN and OUT transactions; they must apply to OUT only. Note: `computeFee` in `src/lib/finance/fees.ts` (3.6.0) already returns 0 for `direction = 'In'`, so reproduce first (need the screen or transaction where it shows) | todo |
