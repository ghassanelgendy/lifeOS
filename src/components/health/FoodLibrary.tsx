import { useState } from 'react';
import { Input, Modal } from '../ui';
import { Button } from '../ui/Button';
import { Card, ListRow, SectionTitle } from '../ui/Card';
import { useDeleteFood, useFoods, useSaveFood } from '../../hooks/useFood';
import type { Food } from '../../types/bioPlan';
import { ChoiceField } from './ChoiceField';
import { UNITS } from './choices';
import { FormActions } from './FormActions';

/** Plan tab: the foods that meals are built from. */
export function FoodLibrary() {
  const library = useFoods();
  const [editing, setEditing] = useState<{ food?: Food } | null>(null);
  const foods = library.data ?? [];

  if (library.isError) return <p role="alert" className="text-label text-danger">Foods did not load.</p>;

  return (
    <section>
      <SectionTitle>Food library</SectionTitle>
      <Card className="overflow-hidden">
        {foods.length === 0 && <ListRow title="No foods yet" />}
        {foods.map((food) => (
          <ListRow
            key={food.id}
            className="py-3"
            leading={food.image_url && (
              <img src={food.image_url} alt="" loading="lazy" className="h-12 w-12 rounded-control bg-sunken object-cover" />
            )}
            title={food.name}
            subtitle={
              <span className="block whitespace-normal tabular-nums">
                Per {food.per_amount} {food.unit}: {food.kcal} kcal, {food.protein_g} g protein, {food.carbs_g} g carbs, {food.fat_g} g fat
              </span>
            }
            onPress={() => setEditing({ food })}
          />
        ))}
      </Card>
      <Button variant="outline" className="mt-3" onClick={() => setEditing({})}>New food</Button>
      {editing && <FoodForm food={editing.food} onClose={() => setEditing(null)} />}
    </section>
  );
}

function FoodForm({ food, onClose }: { food?: Food; onClose: () => void }) {
  const save = useSaveFood();
  const remove = useDeleteFood();
  const [name, setName] = useState(food?.name ?? '');
  const [unit, setUnit] = useState(food?.unit ?? 'g');
  const [values, setValues] = useState({
    per_amount: String(food?.per_amount ?? 100),
    kcal: String(food?.kcal ?? ''),
    protein_g: String(food?.protein_g ?? ''),
    carbs_g: String(food?.carbs_g ?? ''),
    fat_g: String(food?.fat_g ?? ''),
  });
  const field = (key: keyof typeof values, label: string, min = 0) => (
    <Input label={label} type="number" inputMode="decimal" required min={min} step="0.01" value={values[key]}
      onChange={(e) => setValues({ ...values, [key]: e.target.value })} />
  );

  return (
    <Modal isOpen onClose={onClose} title={food ? 'Edit food' : 'New food'}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim() || !unit.trim()) return;
          save.mutate({
            id: food?.id,
            name: name.trim(),
            unit: unit.trim(),
            per_amount: Number(values.per_amount),
            kcal: Number(values.kcal),
            protein_g: Number(values.protein_g),
            carbs_g: Number(values.carbs_g),
            fat_g: Number(values.fat_g),
          }, { onSuccess: onClose });
        }}
      >
        {food?.image_url && (
          <figure>
            <img src={food.image_url} alt={food.name} className="h-40 w-full rounded-card bg-sunken object-cover" />
            {food.image_credit && <figcaption className="pt-1 text-caption text-ink-3">Photo: {food.image_credit}</figcaption>}
          </figure>
        )}
        <Input label="Name" required value={name} onChange={(e) => setName(e.target.value)} />
        <div className="grid grid-cols-2 gap-3">
          {field('per_amount', 'Values are for', 0.01)}
          <ChoiceField label="Unit" required options={UNITS} value={unit} onChange={setUnit} />
          {field('kcal', 'Calories (kcal)')}
          {field('protein_g', 'Protein (g)')}
          {field('carbs_g', 'Carbs (g)')}
          {field('fat_g', 'Fat (g)')}
        </div>
        {remove.isError && (
          <p role="alert" className="text-label text-danger">Not deleted. Remove this food from your meals first.</p>
        )}
        <FormActions
          pending={save.isPending || remove.isPending}
          failed={save.isError}
          onCancel={onClose}
          extra={food && (
            <Button type="button" variant="destructive" onClick={() => remove.mutate(food.id, { onSuccess: onClose })}>
              Delete food
            </Button>
          )}
        />
      </form>
    </Modal>
  );
}
