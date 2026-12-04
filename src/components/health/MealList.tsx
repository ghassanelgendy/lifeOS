import { Circle, CircleCheck } from 'lucide-react';
import { Button } from '../ui/Button';
import { cn } from '../ui/cn';
import { Card, ListRow } from '../ui/Card';
import { foodName, unitName } from '../../lib/foodNames';
import { portionMacros } from '../../lib/nutrition';
import { useUIStore } from '../../stores/useUIStore';
import type { MealItem, PlanMeal } from '../../types/bioPlan';

const macros = (m: PlanMeal) =>
  [
    m.kcal != null && `${m.kcal} kcal`,
    m.protein_g != null && `${m.protein_g} g protein`,
    m.carbs_g != null && `${m.carbs_g} g carbs`,
    m.fat_g != null && `${m.fat_g} g fat`,
  ].filter(Boolean).join(', ');

/** One food of a meal: photo, name, amount and what it adds. */
function FoodRow({ item }: { item: MealItem }) {
  const share = portionMacros([item]);
  const language = useUIStore((s) => s.language);
  return (
    <li className="flex items-center gap-3 border-t border-separator px-4 py-2">
      {item.food.image_url ? (
        <img src={item.food.image_url} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded-control bg-sunken object-cover" />
      ) : (
        <span aria-hidden="true" className="h-12 w-12 shrink-0 rounded-control bg-sunken" />
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-body text-ink">{foodName(item.food.name, language)}</span>
        <span className="block text-caption tabular-nums text-ink-3">{item.amount} {unitName(item.food.unit, language)}</span>
      </span>
      <span className="shrink-0 text-end text-caption tabular-nums text-ink-3">
        <span className="block text-label text-ink-2">{share.kcal} kcal</span>
        <span className="block">{share.protein_g} g protein</span>
      </span>
    </li>
  );
}

export function MealList({ meals, onPress, hidden, eaten, overlaid, onReset, onSwap }: {
  meals: PlanMeal[];
  onPress?: (meal: PlanMeal) => void;
  /** Privacy mode */
  hidden?: boolean;
  /** Ids of ticked-off meals. When set, rows show a tick and pressing one toggles it. */
  eaten?: string[];
  /** Ids of meals swapped for this day. */
  overlaid?: string[];
  onReset?: (meal: PlanMeal) => void;
  onSwap?: (meal: PlanMeal) => void;
}) {
  if (meals.length === 0) {
    return <Card className="overflow-hidden"><ListRow title="No meals yet" /></Card>;
  }
  return (
    <div className="space-y-3">
      {meals.map((m) => {
        const foods = m.meal_items ?? [];
        const isOverlaid = overlaid?.includes(m.id) ?? false;
        const showFooter = Boolean(onSwap) || Boolean(onReset && isOverlaid);
        return (
          <Card key={m.id} className="overflow-hidden">
            <ListRow
              onPress={onPress && (() => onPress(m))}
              className="py-3"
              aria-pressed={eaten ? eaten.includes(m.id) : undefined}
              leading={eaten && (eaten.includes(m.id)
                ? <CircleCheck size={22} aria-hidden="true" className="text-success" />
                : <Circle size={22} aria-hidden="true" />)}
              // A meal without separate foods shows its own photo instead.
              trailing={foods.length === 0 && m.image_url && (
                <img src={m.image_url} alt="" loading="lazy"
                  className={cn('h-14 w-14 rounded-control bg-sunken object-cover', hidden && 'blur-sm')} />
              )}
              title={<span className="block whitespace-normal font-semibold">{m.time_label || 'Meal'}</span>}
              subtitle={
                <span className={cn('block whitespace-normal', hidden && 'blur-sm')}>
                  {foods.length === 0 && <span className="block text-label text-ink-2">{m.items}</span>}
                  {macros(m) && <span className="block tabular-nums">{macros(m)}</span>}
                </span>
              }
            />
            {foods.length > 0 && (
              <ul aria-label={`Foods in ${m.time_label || 'this meal'}`} className={cn(hidden && 'blur-sm')}>
                {foods.map((item) => <FoodRow key={item.food_id} item={item} />)}
              </ul>
            )}
            {m.note && (
              <p className={cn('border-t border-separator px-4 py-2 text-caption text-ink-3', hidden && 'blur-sm')}>{m.note}</p>
            )}
            {showFooter && (
              <div className="flex flex-wrap items-center gap-2 border-t border-separator px-4 py-2">
                {isOverlaid && <span className="text-caption text-ink-3">Different meal for this day</span>}
                {onSwap && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => onSwap(m)}>
                    Swap
                  </Button>
                )}
                {onReset && isOverlaid && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => onReset(m)}>
                    Reset to plan meal
                  </Button>
                )}
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
}
