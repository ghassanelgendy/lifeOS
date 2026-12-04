import { useMemo, useState } from 'react';
import { ChefHat, Search } from 'lucide-react';
import { Input, Modal } from '../ui';
import { Button } from '../ui/Button';
import { Card, ListRow, SectionTitle } from '../ui/Card';
import { useDeleteFood, useFoods, useSaveFood } from '../../hooks/useFood';
import type { FoodCatalogEntry } from '../../data/foodCatalog';
import type { Food } from '../../types/bioPlan';
import { ChoiceField } from './ChoiceField';
import { UNITS } from './choices';
import { FoodSearchModal } from './FoodSearchModal';
import { FormActions } from './FormActions';
import { RecipeBuilderModal } from './RecipeBuilderModal';

/** Plan tab: searchable food library with USDA / Open Food Facts lookup and composed-dish recipe builder. */
export function FoodLibrary() {
  const library = useFoods();
  const [editing, setEditing] = useState<{ food?: Food } | null>(null);
  const [lookupOpen, setLookupOpen] = useState(false);
  const [recipeOpen, setRecipeOpen] = useState(false);
  const [search, setSearch] = useState('');
  const foods = library.data ?? [];

  const filteredFoods = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return foods;
    return foods.filter((f) => f.name.toLowerCase().includes(q));
  }, [foods, search]);

  if (library.isError) return <p role="alert" className="text-label text-danger">Foods did not load.</p>;

  return (
    <section>
      <SectionTitle>Food library</SectionTitle>

      {foods.length > 0 && (
        <div className="relative mb-3">
          <Search
            size={15}
            className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-ink-3"
            aria-hidden="true"
          />
          <Input
            aria-label="Filter your foods"
            placeholder="Filter your foods..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="ps-9"
          />
        </div>
      )}

      <Card className="overflow-hidden">
        {foods.length === 0 && (
          <ListRow
            title="No foods yet"
            subtitle="Search USDA / Open Food Facts, build a cooked dish like Shakshuka, or add manually."
          />
        )}
        {foods.length > 0 && filteredFoods.length === 0 && <ListRow title="No matching foods" />}
        {filteredFoods.map((food) => (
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

      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="default" onClick={() => setLookupOpen(true)}>
          <Search size={16} />
          Lookup USDA / Foods
        </Button>
        <Button variant="secondary" onClick={() => setRecipeOpen(true)}>
          <ChefHat size={16} />
          Build dish / recipe
        </Button>
        <Button variant="outline" onClick={() => setEditing({})}>
          New food
        </Button>
      </div>

      <FoodSearchModal
        isOpen={lookupOpen}
        onClose={() => setLookupOpen(false)}
        existingFoods={foods}
      />

      <RecipeBuilderModal
        isOpen={recipeOpen}
        onClose={() => setRecipeOpen(false)}
        libraryFoods={foods}
      />

      {editing && <FoodForm food={editing.food} onClose={() => setEditing(null)} />}
    </section>
  );
}

function FoodForm({ food, onClose }: { food?: Food; onClose: () => void }) {
  const save = useSaveFood();
  const remove = useDeleteFood();
  const [name, setName] = useState(food?.name ?? '');
  const [unit, setUnit] = useState(food?.unit ?? 'g');
  const [imageUrl, setImageUrl] = useState<string | null | undefined>(food?.image_url);
  const [pickerOpen, setPickerOpen] = useState(false);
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

  const applyLookup = (entry: FoodCatalogEntry) => {
    setName(entry.brand ? `${entry.name} (${entry.brand})` : entry.name);
    setUnit(entry.unit);
    setImageUrl(entry.image_url ?? imageUrl);
    setValues({
      per_amount: String(entry.per_amount),
      kcal: String(entry.kcal),
      protein_g: String(entry.protein_g),
      carbs_g: String(entry.carbs_g),
      fat_g: String(entry.fat_g),
    });
  };

  return (
    <>
      <Modal isOpen onClose={onClose} title={food ? 'Edit food' : 'New food'}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim() || !unit.trim()) return;
            const next = {
              unit: unit.trim(),
              per_amount: Number(values.per_amount),
              kcal: Number(values.kcal),
              protein_g: Number(values.protein_g),
              carbs_g: Number(values.carbs_g),
              fat_g: Number(values.fat_g),
            };
            const sameNutrition = !!food && name.trim() === food.name &&
              (Object.keys(next) as (keyof typeof next)[]).every((key) => next[key] === food[key]);
            save.mutate({
              id: food?.id,
              name: name.trim(),
              ...next,
              image_url: imageUrl ?? null,
              sameNutrition,
            }, { onSuccess: onClose });
          }}
        >
          {!food && (
            <Button type="button" variant="secondary" size="sm" onClick={() => setPickerOpen(true)} className="w-full">
              <Search size={14} />
              Auto-fill from USDA / Open Food Facts
            </Button>
          )}
          {imageUrl && (
            <figure>
              <img src={imageUrl} alt={name || 'Food'} className="h-40 w-full rounded-card bg-sunken object-cover" />
              {food?.image_credit && <figcaption className="pt-1 text-caption text-ink-3">Photo: {food.image_credit}</figcaption>}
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
          {food && <p className="text-caption text-ink-3">Days that already ticked a meal with this food keep their old totals</p>}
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

      <FoodSearchModal
        isOpen={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={applyLookup}
        title="Auto-fill nutrition facts"
      />
    </>
  );
}
