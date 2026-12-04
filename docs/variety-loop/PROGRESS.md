# Progress (resume from here)
- Worktree /mnt/data/work/lifeOS-variety, branch feat/nutrition-exercise-variety (from main 51f9f5e). Not pushed.
- Toolchain: `source /mnt/data/toolchain/env.sh`; use `corepack pnpm -s typecheck|lint|test|build`.
- Implementer: `agy -p "<brief>" --model gemini-4-neon-high --mode accept-edits --sandbox --add-dir <worktree>`;
  briefs in tasks/. Supervisor (Claude) runs checks, reviews the diff and commits.

## State 2026-12-04
Enhancements 1 (nutrition variety/swap) and 2 (exercise alternatives) are implemented, verified twice
(code review + browser with fake backend) and committed. 577/577 tests, typecheck and lint clean.
Waiting on the user: APPROVALS.md A1 (migration), merge/push decision, more bugs/enhancements.

## Known limits (not fixed)
- MealForm edits and food edits still rewrite past totals.
- Arabic: nameAr unused; swap modal title, "N alternatives", muscle options stay English.
- Whey, coffee, garlic, tomato paste, mixed salad cannot be food-swapped; unmapped foods get no allergen warning.
- Privacy mode does not blur the swap modal; isOnline() is not reactive.
- Not tested on real Supabase/RLS, iOS, Android or desktop builds.
