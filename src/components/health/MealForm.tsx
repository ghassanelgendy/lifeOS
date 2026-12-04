import { useState } from 'react';
import { X } from 'lucide-react';
import { Input, Modal, Select, TextArea } from '../ui';
import { Button } from '../ui/Button';
import { IconButton } from '../ui/IconButton';
import { useDeleteMeal } from '../../hooks/useBioPlan';
import { useFoods, useSaveMeal } from '../../hooks/useFood';
import { mealsFor } from '../../lib/bioPlan';
import { describePortions, portionMacros } from '../../lib/nutrition';
import type { DayKind, PlanMeal, TrainingPlan } from '../../types/bioPlan';
import { ChoiceField } from './ChoiceField';
import { MEAL_TIMES } from './choices';
import { FormActions } from './FormActions';

const num = (s: string) => (s.trim() === '' ? null : Math.max(0, Math.round(Number(s))));
const str = (n: number | null | undefined) => (n == null ? '' : String(n));

const sameFoods = (a: { food_id: string; amount: number }[], b: { food_id: string; amount: number }[]) =>
  a.length === b.length && a.every((x) => b.some((y) => y.food_id === x.food_id && y.amount === x.amount));

/** A meal is either built from foods (macros calculated) or typed by hand. */
export function MealForm({ plan, kind, meal, onClose }: {
  plan: TrainingPlan;
  kind: DayKind;
  meal?: PlanMeal;
  onClose: () => void;
}) {
  const save = useSaveMeal();
  const remove = useDeleteMeal();
  const library = useFoods();
  // Fixed for the life of the form, so a retried save cannot create a second meal.
  const [id] = useState(() => meal?.id ?? crypto.randomUUID());
  const [timeLabel, setTimeLabel] = useState(meal?.time_label ?? '');
  const [items, setItems] = useState(meal?.items ?? '');
  const [order, setOrder] = useState(String(meal?.sort_order ?? mealsFor(plan, kind).length + 1));
  const [macros, setMacros] = useState({
    kcal: str(meal?.kcal), protein_g: str(meal?.protein_g), carbs_g: str(meal?.carbs_g), fat_g: str(meal?.fat_g),
  });
  const [rows, setRows] = useState(() =>
    (meal?.meal_items ?? []).map((i) => ({ food_id: i.food_id, amount: String(i.amount) })));
  const macroLabels: [keyof typeof macros, string][] = [
    ['kcal', 'Calories (kcal)'], ['protein_g', 'Protein (g)'], ['carbs_g', 'Carbs (g)'], ['fat_g', 'Fat (g)'],
  ];

  // The meal's own foods are known even while the library is loading.
  const foods = library.data ?? (meal?.meal_items ?? []).map((i) => i.food);
  const portions = rows.flatMap((r) => {
    const food = foods.find((f) => f.id === r.food_id);
    return food ? [{ food, amount: Number(r.amount) || 0 }] : [];
  });
  const total = portionMacros(portions);
  const unused = foods.filter((f) => !rows.some((r) => r.food_id === f.id));
  const built = rows.length > 0;

  return (
    <Modal isOpen onClose={onClose} title={meal ? 'Edit meal' : 'Add meal'}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const typed = items.trim();
          if (!built && !typed) return;
          const content = built
            ? { items: describePortions(portions), ...total }
            : {
                items: typed,
                kcal: num(macros.kcal),
                protein_g: num(macros.protein_g),
                carbs_g: num(macros.carbs_g),
                fat_g: num(macros.fat_g),
              };
          const next = rows.map((r) => ({ food_id: r.food_id, amount: Number(r.amount) }));
          // A new meal has no history; a new time or order leaves totals alone.
          const sameNutrition = !meal || (
            sameFoods(meal.meal_items ?? [], next) &&
            (['items', 'kcal', 'protein_g', 'carbs_g', 'fat_g'] as const).every(
              (key) => (content[key] ?? null) === (meal[key] ?? null)));
          save.mutate({
            id,
            plan_id: plan.id,
            day_kind: kind,
            sort_order: num(order) ?? 0,
            time_label: timeLabel.trim(),
            ...content,
            foods: next,
            sameNutrition,
          }, { onSuccess: onClose });
        }}
      >
        <ChoiceField label="When" options={MEAL_TIMES} value={timeLabel} onChange={setTimeLabel} />

        {rows.map((row, i) => {
          const food = foods.find((f) => f.id === row.food_id);
          return (
            <div key={row.food_id} className="flex items-end gap-2">
              <div className="min-w-0 flex-1">
                <Input id={`food-${row.food_id}`} label={`${food?.name ?? 'Food'} (${food?.unit ?? ''})`}
                  type="number" inputMode="decimal" required min={0.01} step="0.01" value={row.amount}
                  onChange={(e) => setRows(rows.map((r, j) => (j === i ? { ...r, amount: e.target.value } : r)))} />
              </div>
              <IconButton label={`Remove ${food?.name ?? 'food'}`} onClick={() => setRows(rows.filter((_, j) => j !== i))}>
                <X size={18} />
              </IconButton>
            </div>
          );
        })}

        {unused.length > 0 && (
          <Select
            label="Add a food from your library"
            value=""
            onChange={(e) => {
              const food = foods.find((f) => f.id === e.target.value);
              if (food) setRows([...rows, { food_id: food.id, amount: String(food.per_amount) }]);
            }}
            options={[{ value: '', label: 'Choose a food' }, ...unused.map((f) => ({ value: f.id, label: f.name }))]}
          />
        )}

        {built ? (
          <p className="text-label tabular-nums text-ink-2">
            Total: {total.kcal} kcal, {total.protein_g} g protein, {total.carbs_g} g carbs, {total.fat_g} g fat
          </p>
        ) : (
          <>
            <TextArea label="Food" required value={items} onChange={(e) => setItems(e.target.value)} />
            <div className="grid grid-cols-2 gap-3">
              {macroLabels.map(([key, label]) => (
                <Input key={key} label={label} type="number" min={0} value={macros[key]}
                  onChange={(e) => setMacros({ ...macros, [key]: e.target.value })} />
              ))}
            </div>
          </>
        )}
        {meal && <p className="text-caption text-ink-3">Days that already ticked this meal keep their old totals</p>}
        <Input label="Order in the day" type="number" min={0} value={order} onChange={(e) => setOrder(e.target.value)} />
        <FormActions
          pending={save.isPending || remove.isPending}
          failed={save.isError || remove.isError}
          onCancel={onClose}
          extra={meal && (
            <Button type="button" variant="destructive" onClick={() => remove.mutate(meal.id, { onSuccess: onClose })}>
              Delete meal
            </Button>
          )}
        />
      </form>
    </Modal>
  );
}
