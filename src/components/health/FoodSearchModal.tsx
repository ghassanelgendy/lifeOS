import { useEffect, useMemo, useState } from 'react';
import { Check, Loader2, Plus, Search } from 'lucide-react';
import { Input, Modal } from '../ui';
import { Button } from '../ui/Button';
import { Segmented } from '../ui/Segmented';
import { useSaveFood } from '../../hooks/useFood';
import type { FoodCatalogEntry } from '../../data/foodCatalog';
import { searchNutrition, type NutritionSource } from '../../lib/nutritionLookup';
import type { Food } from '../../types/bioPlan';

interface FoodSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Existing user foods so we can show "Added" state in library mode. */
  existingFoods?: Food[];
  /** When provided, selecting an item calls onSelect instead of saving straight to the library. */
  onSelect?: (entry: FoodCatalogEntry) => void;
  title?: string;
}

const SOURCE_OPTIONS: { value: NutritionSource; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'starter', label: 'Staples' },
  { value: 'usda', label: 'USDA' },
  { value: 'off', label: 'Packaged' },
];

/**
 * Nutrition facts lookup combining:
 * - Instant offline Egyptian & gym staples
 * - USDA FoodData Central (raw single ingredients per 100g)
 * - Open Food Facts (packaged/branded products & barcodes)
 */
export function FoodSearchModal({
  isOpen,
  onClose,
  existingFoods = [],
  onSelect,
  title = 'Nutrition lookup',
}: FoodSearchModalProps) {
  const saveFood = useSaveFood();
  const [query, setQuery] = useState('');
  const [source, setSource] = useState<NutritionSource>('all');
  const [items, setItems] = useState<FoodCatalogEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [remoteError, setRemoteError] = useState<string | undefined>();
  const [savingId, setSavingId] = useState<string | null>(null);
  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});

  const existingNames = useMemo(
    () => new Set(existingFoods.map((f) => f.name.trim().toLowerCase())),
    [existingFoods]
  );

  useEffect(() => {
    if (!isOpen) return;
    const controller = new AbortController();
    const delay = query.trim().length >= 2 && source !== 'starter' ? 350 : 0;

    const timer = window.setTimeout(async () => {
      setLoading(true);
      setRemoteError(undefined);
      try {
        const res = await searchNutrition(query, source, controller.signal);
        if (!controller.signal.aborted) {
          setItems(res.items);
          setRemoteError(res.remoteError);
        }
      } catch {
        if (!controller.signal.aborted) {
          setRemoteError('Lookup failed. Check your connection or try Staples.');
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, delay);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [isOpen, query, source]);

  const handleAction = (entry: FoodCatalogEntry) => {
    if (onSelect) {
      onSelect(entry);
      onClose();
      return;
    }
    setSavingId(entry.id);
    saveFood.mutate(
      {
        name: entry.brand ? `${entry.name} (${entry.brand})` : entry.name,
        per_amount: entry.per_amount,
        unit: entry.unit,
        kcal: entry.kcal,
        protein_g: entry.protein_g,
        carbs_g: entry.carbs_g,
        fat_g: entry.fat_g,
        image_url: entry.image_url ?? null,
      },
      {
        onSuccess: () => {
          setAddedIds((prev) => ({ ...prev, [entry.id]: true }));
          setSavingId(null);
        },
        onError: () => {
          setSavingId(null);
        },
      }
    );
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} className="max-w-2xl">
      <div className="space-y-4">
        <div className="relative">
          <Search
            size={16}
            className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-ink-3"
            aria-hidden="true"
          />
          <Input
            aria-label="Search food or barcode"
            placeholder="Search egg, tomato, chicken, ful, or barcode..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="ps-9"
          />
        </div>

        <Segmented<NutritionSource>
          label="Nutrition database"
          value={source}
          onChange={setSource}
          options={SOURCE_OPTIONS}
          className="grid w-full grid-cols-4"
        />

        <p className="text-caption text-ink-3">
          USDA gives per-100g facts for raw ingredients; Packaged searches Open Food Facts (name or barcode).
        </p>

        {remoteError && (
          <p role="status" className="text-caption text-warning">
            {remoteError}
          </p>
        )}
        {saveFood.isError && !onSelect && (
          <p role="alert" className="text-label text-danger">
            Could not save food. A food with that name may already exist in your library.
          </p>
        )}

        <div className="divide-y divide-separator overflow-hidden rounded-card border border-separator bg-raised">
          {loading && items.length === 0 ? (
            <div className="flex items-center justify-center gap-2 p-6 text-label text-ink-3">
              <Loader2 size={16} className="animate-spin" />
              Searching nutrition databases...
            </div>
          ) : items.length === 0 ? (
            <p className="p-5 text-center text-label text-ink-3">
              {query.trim().length < 2 && source !== 'starter'
                ? 'Type at least 2 characters to search USDA or Open Food Facts.'
                : 'No matching foods found.'}
            </p>
          ) : (
            items.map((entry) => {
              const displayName = entry.brand ? `${entry.name} (${entry.brand})` : entry.name;
              const isAdded =
                !onSelect &&
                (addedIds[entry.id] || existingNames.has(displayName.trim().toLowerCase()));

              return (
                <div key={entry.id} className="flex items-center gap-3 p-3">
                  {entry.image_url && (
                    <img
                      src={entry.image_url}
                      alt=""
                      loading="lazy"
                      className="h-11 w-11 shrink-0 rounded-control bg-sunken object-cover"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-body font-medium text-ink">{entry.name}</span>
                      <span className="shrink-0 rounded-pill border border-separator bg-sunken px-2 py-0.5 text-[11px] font-medium text-ink-2">
                        {entry.source}
                      </span>
                    </div>
                    {entry.brand && (
                      <p className="truncate text-caption text-ink-3">{entry.brand}</p>
                    )}
                    <p className="mt-0.5 text-caption tabular-nums text-ink-2">
                      Per {entry.per_amount} {entry.unit}: <strong>{entry.kcal} kcal</strong> · {entry.protein_g}g P · {entry.carbs_g}g C · {entry.fat_g}g F
                    </p>
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    variant={isAdded ? 'secondary' : 'default'}
                    disabled={isAdded || savingId === entry.id}
                    onClick={() => handleAction(entry)}
                    className="shrink-0"
                  >
                    {onSelect ? (
                      'Use'
                    ) : isAdded ? (
                      <>
                        <Check size={14} />
                        Added
                      </>
                    ) : (
                      <>
                        <Plus size={14} />
                        Add
                      </>
                    )}
                  </Button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </Modal>
  );
}
