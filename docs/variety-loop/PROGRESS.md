# Progress (resume from here)
- Worktree /mnt/data/work/lifeOS-variety, branch feat/nutrition-exercise-variety (from main 51f9f5e). No push.
- Toolchain: `source /mnt/data/toolchain/env.sh`; use `corepack pnpm -s typecheck|lint|test`.
- Baseline 2026-12-04: typecheck 0 errors, lint 0 errors (6 warnings), tests 524/524.
- Implementer: `agy -p "<brief>" --model gemini-4-neon-high --mode accept-edits --sandbox --add-dir <worktree>`;
  briefs in tasks/. Supervisor (Claude) runs checks, reviews the diff and commits.
- USDA SR Legacy zip: https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_json_2018-04.zip
