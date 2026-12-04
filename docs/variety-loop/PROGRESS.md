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
- Fixed on fix/meal-followups: history on hand/food edits (needs APPROVALS.md A2), Arabic gaps in swap and
  alternatives screens, swaps for whey/coffee/garlic/tomato paste/salad, name-based allergen warnings, privacy blur.
- Arabic food names and new phrases still need a native check. Exercise names stay English.
- Deleting a meal still removes its ticks. Allergens of unmatched foods are guessed from the name only.
- isOnline() is not reactive.
- Not tested on real Supabase/RLS, iOS, Android or desktop builds.
