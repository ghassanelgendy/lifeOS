import { useState } from 'react';
import { addDays, format, parseISO } from 'date-fns';
import { Input, Modal } from '../ui';
import { Button } from '../ui/Button';
import { Card, ListRow, SectionTitle } from '../ui/Card';
import { Segmented } from '../ui/Segmented';
import { Switch } from '../ui/Switch';
import { cn } from '../ui/cn';
import { useDayOverrides } from '../../hooks/useBioPlan';
import { useDayMeals } from '../../hooks/useDayMeals';
import {
  useCreateGroceryList, useDeleteGroceryItem, useFillGroceryItems, useGroceryItems,
  useGroceryRuns, useSaveGroceryItem, useStopRepeat,
} from '../../hooks/useGrocery';
import { useFoods } from '../../hooks/useFood';
import { fillFromNeeds, periodEnd, periodFactor, scaled, totalPrice, weeklyNeeds } from '../../lib/grocery';
import { useUIStore } from '../../stores/useUIStore';
import type { TrainingPlan } from '../../types/bioPlan';
import type { GroceryItem, GroceryPeriod } from '../../types/grocery';
import { ChoiceField } from './ChoiceField';
import { UNITS } from './choices';
import { FormActions } from './FormActions';

const iso = (d: Date) => format(d, 'yyyy-MM-dd');
const PERIODS: { value: GroceryPeriod; label: string }[] = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'biweekly', label: '2 weeks' },
  { value: 'monthly', label: 'Monthly' },
];

export function GroceryView({ plan }: { plan: TrainingPlan }) {
  const privacy = useUIStore((s) => s.privacyMode);
  const [today] = useState(() => iso(new Date()));
  const [start, setStart] = useState(today);
  const [period, setPeriod] = useState<GroceryPeriod>('weekly');
  const [repeat, setRepeat] = useState(true);
  const [editing, setEditing] = useState<{ item?: GroceryItem } | null>(null);

  // An emptied date field falls back to today.
  const from = start || today;
  const date = parseISO(from);
  const factor = periodFactor(date, period);

  const list = useGroceryItems();
  const runs = useGroceryRuns(today);
  const overrides = useDayOverrides(from, iso(addDays(date, 6)));
  const dayMeals = useDayMeals(from, iso(addDays(date, 6)));
  const fill = useFillGroceryItems();
  const create = useCreateGroceryList();
  const stop = useStopRepeat();

  const items = list.data ?? [];
  const total = totalPrice(items, factor);
  const needs = weeklyNeeds(plan, date, overrides.data, dayMeals.data?.rows);

  if (list.isError) return <p role="alert" className="text-label text-danger">The grocery list did not load.</p>;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <section className="min-w-0">
        <SectionTitle>Shopping task</SectionTitle>
        <Card className="space-y-4 p-4">
          <Input label="First day" type="date" required value={start}
            onChange={(e) => { setStart(e.target.value); create.reset(); }} />
          <Segmented<GroceryPeriod> label="How long it covers" value={period}
            onChange={(p) => { setPeriod(p); create.reset(); }} options={PERIODS} />
          <div className="flex items-center justify-between gap-3">
            <p className="min-w-0 text-body text-ink-2">Make the next one when I tick this off</p>
            <Switch label="Repeat the shopping task" checked={repeat} onChange={setRepeat} />
          </div>
          <p className={cn('text-label tabular-nums text-ink-2', privacy && 'blur-sm')}>
            {format(date, 'd MMM')} to {format(addDays(periodEnd(date, period), -1), 'd MMM')}
            {total != null && `, about ${total} EGP`}
          </p>
          <Button disabled={items.length === 0 || create.isPending}
            onClick={() => create.mutate({ start: from, period, repeat })}>
            Create shopping task
          </Button>
          {create.isSuccess && (
            <p role="status" className="text-label text-ink-2">
              {create.data
                ? 'Added to your Grocery list in Tasks.'
                : 'A shopping task already covers some of these days. Nothing was added.'}
            </p>
          )}
          {create.isError && <p role="alert" className="text-label text-danger">The task was not created. Try again.</p>}
        </Card>

        {(runs.data?.length ?? 0) > 0 && (
          <Card className="mt-3 overflow-hidden">
            {runs.data!.map((run) => (
              <ListRow
                key={run.id}
                className="py-3"
                title={`${format(parseISO(run.period_start), 'd MMM')} to ${format(addDays(parseISO(run.period_end), -1), 'd MMM')}`}
                subtitle={run.repeat ? 'Repeats' : 'Does not repeat'}
                trailing={run.repeat && (
                  <Button variant="ghost" disabled={stop.isPending} onClick={() => stop.mutate(run.id)}>Stop repeating</Button>
                )}
              />
            ))}
          </Card>
        )}
        {(runs.isError || stop.isError) && (
          <p role="alert" className="pt-2 text-label text-danger">Shopping tasks did not sync. Try again.</p>
        )}
      </section>

      <section className="min-w-0">
        <SectionTitle>{period === 'weekly' ? 'Items for a week' : 'Items for these days'}</SectionTitle>
        <Card className="overflow-hidden">
          {items.length === 0 && <ListRow title="No items yet" />}
          {items.map((item) => (
            <ListRow
              key={item.id}
              className="py-3"
              title={<span className="block whitespace-normal">{item.name}</span>}
              subtitle={
                <span className={cn('block whitespace-normal tabular-nums', privacy && 'blur-sm')}>
                  {scaled(item.quantity, factor)} {item.unit}
                  {item.price_egp != null && `, about ${Math.round(item.price_egp * factor)} EGP`}
                </span>
              }
              onPress={() => setEditing({ item })}
            />
          ))}
        </Card>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setEditing({})}>Add item</Button>
          <Button variant="ghost"
            disabled={needs.length === 0 || !list.data || !overrides.data || !dayMeals.data || dayMeals.isError || fill.isPending}
            onClick={() => fill.mutate(fillFromNeeds(needs, items))}>
            Fill from meals
          </Button>
        </div>
        <p className="pt-2 text-caption text-ink-3">
          {needs.length === 0
            ? 'To fill from meals, build your meals from foods in the Plan tab.'
            : 'Filling sets weekly amounts as written in your meals. Check cooked and raw weights.'}
        </p>
        {dayMeals.isError && <p role="alert" className="pt-2 text-label text-danger">Day meals did not load.</p>}
        {fill.isError && <p role="alert" className="pt-2 text-label text-danger">Items were not filled. Try again.</p>}
      </section>

      {editing && <ItemForm item={editing.item} onClose={() => setEditing(null)} />}
    </div>
  );
}

function ItemForm({ item, onClose }: { item?: GroceryItem; onClose: () => void }) {
  const save = useSaveGroceryItem();
  const remove = useDeleteGroceryItem();
  const foods = useFoods();
  const [name, setName] = useState(item?.name ?? '');
  const [quantity, setQuantity] = useState(String(item?.quantity ?? ''));
  const [unit, setUnit] = useState(item?.unit ?? 'g');
  const [price, setPrice] = useState(String(item?.price_egp ?? ''));

  return (
    <Modal isOpen onClose={onClose} title={item ? 'Edit item' : 'Add item'}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim() || !unit.trim()) return;
          save.mutate({
            id: item?.id,
            name: name.trim(),
            quantity: Number(quantity),
            unit: unit.trim(),
            price_egp: price.trim() === '' ? null : Number(price),
          }, { onSuccess: onClose });
        }}
      >
        <ChoiceField label="Item" required value={name} onChange={setName}
          options={(foods.data ?? []).map((f) => f.name)} />
        <div className="grid grid-cols-2 gap-3">
          <Input label="Amount for a week" type="number" inputMode="decimal" required min={0.01} step="0.01"
            value={quantity} onChange={(e) => setQuantity(e.target.value)} />
          <ChoiceField label="Unit" required options={UNITS} value={unit} onChange={setUnit} />
        </div>
        <Input label="Price of that amount, EGP (optional)" type="number" inputMode="decimal" min={0} step="0.01"
          value={price} onChange={(e) => setPrice(e.target.value)} />
        <FormActions
          pending={save.isPending || remove.isPending}
          failed={save.isError || remove.isError}
          onCancel={onClose}
          extra={item && (
            <Button type="button" variant="destructive" onClick={() => remove.mutate(item.id, { onSuccess: onClose })}>
              Delete item
            </Button>
          )}
        />
      </form>
    </Modal>
  );
}
