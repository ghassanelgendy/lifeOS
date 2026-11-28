import { useMemo, useState } from 'react';
import { ChefHat, Plus, Search, X } from 'lucide-react';
import { Input, Modal, Select } from '../ui';
import { Button } from '../ui/Button';
import { IconButton } from '../ui/IconButton';
import { Segmented } from '../ui/Segmented';
import { useSaveFood } from '../../hooks/useFood';
import type { FoodCatalogEntry } from '../../data/foodCatalog';
import {
  cookedPer100g,
  perServingMacros,
  recipeTotals,
  type RecipeIngredientInput,
} from '../../lib/nutrition';
import type { Food } from '../../types/bioPlan';
import { FoodSearchModal } from './FoodSearchModal';
import { FormActions } from './FormActions';

interface RecipeRow extends RecipeIngredientInput {
  key: string;
}

type YieldMode = 'cooked_100g' | 'per_serving';

const SHAKSHUKA_EXAMPLE: RecipeRow[] = [
  { key: 'ex-egg', name: 'Whole Egg (large)', amount: 2, unit: 'piece', per_amount: 1, grams_per_unit: 50, kcal: 72, protein_g: 6.3, carbs_g: 0.4, fat_g: 4.8 },
  { key: 'ex-tomato', name: 'Tomatoes, raw', amount: 200, unit: 'g', per_amount: 100, grams_per_unit: 100, kcal: 18, protein_g: 0.9, carbs_g: 3.9, fat_g: 0.2 },
  { key: 'ex-onion', name: 'Onion, raw', amount: 60, unit: 'g', per_amount: 100, grams_per_unit: 100, kcal: 40, protein_g: 1.1, carbs_g: 9.3, fat_g: 0.1 },
  { key: 'ex-oil', name: 'Olive Oil', amount: 14, unit: 'g', per_amount: 100, grams_per_unit: 100, kcal: 884, protein_g: 0, carbs_g: 0, fat_g: 100 },
];

/**
 * Composed dish / recipe builder implementing ingredient decomposition + the cooked-weight trick:
 * sum raw ingredients (from your library, USDA, or Open Food Facts), enter the final cooked pot
 * weight (to account for water evaporation/absorption) or servings count, and save the computed
 * dish straight into your Food Library for use in any meal plan.
 */
export function RecipeBuilderModal({
  isOpen,
  onClose,
  libraryFoods,
}: {
  isOpen: boolean;
  onClose: () => void;
  libraryFoods: Food[];
}) {
  const saveFood = useSaveFood();
  const [dishName, setDishName] = useState('');
  const [rows, setRows] = useState<RecipeRow[]>([]);
  const [yieldMode, setYieldMode] = useState<YieldMode>('cooked_100g');
  const [cookedWeight, setCookedWeight] = useState('');
  const [servings, setServings] = useState('1');
  const [searchOpen, setSearchOpen] = useState(false);

  const totals = useMemo(() => recipeTotals(rows), [rows]);
  const effectiveCookedG = Number(cookedWeight) > 0 ? Number(cookedWeight) : totals.raw_grams;
  const effectiveServings = Math.max(0.25, Number(servings) || 1);

  const computed = useMemo(
    () =>
      yieldMode === 'cooked_100g'
        ? cookedPer100g(totals, effectiveCookedG)
        : perServingMacros(totals, effectiveServings),
    [yieldMode, totals, effectiveCookedG, effectiveServings]
  );

  const addFromLibrary = (foodId: string) => {
    const f = libraryFoods.find((x) => x.id === foodId);
    if (!f) return;
    setRows((prev) => [
      ...prev,
      {
        key: `${f.id}-${Date.now()}`,
        name: f.name,
        amount: f.per_amount,
        unit: f.unit,
        per_amount: f.per_amount,
        kcal: f.kcal,
        protein_g: f.protein_g,
        carbs_g: f.carbs_g,
        fat_g: f.fat_g,
      },
    ]);
  };

  const addFromCatalog = (entry: FoodCatalogEntry) => {
    setRows((prev) => [
      ...prev,
      {
        key: `${entry.id}-${Date.now()}`,
        name: entry.name,
        amount: entry.per_amount,
        unit: entry.unit,
        per_amount: entry.per_amount,
        grams_per_unit: entry.grams_per_unit,
        kcal: entry.kcal,
        protein_g: entry.protein_g,
        carbs_g: entry.carbs_g,
        fat_g: entry.fat_g,
      },
    ]);
  };

  const loadShakshuka = () => {
    setDishName('Shakshuka (cooked)');
    setRows(SHAKSHUKA_EXAMPLE);
    setYieldMode('cooked_100g');
    setCookedWeight('300');
  };

  const canSave =
    dishName.trim().length > 0 &&
    rows.length > 0 &&
    (yieldMode === 'per_serving' || effectiveCookedG > 0);

  return (
    <>
      <Modal isOpen={isOpen} onClose={onClose} title="Build dish / recipe" className="max-w-2xl">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!canSave) return;
            saveFood.mutate(
              {
                name: dishName.trim(),
                per_amount: yieldMode === 'cooked_100g' ? 100 : 1,
                unit: yieldMode === 'cooked_100g' ? 'g' : 'serving',
                kcal: computed.kcal,
                protein_g: computed.protein_g,
                carbs_g: computed.carbs_g,
                fat_g: computed.fat_g,
              },
              { onSuccess: onClose }
            );
          }}
        >
          <div className="flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <Input
                label="Dish name"
                required
                placeholder="e.g. Shakshuka (cooked), Chicken rice bowl"
                value={dishName}
                onChange={(e) => setDishName(e.target.value)}
              />
            </div>
            {rows.length === 0 && (
              <Button type="button" variant="outline" size="sm" onClick={loadShakshuka} className="shrink-0">
                <ChefHat size={14} />
                Shakshuka example
              </Button>
            )}
          </div>

          {/* Ingredient lines */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-label font-semibold text-ink">Raw ingredients</p>
              <Button type="button" variant="secondary" size="sm" onClick={() => setSearchOpen(true)}>
                <Search size={14} />
                Search USDA / Staples
              </Button>
            </div>

            {libraryFoods.length > 0 && (
              <Select
                aria-label="Add ingredient from your library"
                value=""
                onChange={(e) => {
                  if (e.target.value) addFromLibrary(e.target.value);
                }}
                options={[
                  { value: '', label: '+ Add from your food library...' },
                  ...libraryFoods.map((f) => ({ value: f.id, label: `${f.name} (${f.per_amount} ${f.unit})` })),
                ]}
              />
            )}

            {rows.length === 0 ? (
              <p className="rounded-control border border-dashed border-separator p-4 text-center text-caption text-ink-3">
                Add raw ingredients from USDA, Staples, or your library — we will sum their macros and adjust for cooked weight.
              </p>
            ) : (
              <div className="space-y-2">
                {rows.map((row, idx) => {
                  const lineKcal =
                    row.per_amount > 0 ? Math.round((row.kcal * row.amount) / row.per_amount) : 0;
                  return (
                    <div
                      key={row.key}
                      className="flex items-end gap-2 rounded-control border border-separator bg-sunken/40 p-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <Input
                          id={`recipe-ing-${row.key}`}
                          label={`${row.name} (${row.unit}) · ${lineKcal} kcal`}
                          type="number"
                          inputMode="decimal"
                          min={0.01}
                          step="0.01"
                          required
                          value={String(row.amount)}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            setRows((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, amount: val } : r))
                            );
                          }}
                        />
                      </div>
                      <IconButton
                        label={`Remove ${row.name}`}
                        onClick={() => setRows((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        <X size={16} />
                      </IconButton>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Whole-pot totals + Cooked-weight yield trick */}
          {rows.length > 0 && (
            <div className="space-y-3 rounded-card border border-separator bg-sunken/50 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-caption tabular-nums text-ink-2">
                <span>
                  Whole pot: <strong>{totals.kcal} kcal</strong> · {totals.protein_g}g P · {totals.carbs_g}g C · {totals.fat_g}g F
                </span>
                {totals.raw_grams > 0 && <span className="text-ink-3">~{totals.raw_grams} g raw</span>}
              </div>

              <Segmented<YieldMode>
                label="How to save this dish"
                value={yieldMode}
                onChange={setYieldMode}
                className="grid w-full grid-cols-2"
                options={[
                  { value: 'cooked_100g', label: 'Per 100g (cooked)' },
                  { value: 'per_serving', label: 'Per serving' },
                ]}
              />

              {yieldMode === 'cooked_100g' ? (
                <div className="space-y-1.5">
                  <Input
                    label="Final cooked weight (g)"
                    type="number"
                    inputMode="decimal"
                    min={1}
                    step="1"
                    placeholder={totals.raw_grams > 0 ? String(totals.raw_grams) : 'e.g. 300'}
                    value={cookedWeight}
                    onChange={(e) => setCookedWeight(e.target.value)}
                  />
                  <p className="text-caption text-ink-3">
                    Weigh the finished dish after cooking (water evaporates or absorbs while total macros stay the same).
                  </p>
                </div>
              ) : (
                <Input
                  label="Number of servings"
                  type="number"
                  inputMode="decimal"
                  min={0.25}
                  step="0.25"
                  value={servings}
                  onChange={(e) => setServings(e.target.value)}
                />
              )}

              <div className="rounded-control border border-separator bg-raised p-3 text-center">
                <p className="text-caption text-ink-3">
                  Saved as {yieldMode === 'cooked_100g' ? 'per 100 g cooked' : 'per 1 serving'}
                </p>
                <p className="mt-1 text-title font-bold tabular-nums text-ink">
                  {computed.kcal} kcal
                </p>
                <p className="text-caption tabular-nums text-ink-2">
                  {computed.protein_g}g protein · {computed.carbs_g}g carbs · {computed.fat_g}g fat
                </p>
              </div>
            </div>
          )}

          {saveFood.isError && (
            <p role="alert" className="text-label text-danger">
              Could not save dish. Make sure the dish name is unique in your food library.
            </p>
          )}

          <FormActions
            pending={saveFood.isPending || !canSave}
            failed={false}
            onCancel={onClose}
            extra={
              <Button type="button" variant="ghost" size="sm" onClick={() => setSearchOpen(true)}>
                <Plus size={14} />
                Add ingredient
              </Button>
            }
          />
        </form>
      </Modal>

      <FoodSearchModal
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelect={addFromCatalog}
        title="Pick an ingredient"
      />
    </>
  );
}
