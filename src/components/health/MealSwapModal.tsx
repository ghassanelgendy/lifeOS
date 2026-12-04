import { useEffect, useMemo, useRef, useState } from 'react';
import { format } from 'date-fns';
import { Input, Modal } from '../ui';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Segmented } from '../ui/Segmented';
import { cn } from '../ui/cn';
import { FOOD_POOL, type Allergen, type PoolFood } from '../../data/foodDb';
import { MEAL_TEMPLATES } from '../../data/mealTemplates';
import { useAuth } from '../../hooks/useAuth';
import { useDayMeals, useReplacePlanMeal, useSaveDayMeal } from '../../hooks/useDayMeals';
import { useMealLogs } from '../../hooks/useFood';
import {
  generateMeals,
  slotOf,
  swapOptions,
  toPoolPortion,
  type Portion,
  type Target,
} from '../../lib/mealGen';
import { guessAllergens } from '../../lib/allergens';
import { portionText } from '../../lib/foodNames';
import { portionMacros } from '../../lib/nutrition';
import { isOnline } from '../../lib/offlineSync';
import { useMealPrefsStore } from '../../stores/useMealPrefsStore';
import { useUIStore } from '../../stores/useUIStore';
import type { MealItem, PlanMeal } from '../../types/bioPlan';

type SwapTab = 'new' | 'food';

const EMPTY_EXCLUSIONS: Allergen[] = [];
const EMPTY_MEAL_ITEMS: MealItem[] = [];

const ALLERGEN_CHIPS: { value: Allergen; label: string }[] = [
  { value: 'dairy', label: 'Dairy' },
  { value: 'egg', label: 'Eggs' },
  { value: 'fish', label: 'Fish' },
  { value: 'shellfish', label: 'Shellfish' },
  { value: 'nuts', label: 'Nuts' },
  { value: 'peanut', label: 'Peanuts' },
  { value: 'gluten', label: 'Gluten' },
  { value: 'redmeat', label: 'Red meat' },
  { value: 'soy', label: 'Soy' },
  { value: 'sesame', label: 'Sesame' },
];

function fmtDiff(n: number): string {
  const rounded = Math.round(n);
  // Isolated left to right, so Arabic text cannot move the sign behind the number.
  return `\u2066${rounded >= 0 ? '+' : ''}${rounded}\u2069`;
}

function unchangedItemToPortion(item: MealItem): Portion {
  return {
    amount: item.amount,
    existing: item.food,
    food: {
      ...item.food,
      id: item.food.id,
      image_url: item.food.image_url ?? undefined,
      source: 'Starter',
      role: 'carb',
      slots: [],
      allergens: [],
      grams_per_unit: item.food.per_amount,
      unit: item.food.unit as PoolFood['unit'],
    },
  };
}

export function MealSwapModal({
  meal,
  targetMeal,
  date,
  onClose,
}: {
  meal: PlanMeal;
  targetMeal?: PlanMeal;
  date?: string;
  onClose: () => void;
}) {
  const { user } = useAuth();
  const userId = user?.id ?? '';
  const exclusions = useMealPrefsStore((s) => s.byUser[userId] ?? EMPTY_EXCLUSIONS);
  const toggleExclusion = useMealPrefsStore((s) => s.toggle);

  const [today] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const x = date ?? today;
  const language = useUIStore((s) => s.language);
  const privacy = useUIStore((s) => s.privacyMode);
  const veil = privacy && 'select-none blur-sm';
  const d = useDayMeals(x, x);
  const logs = useMealLogs(today);
  const saveDayMeal = useSaveDayMeal();
  const replacePlanMeal = useReplacePlanMeal();

  const [typedKcal, setTypedKcal] = useState('');
  const [tab, setTab] = useState<SwapTab>('new');
  const [seed, setSeed] = useState(1);
  const [skipIds, setSkipIds] = useState<string[]>([]);
  const [chosenOptionKey, setChosenOptionKey] = useState<string | null>(null);
  const [expandedItemKey, setExpandedItemKey] = useState<string | null>(null);
  const [chosenReplacement, setChosenReplacement] = useState<{
    itemKey: string;
    replacement: Portion;
  } | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);

  const planTargetMeal = targetMeal ?? meal;
  const needsKcalInput = planTargetMeal.kcal == null || planTargetMeal.kcal <= 0;
  const parsedTypedKcal = typedKcal.trim() === '' ? NaN : Number(typedKcal);
  const validTypedKcal =
    Number.isFinite(parsedTypedKcal) && parsedTypedKcal >= 100 && parsedTypedKcal <= 2000
      ? Math.round(parsedTypedKcal)
      : null;

  const target: Target | null = useMemo(() => {
    if (!needsKcalInput) {
      return {
        kcal: planTargetMeal.kcal as number,
        protein_g: planTargetMeal.protein_g,
        carbs_g: planTargetMeal.carbs_g,
        fat_g: planTargetMeal.fat_g,
      };
    }
    if (validTypedKcal === null) return null;
    return {
      kcal: validTypedKcal,
      protein_g: null,
      carbs_g: null,
      fat_g: null,
    };
  }, [
    needsKcalInput,
    planTargetMeal.kcal,
    planTargetMeal.protein_g,
    planTargetMeal.carbs_g,
    planTargetMeal.fat_g,
    validTypedKcal,
  ]);

  const resetKey = `${exclusions.join(',')}|${target?.kcal ?? ''}|${target?.protein_g ?? ''}|${target?.carbs_g ?? ''}|${target?.fat_g ?? ''}`;
  const prevResetKeyRef = useRef(resetKey);
  useEffect(() => {
    if (prevResetKeyRef.current !== resetKey) {
      prevResetKeyRef.current = resetKey;
      setSeed(1);
      setSkipIds([]);
      setChosenOptionKey(null);
      setChosenReplacement(null);
      setError(false);
    }
  }, [resetKey]);

  const mealItems = meal.meal_items ?? EMPTY_MEAL_ITEMS;
  const hasFoodItems = mealItems.length > 0;
  const activeTab: SwapTab = hasFoodItems ? tab : 'new';

  const slot = useMemo(() => slotOf(meal), [meal]);
  const slotTemplateCount = useMemo(
    () => MEAL_TEMPLATES.filter((t) => t.slots.includes(slot)).length,
    [slot],
  );

  const options = useMemo(
    () =>
      target
        ? generateMeals(target, slot, MEAL_TEMPLATES, FOOD_POOL, exclusions, seed, 6, skipIds)
        : [],
    [target, slot, exclusions, seed, skipIds],
  );

  const mappedItems = useMemo(
    () =>
      mealItems.map((item, index) => ({
        item,
        index,
        key: `${item.food_id}-${index}`,
        poolPortion: toPoolPortion(item, FOOD_POOL),
      })),
    [mealItems],
  );

  const mealPoolIds = useMemo(
    () =>
      mappedItems
        .map((m) => m.poolPortion?.food.id)
        .filter((id): id is string => Boolean(id)),
    [mappedItems],
  );

  const excludedSet = useMemo(() => new Set<Allergen>(exclusions), [exclusions]);

  /** Foods the app cannot match are judged by name only, so they are also listed as unchecked. */
  const hasExcluded = (m: (typeof mappedItems)[number]) =>
    (m.poolPortion?.food.allergens ?? guessAllergens(m.item.food.name)).some((a) => excludedSet.has(a));
  const mealHasExcludedAllergen = mappedItems.some(hasExcluded);
  const unchecked = exclusions.length > 0 ? mappedItems.filter((m) => !m.poolPortion) : [];

  const online = isOnline();
  const isPending =
    pending || Boolean(saveDayMeal.isPending) || Boolean(replacePlanMeal.isPending);
  const applyDisabled =
    !online ||
    d.data === undefined ||
    d.data.available === false ||
    Boolean(d.isError) ||
    isPending;

  const hasMealMacros =
    planTargetMeal.kcal != null && planTargetMeal.kcal > 0 && planTargetMeal.protein_g != null;
  const todayTicked =
    Boolean(logs.data?.includes(meal.id)) && (date === undefined || date === today);

  const handleToggleAllergen = (allergen: Allergen) => {
    toggleExclusion(userId, allergen);
    setSeed(1);
    setSkipIds([]);
    setChosenOptionKey(null);
    setChosenReplacement(null);
    setError(false);
  };

  const handleMoreOptions = () => {
    const addedIds = options
      .map((o) => o.templateId)
      .filter((id): id is string => id !== null);
    const nextSkip = [...skipIds, ...addedIds];
    setSkipIds(nextSkip.length >= slotTemplateCount ? [] : nextSkip);
    setSeed((s) => s + 1);
    setChosenOptionKey(null);
    setError(false);
  };

  const handleApplyDay = async (portions: Portion[]) => {
    if (date === undefined || applyDisabled) return;
    setPending(true);
    setError(false);
    try {
      await saveDayMeal.mutateAsync({ date, meal_id: meal.id, portions });
      onClose();
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  };

  const handleApplyPlan = async (portions: Portion[]) => {
    if (applyDisabled) return;
    setPending(true);
    setError(false);
    try {
      await replacePlanMeal.mutateAsync({ meal_id: meal.id, portions });
      onClose();
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  };

  const buildSwappedPortions = (targetIndex: number, replacement: Portion): Portion[] =>
    mealItems.map((item, idx) =>
      idx === targetIndex ? replacement : unchangedItemToPortion(item),
    );

  const renderApplyButtons = (portions: Portion[]) => (
    <div className="space-y-2">
      <div className="flex flex-wrap items-start gap-2">
        {date !== undefined && (
          <Button
            type="button"
            variant="default"
            disabled={applyDisabled}
            onClick={() => void handleApplyDay(portions)}
          >
            Just this day
          </Button>
        )}
        <div className="space-y-1">
          <Button
            type="button"
            variant={date !== undefined ? 'outline' : 'default'}
            disabled={applyDisabled}
            onClick={() => void handleApplyPlan(portions)}
          >
            Change the plan
          </Button>
          {todayTicked && (
            <p className="text-caption text-ink-3">
              Today was already ticked and keeps the old meal
            </p>
          )}
        </div>
      </div>
      {date === undefined && (
        <p className="text-caption text-ink-3">
          Past days that ticked this meal keep their old totals
        </p>
      )}
      {error && (
        <p role="alert" className="text-label text-danger">
          Not changed. Try again.
        </p>
      )}
    </div>
  );

  const tabOptions: { value: SwapTab; label: string }[] = hasFoodItems
    ? [
        { value: 'new', label: 'New meal' },
        { value: 'food', label: 'Swap a food' },
      ]
    : [{ value: 'new', label: 'New meal' }];

  return (
    <Modal isOpen onClose={onClose} title={`Swap ${meal.time_label || 'meal'}`} className="max-w-2xl">
      <div className="space-y-4">
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-label font-medium text-ink-2">Leave out</p>
            <p className="text-caption text-ink-3">Saved on this device</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ALLERGEN_CHIPS.map(({ value, label }) => {
              const pressed = exclusions.includes(value);
              return (
                <Button
                  key={value}
                  type="button"
                  size="sm"
                  variant={pressed ? 'default' : 'outline'}
                  aria-pressed={pressed}
                  onClick={() => handleToggleAllergen(value)}
                >
                  {label}
                </Button>
              );
            })}
          </div>
        </div>

        {needsKcalInput && (
          <Input
            label="Calorie target"
            type="number"
            min={100}
            max={2000}
            value={typedKcal}
            onChange={(e) => {
              setTypedKcal(e.target.value);
              setSeed(1);
              setSkipIds([]);
              setChosenOptionKey(null);
              setError(false);
            }}
          />
        )}

        <Segmented<SwapTab>
          label="Swap mode"
          value={activeTab}
          onChange={(next) => {
            setTab(next);
            setError(false);
          }}
          options={tabOptions}
        />

        {d.data?.available === false && (
          <p className="text-label text-ink-3">Swapping needs a database update</p>
        )}
        {d.isError && (
          <p role="alert" className="text-label text-danger">
            Day meals did not load.
          </p>
        )}
        {!online && (
          <p className="text-label text-ink-3">Connect to the internet to apply</p>
        )}

        {activeTab === 'new' && target !== null && (
          <div className="space-y-3">
            {options.length === 0 ? (
              <p className="text-label text-ink-3">
                No options match. Remove an exclusion or try More options.
              </p>
            ) : (
              <div className="space-y-3">
                {options.map((option, index) => {
                  const optionKey = option.templateId ?? `opt-${index}`;
                  const isChosen = chosenOptionKey === optionKey;
                  return (
                    <Card
                      key={optionKey}
                      className={cn('overflow-hidden', isChosen && 'ring-2 ring-ink')}
                    >
                      <button
                        type="button"
                        aria-pressed={isChosen}
                        onClick={() => {
                          setChosenOptionKey(isChosen ? null : optionKey);
                          setError(false);
                        }}
                        className="ds-t block w-full p-4 text-start hover:bg-hover"
                      >
                        <p className={cn('text-body font-semibold text-ink', veil)}>
                          {language === 'en' ? option.name : option.nameAr ?? option.name}
                        </p>
                        <ul className={cn('mt-1.5 space-y-0.5 text-label text-ink-2', veil)}>
                          {option.portions.map((p, pIdx) => (
                            <li key={`${p.food.id}-${pIdx}`}>
                              <bdi dir="auto">{portionText(p.amount, p.food.unit, p.food.name, language)}</bdi>
                            </li>
                          ))}
                        </ul>
                        <p className={cn('mt-2 text-caption tabular-nums text-ink-3', veil)}>
                          <bdi dir="auto">
                            {`${option.kcal} kcal, ${option.protein_g} g protein, ${option.carbs_g} g carbs, ${option.fat_g} g fat`}
                          </bdi>
                        </p>
                        {hasMealMacros && (
                          <p className={cn('mt-0.5 text-caption tabular-nums text-ink-3', veil)}>
                            <bdi dir="auto">
                              {`Difference: ${fmtDiff(option.kcal - planTargetMeal.kcal!)} kcal, ${fmtDiff(option.protein_g - planTargetMeal.protein_g!)} g protein`}
                            </bdi>
                          </p>
                        )}
                      </button>
                      {isChosen && (
                        <div className="border-t border-separator p-3">
                          {renderApplyButtons(option.portions)}
                        </div>
                      )}
                    </Card>
                  );
                })}
              </div>
            )}

            <Button type="button" variant="outline" onClick={handleMoreOptions}>
              More options
            </Button>
          </div>
        )}

        {activeTab === 'food' && (
          <div className="space-y-2">
            {mealHasExcludedAllergen && (
              <p role="alert" className="text-label text-warning">
                This meal still contains a food you left out
              </p>
            )}
            {unchecked.length > 0 && (
              <div role="note" className="text-label text-warning">
                <p>The app does not know these foods well enough to check allergens. Read their labels:</p>
                <ul>
                  {unchecked.map((m) => (
                    <li key={m.key} className={cn(veil)}>
                      <bdi>{m.item.food.name}</bdi>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="divide-y divide-separator overflow-hidden rounded-card border border-separator bg-raised">
              {mappedItems.map((entry) => {
                if (!entry.poolPortion) {
                  return (
                    <div key={entry.key} className="p-3">
                      <p className={cn('text-body text-ink', veil)}>
                        <bdi dir="auto">
                          {portionText(entry.item.amount, entry.item.food.unit, entry.item.food.name, language)}
                        </bdi>
                      </p>
                      <p className="text-caption text-ink-3">No alternatives for this food</p>
                    </div>
                  );
                }

                const isExpanded = expandedItemKey === entry.key;
                const origMacros = isExpanded ? portionMacros([entry.item]) : null;
                const alts =
                  isExpanded && origMacros
                    ? swapOptions(
                        entry.poolPortion,
                        FOOD_POOL,
                        exclusions,
                        mealPoolIds,
                        10,
                        origMacros,
                        slot,
                      )
                    : [];

                return (
                  <div key={entry.key}>
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() => {
                        setExpandedItemKey(isExpanded ? null : entry.key);
                        setChosenReplacement(null);
                        setError(false);
                      }}
                      className="ds-t flex min-h-14 w-full items-center justify-between gap-3 p-3 text-start hover:bg-hover"
                    >
                      <span className={cn('min-w-0 flex-1 text-body font-medium text-ink', veil)}>
                        <bdi dir="auto">
                          {portionText(entry.item.amount, entry.item.food.unit, entry.item.food.name, language)}
                        </bdi>
                      </span>
                    </button>
                    {isExpanded && (
                      <div className="space-y-2 border-t border-separator bg-sunken/40 p-3">
                        {alts.length === 0 ? (
                          <p className="text-label text-ink-3">No alternatives for this food</p>
                        ) : (
                          <div className="space-y-2">
                            {alts.map((alt) => {
                              const altMacros = portionMacros([alt]);
                              const proteinDiff =
                                altMacros.protein_g - (origMacros?.protein_g ?? 0);
                              const isChosen =
                                chosenReplacement?.itemKey === entry.key &&
                                chosenReplacement.replacement.food.id === alt.food.id;
                              const swappedPortions = isChosen
                                ? buildSwappedPortions(entry.index, alt)
                                : null;
                              const swappedTotals = swappedPortions
                                ? portionMacros(swappedPortions)
                                : null;
                              const swappedHasExcludedAllergen = isChosen
                                ? alt.food.allergens.some((a) => excludedSet.has(a)) ||
                                  mappedItems.some((m) => m.index !== entry.index && hasExcluded(m))
                                : false;
                              return (
                                <Card
                                  key={alt.food.id}
                                  className={cn('overflow-hidden', isChosen && 'ring-2 ring-ink')}
                                >
                                  <button
                                    type="button"
                                    aria-pressed={isChosen}
                                    onClick={() => {
                                      setChosenReplacement(
                                        isChosen
                                          ? null
                                          : { itemKey: entry.key, replacement: alt },
                                      );
                                      setError(false);
                                    }}
                                    className="ds-t block w-full p-3 text-start hover:bg-hover"
                                  >
                                    <p className={cn('text-body font-medium text-ink', veil)}>
                                      <bdi dir="auto">
                                        {portionText(alt.amount, alt.food.unit, alt.food.name, language)}
                                      </bdi>
                                    </p>
                                    <p className={cn('mt-0.5 text-caption tabular-nums text-ink-3', veil)}>
                                      <bdi dir="auto">
                                        {`${altMacros.kcal} kcal, ${altMacros.protein_g} g protein (${fmtDiff(proteinDiff)} g protein)`}
                                      </bdi>
                                    </p>
                                  </button>
                                  {isChosen && swappedPortions && swappedTotals && (
                                    <div className="space-y-2 border-t border-separator p-3">
                                      <p className={cn('text-label tabular-nums text-ink-2', veil)}>
                                        <bdi dir="auto">
                                          {`${swappedTotals.kcal} kcal, ${swappedTotals.protein_g} g protein`}
                                        </bdi>
                                      </p>
                                      {swappedHasExcludedAllergen && (
                                        <p role="alert" className="text-label text-warning">
                                          This meal still contains a food you left out
                                        </p>
                                      )}
                                      {renderApplyButtons(swappedPortions)}
                                    </div>
                                  )}
                                </Card>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
