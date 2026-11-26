import { Circle, CircleCheck } from 'lucide-react';
import { cn } from '../ui/cn';
import { Card, ListRow } from '../ui/Card';
import type { PlanMeal } from '../../types/bioPlan';

const macros = (m: PlanMeal) =>
  [
    m.kcal != null && `${m.kcal} kcal`,
    m.protein_g != null && `${m.protein_g} g protein`,
    m.carbs_g != null && `${m.carbs_g} g carbs`,
    m.fat_g != null && `${m.fat_g} g fat`,
  ].filter(Boolean).join(', ');

export function MealList({ meals, onPress, hidden, eaten }: {
  meals: PlanMeal[];
  onPress?: (meal: PlanMeal) => void;
  /** Privacy mode */
  hidden?: boolean;
  /** Ids of ticked-off meals. When set, rows show a tick and pressing one toggles it. */
  eaten?: string[];
}) {
  return (
    <Card className="overflow-hidden">
      {meals.length === 0 && <ListRow title="No meals yet" />}
      {meals.map((m) => (
        <ListRow
          key={m.id}
          onPress={onPress && (() => onPress(m))}
          className="py-3"
          aria-pressed={eaten ? eaten.includes(m.id) : undefined}
          leading={eaten && (eaten.includes(m.id)
            ? <CircleCheck size={22} aria-hidden="true" className="text-success" />
            : <Circle size={22} aria-hidden="true" />)}
          trailing={m.image_url && (
            <img src={m.image_url} alt="" loading="lazy"
              className={cn('h-14 w-14 rounded-control bg-sunken object-cover', hidden && 'blur-sm')} />
          )}
          title={<span className="block whitespace-normal font-medium">{m.time_label || 'Meal'}</span>}
          subtitle={
            <span className={cn('block whitespace-normal', hidden && 'blur-sm')}>
              <span className="block text-label text-ink-2">{m.items}</span>
              {macros(m) && <span className="block tabular-nums">{macros(m)}</span>}
            </span>
          }
        />
      ))}
    </Card>
  );
}
