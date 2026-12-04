# Nutrition variety and exercise alternatives: design

## Requests (user's words)
1. "for nutrition ai need more variants, more variety, option to swap and to do a new meal for me with same calories"
2. "for exercises as well I need a lot more exercises targeting same muscles being targeted"

("ai" is read as a typo for "I". Meal generation is deterministic and offline; no LLM call.)

## Findings in the current code
- `src/data/exerciseDb.json` already holds 876 exercises (yuhonas/free-exercise-db, Unlicense).
- Today swap (`components/health/WorkoutSection.tsx`) and `SlotForm` (`ExercisePlan.tsx`) list only the
  user's saved exercises.
- `variantsOf` (`data/exerciseDb.ts`) matches `primary_muscles[0]` exactly. Curated entries use words the
  database lacks (`upper chest`, `lower chest`, `front shoulders`, `side shoulders`, `rear shoulders`, `abs`),
  so some get 0-2 alternatives. It caps at 12 and ignores category/force/mechanic, which `fromRow` drops.
- Saved `exercises` rows have no slug or equipment; muscles may be empty.
- Nutrition has no swap or generation. Foods: 48 starter entries. Meals are two fixed menus
  (`day_kind` normal/fasting). `meal_logs` points at the live `plan_meals` row. No per-date substitution.
  No dietary preference data.

## Open-source sources
- Exercises: keep free-exercise-db (already bundled). Larger sets found have unclear or non-permissive
  image licences, so no second dataset now. The fix is reachability and ranking.
- Foods: USDA FoodData Central SR Legacy (CC0). A build script turns an explicit list of fdcIds into
  `src/data/foodDb.json`. No hand-typed nutrition values for USDA foods.
- Recipes: no suitable permissive recipe-with-macros set found. We author dish templates (food ids only).

## Part A: exercises
### A1 `src/data/muscles.ts` (new, pure)
`canonicalMuscle(word)` -> `{ muscle, region? }`. `muscle` is a database word. Mapping:
`abs`->abdominals; `upper chest`/`lower chest`->chest + region upper/lower;
`front|side|rear shoulders`->shoulders + region front/side/rear; database words map to themselves;
unknown words (e.g. serratus) map to themselves.
### A2 `exerciseDb.ts`
- `CatalogExercise` gains optional `category`, `force`, `mechanic`, `level`; `fromRow` keeps them;
  curated entries copy them from the database row with the same demo folder (`exerciseKey`).
- `alternativesFor(target, all)` returns ALL candidates, ranked, no limit. Candidate: same canonical main
  muscle, not the target itself; `stretching` and `cardio` excluded unless the target is in that category.
  Score: same region (from muscle word, or name keywords: upper=incline; lower=decline,dip;
  front=front raise,military,overhead; side=lateral,side; rear=rear,reverse,face pull) highest;
  then same force, same mechanic, shared secondary muscles, shared name words, has images.
- `variantsOf(item, all, limit)` becomes `alternativesFor(item, all).slice(0, limit)`.
- `resolveTarget(saved, all)`: a saved `Exercise` -> the catalog entry with the same demo folder or name;
  else its own muscles; else a muscle derived from `muscle_group`; else null (UI offers a muscle picker).
- `searchExerciseCatalog` muscle filter uses canonical muscles, so "Upper chest" and "Chest" are not near empty.
### A3 UI
- New `ExerciseAlternatives.tsx` modal: ranked list with demo image and equipment, equipment filter,
  text search, "Show more" paging (30), count shown.
- Today (`WorkoutSection`): each exercise's log/guide modal gets "Find alternatives". Choosing offers
  "Just this day" or "Replace in plan". Hidden for "Just this day" once sets are logged (existing rule).
- Plan tab (`SlotForm`, editing a slot): same button, "Replace in plan" only.
- Choosing reuses the library exercise with the same name (case-insensitive), else inserts it.
  Exercises already used by another slot of that workout are not offered (unique constraint).
- Day swaps move from component state to a small persisted zustand store keyed `date:slotId`, so they
  survive leaving the tab. Offline: choosing an exercise not yet in the library is disabled.
- Replacing in plan updates `plan_exercises.exercise_id`, clears `rep_targets`; history stays on the old exercise.

## Part B: nutrition
### B1 Food data
`scripts/build-food-db.mjs <path to SR Legacy json>` + `scripts/food-list.json`
(entries `{id, fdcId, expect, name, nameAr?, role, slots, allergens}`) -> `src/data/foodDb.json`
with per-100 g kcal/protein/carbs/fat (nutrient numbers 208, 203, 205, 204). The script fails if an
fdcId is missing, `expect` is not contained in the USDA description, or a macro is absent.
About 150 foods. role: protein|carb|fat|vegetable|fruit|dairy. slots: breakfast|main|snack.
allergens: dairy|egg|fish|shellfish|nuts|peanut|gluten|redmeat|soy|sesame. No pork or alcohol.
Egyptian staples USDA lacks (ful, baladi bread, quraish) come from the existing `FOOD_STARTER_CATALOG`.
### B2 `src/lib/mealGen.ts` (pure, tested)
- `swapOptions(portion, pool, exclusions)`: same role; amount matches the portion's kcal (vegetables: same
  grams); rounded to 5 g (piece/loaf units to 0.5); amounts outside role bounds dropped; ranked by macro distance.
- `generateMeals(target, slot, templates, pool, exclusions, seed, count)`: templates are ~60 named dishes
  (`src/data/mealTemplates.ts`, 2-5 food ids each, with role). Portions are fitted within per-role gram
  bounds to minimise weighted error on kcal (dominant) and protein, then carbs and fat. Only results within
  +-5% kcal are returned; protein difference is shown. Deterministic for a seed; "More options" changes it.
  Same target and seed give the same list; templates already shown are rotated out.
- `slotOf(meal)`: from `time_label` words (breakfast, suhoor / snack / otherwise main).
- A meal with no kcal cannot be matched: UI asks for a calorie target.
### B3 UI
- `MealList` card gets a "Swap" button (Today and Plan). Modal tabs: "New meal" and "Swap a food"
  (second tab only when the meal is built from foods). Exclusion chips (persisted zustand, device-local).
  Each option shows foods, grams, kcal and macro difference against the current meal.
- Apply: "Just this day" (Today only) or "Change the plan".
- Applying adds missing foods to the user's `foods` table. A same-name food with a different unit or
  macros differing by more than 5% is left alone and the new one is named "<name> (USDA)".
### B4 Per-date substitution
Migration `supabase/migrations/20261204000000_biometrics_day_meals.sql`: table `day_meals`
(user_id, date, meal_id, items text, kcal, protein_g, carbs_g, fat_g, foods jsonb), unique(user_id,date,meal_id),
foreign key to plan_meals(id,user_id) on delete cascade, owner-only RLS, set_user_id trigger.
- Today overlays `day_meals` for the date on the resolved meals; totals use the overlay; "Reset" removes it.
- "Change the plan" first snapshots the OLD meal into `day_meals` for past dates that have a `meal_logs`
  row and no snapshot, so history totals do not change.
- Grocery `weeklyNeeds` uses the overlay for the coming 7 days.
- The migration is NOT applied by this work (needs the user's approval). Until it is, queries on `day_meals`
  fail: the app must keep working, hide "Just this day", and "Change the plan" proceeds without snapshots.

## Cross-cutting
No polling; all calls through the existing Supabase client. Web, iOS, Android, desktop share
`components/health/*`. New fixed UI strings added to `lib/i18n/phraseMap.ts`. Update PRD.md,
CODEBASE_SRS.md, CODEBASE_DOCUMENTATION.md. Out of scope: demo-mode fixtures, LLM generation.

## Implementation order (one commit each; typecheck, lint, test after each)
T01 muscles + alternativesFor + filter fix. T02 alternatives UI + day-swap store. T03 food list + build
script + foodDb.json. T04 mealTemplates + mealGen. T05 migration + day_meals hooks + overlay + grocery.
T06 meal swap UI. T07 i18n + docs.

## Acceptance
- Every exercise in `workoutPrograms.ts` has at least 20 alternatives, except muscles where the database
  has fewer strength movements; then all of them.
- For targets 300, 500, 700, 900 kcal and each slot with no exclusions, `generateMeals` returns at least
  6 distinct options within +-5% kcal. Excluded allergens never appear.

---
# v2: binding details after Goldfish review (these OVERRIDE anything above)

## Exercises
- Main-tier candidates: same canonical primary muscle. Second tier ("also works it"): candidates whose
  secondary muscles contain that muscle. `alternativesFor` returns all main tier, then all second tier.
- Categories `stretching` and `cardio` are excluded; if the target is one of them, that one is also allowed
  and same category scores +40. Missing category = strength. `serratus` -> chest.
- Score: same region +100, same force +20, same mechanic +10, +3 per shared canonical secondary,
  +2 per shared name word (length>2), +1 has images. null never matches null. Ties by name.
- Region keywords (whole words, optional plural s, only within their muscle): chest upper=incline,
  lower=decline|dip; shoulders front=front raise|military|overhead, side=lateral|side, rear=rear|reverse|face pull.
  A region on the muscle word wins over the name.
- Metadata for curated entries is added inside `loadExerciseDb()` from the row with id `exerciseKey(e)`.
  EXTRA entries get `category: 'strength'`. New fields are optional and must never reach a Supabase insert.
- Muscle filter: Back = lats or middle back. Regional filters need muscle AND region. Compare primary only.
- `resolveTarget(saved, all)`: image folder = exerciseKey; else same name; else saved primary_muscles[0];
  else muscle_group (Back->lats, Inner thighs->adductors, Abs->abdominals, upper back->middle back,
  database words map to themselves, Legs/unknown->null). Last two return a synthetic entry, slug `saved-<id>`.
- Today shows: logged exercise, else day swap (only if it exists in the library), else planned.
- Replace in plan writes `exercise_id`, `rep_targets: null`, `note: null`; removes day swaps of that slot
  from today on. Exclude exercises already used by other slots (by id and name).
- Insert-or-reuse needs a new hook `useEnsureExercise()` returning the id.
- Offline: Replace in plan disabled; Just this day only for library exercises.
- Acceptance: for each program exercise, alternatives >= min(20, all eligible database exercises).

## Meals
- Both apply buttons need the migration (`PGRST205`/`42P01` => unavailable, show "Swapping needs a database
  update"). Browsing options always works. Other errors: show an error and disable apply. Offline: disabled.
- `day_meals` columns: id, user_id (references auth.users on delete cascade), date, meal_id, source text
  check in ('swap','snapshot'), items text not null, kcal/protein_g/carbs_g/fat_g int nullable check >=0,
  foods jsonb not null default '[]' (shape `MealItem[]` with embedded food), unique(user_id,date,meal_id).
- RPC `replace_plan_meal` (security invoker, one transaction): inserts `day_meals` snapshots from the CURRENT
  meal for every `meal_logs` date <= p_today without a row (source 'snapshot'); deletes p_today's 'swap' row;
  updates `plan_meals` in place (items, macros, image_url null, note null); replaces `meal_items`.
- Reset is offered only for source 'swap' on date >= today. Overlay replaces items, macros, meal_items,
  image_url (null) and note (null).
- Known limit (documented): editing through MealForm or editing a food still changes history, as today.
- `useDayMeals(from,to)` returns `{available, rows}`; Grocery must not stay disabled when unavailable.
- Pool: `src/data/foodDb.ts` exports `PoolFood {id,name,nameAr?,per_amount,unit:'g'|'piece'|'loaf',
  grams_per_unit,kcal,protein_g,carbs_g,fat_g,role,slots,allergens,source,image_url?}` and `FOOD_POOL`
  = USDA rows + starter `starter-ful`(protein; breakfast,main), `starter-baladi-bread`(carb; all; gluten),
  `starter-quraish`(dairy; all; dairy). Every pool food has an allergens array (test).
- A user's meal item is mapped to the pool by case-insensitive name (suffix " (USDA)" stripped) with a
  convertible unit; otherwise listed disabled "No alternatives for this food".
- Portion bounds (g): protein 50-300, carb 30-350, fat 5-40, vegetable 50-300, fruit 50-300, dairy 50-350;
  piece 1-4, loaf 0.5-2; steps 5 g or 0.5 unit.
- Error = 4|dk|/k + 2|dp|/max(p,10) + .5|dc|/max(c,10) + .5|df|/max(f,5); null target macros skipped.
- Fit: midpoint, scale to target kcal, clamp, then greedy one-step changes (max 200).
- `generateMeals(target,slot,templates,pool,exclusions,seed,count=6,skipIds=[])`: mulberry32 shuffle,
  keep within 5% kcal, take first `count`, sort by error; if fewer than count remain, ignore skipIds.
  A template with an excluded item is dropped. >=60 templates, >=20 per slot; test targets 300/500/700/900
  x 3 slots at seed 1; fix failures by editing templates, never tolerance.
- `swapOptions(portion,pool,exclusions,excludeIds,limit=10)`: rank by |dp|+|dc|+|df| after matching kcal.
- `slotOf`: contains breakfast/suhoor -> breakfast; snack -> snack; else main.
- Food insert: same food = same name (case-insensitive), unit, macros within 5% (0.5 absolute); else
  "<name> (USDA)", then " 2", " 3"; reuse a matching suffixed row. swapOptions excludes foods already in the meal.
- Exclusions: persisted per user id, with the note "Saved on this device".
- No target kcal: ask for one (100-2000).
- Swap button sits in its own footer row of the meal card, never inside the pressable row.
- i18n: each new fixed string gets `ar` and `ar-EG`.
