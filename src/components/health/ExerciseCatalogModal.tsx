import { useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Plus, Search } from 'lucide-react';
import { Input, Modal, Select } from '../ui';
import { Button } from '../ui/Button';
import { cn } from '../ui/cn';
import { useSaveExercise } from '../../hooks/useWorkouts';
import {
  CATALOG_MUSCLE_FILTERS,
  searchExerciseCatalog,
  type CatalogExercise,
} from '../../data/exerciseCatalog';
import { variantsOf } from '../../data/exerciseDb';
import { useExerciseDb } from '../../hooks/useExerciseDb';
import { isOnline } from '../../lib/offlineSync';
import { DemoImage } from './DemoImage';
import { OfflineDemos } from './OfflineDemos';
import type { Exercise } from '../../types/workout';
import { ExerciseGuide } from './ExerciseGuide';

interface ExerciseCatalogModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingExercises: Exercise[];
}

const PAGE = 40;

/**
 * The full exercise database, searchable and filterable, with two-frame movement demos
 * and step-by-step technique cues. One tap imports an exercise into the user's library.
 */
export function ExerciseCatalogModal({
  isOpen,
  onClose,
  existingExercises,
}: ExerciseCatalogModalProps) {
  const save = useSaveExercise();
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<string>('All');
  const [expandedSlug, setExpandedSlug] = useState<string | null>(null);
  const [addingSlug, setAddingSlug] = useState<string | null>(null);
  const [addedLocal, setAddedLocal] = useState<Record<string, boolean>>({});
  const [brokenImg, setBrokenImg] = useState<Record<string, boolean>>({});

  const existingNames = useMemo(
    () => new Set(existingExercises.map((e) => e.name.trim().toLowerCase())),
    [existingExercises]
  );

  const [equipment, setEquipment] = useState('All');
  const [limit, setLimit] = useState(PAGE);
  const db = useExerciseDb();

  const results = useMemo(
    () => searchExerciseCatalog(query, muscle, db.data, equipment),
    [query, muscle, db.data, equipment]
  );
  const equipmentOptions = useMemo(
    () => ['All', ...[...new Set(db.data.map((e) => e.equipment))].sort()],
    [db.data]
  );
  const allDemos = useMemo(() => db.data.flatMap((e) => e.image_urls), [db.data]);

  const handleAdd = (item: CatalogExercise) => {
    setAddingSlug(item.slug);
    save.mutate(
      {
        name: item.name,
        muscle_group: item.muscle_group,
        increment_kg: item.increment_kg,
        image_urls: item.image_urls,
        instructions: item.instructions,
        primary_muscles: item.primary_muscles,
        secondary_muscles: item.secondary_muscles,
      },
      {
        onSuccess: () => {
          setAddedLocal((prev) => ({ ...prev, [item.slug]: true }));
          setAddingSlug(null);
        },
        onError: () => {
          setAddingSlug(null);
        },
      }
    );
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Exercise catalog" className="max-w-2xl">
      <div className="space-y-4">
        <div className="relative">
          <Search
            size={16}
            className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-ink-3"
            aria-hidden="true"
          />
          <Input
            aria-label="Search exercises"
            placeholder="Search by name, muscle, or equipment..."
            value={query}
            onChange={(e) => { setQuery(e.target.value); setLimit(PAGE); }}
            className="ps-9"
          />
        </div>

        {/* Muscle group filter strip */}
        <div
          data-hscroll
          className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1"
          role="tablist"
          aria-label="Filter by muscle group"
        >
          {CATALOG_MUSCLE_FILTERS.map((m) => {
            const active = muscle === m;
            return (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => { setMuscle(m); setLimit(PAGE); }}
                className={cn(
                  'shrink-0 whitespace-nowrap rounded-pill border px-3 py-1.5 text-caption font-semibold transition-colors',
                  active
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-separator bg-sunken text-ink-2 hover:text-ink'
                )}
              >
                {m}
              </button>
            );
          })}
        </div>

        <Select label="Equipment" value={equipment}
          onChange={(e) => { setEquipment(e.target.value); setLimit(PAGE); }}
          options={equipmentOptions.map((e) => ({ value: e, label: e }))} />

        {isOpen && <OfflineDemos label="Save all demos (about 160 MB)" urls={allDemos} />}

        {db.error && <p role="alert" className="text-label text-danger">The exercise database did not load.</p>}
        {!isOnline() && <p className="text-caption text-ink-3">Offline: you can browse. Connect to add exercises.</p>}

        {save.isError && (
          <p role="alert" className="text-label text-danger">
            Could not add that exercise. It may already exist in your library.
          </p>
        )}

        <p className="text-caption text-ink-3">
          {results.length} {results.length === 1 ? 'exercise' : 'exercises'} — tap any movement to preview demo & form cues.
        </p>

        <div className="divide-y divide-separator overflow-hidden rounded-card border border-separator bg-raised">
          {results.length === 0 ? (
            <p className="p-4 text-center text-label text-ink-3">No matching exercises found.</p>
          ) : (
            results.slice(0, limit).map((item) => {
              const isAdded =
                addedLocal[item.slug] || existingNames.has(item.name.trim().toLowerCase());
              const isExpanded = expandedSlug === item.slug;
              const previewThumb = item.image_urls[0];
              const fakeExercise: Exercise = {
                id: item.slug,
                name: item.name,
                muscle_group: item.muscle_group,
                increment_kg: item.increment_kg,
                image_urls: item.image_urls,
                instructions: item.instructions,
                primary_muscles: item.primary_muscles,
                secondary_muscles: item.secondary_muscles,
              };

              return (
                <div key={item.slug} className="p-3">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setExpandedSlug(isExpanded ? null : item.slug)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-start"
                      aria-expanded={isExpanded}
                    >
                      {previewThumb && !brokenImg[item.slug] ? (
                        <DemoImage
                          src={previewThumb}
                          onError={() => setBrokenImg((p) => ({ ...p, [item.slug]: true }))}
                          className="h-12 w-12 shrink-0 rounded-control bg-sunken object-cover"
                        />
                      ) : (
                        <span
                          aria-hidden="true"
                          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-control bg-sunken text-caption font-semibold text-ink-3"
                        >
                          {item.equipment.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-body font-medium text-ink">
                          {item.name}
                        </span>
                        <span className="block truncate text-caption text-ink-3">
                          {item.muscle_group} · {item.equipment} · +{item.increment_kg} kg
                        </span>
                      </span>
                      <span className="shrink-0 text-ink-3" aria-hidden="true">
                        {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                      </span>
                    </button>

                    <Button
                      type="button"
                      size="sm"
                      variant={isAdded ? 'secondary' : 'default'}
                      disabled={isAdded || addingSlug === item.slug || !isOnline()}
                      onClick={() => handleAdd(item)}
                      className="shrink-0"
                    >
                      {isAdded ? (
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

                  {isExpanded && (
                    <div className="mt-3 border-t border-separator pt-3">
                      <ExerciseGuide exercise={fakeExercise} />
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <span className="text-caption text-ink-3">Variants</span>
                        {variantsOf(item, db.data, 8).map((v) => (
                          <button
                            key={v.slug}
                            type="button"
                            onClick={() => {
                              setQuery(v.name);
                              setMuscle('All');
                              setEquipment('All');
                              setLimit(PAGE);
                              setExpandedSlug(v.slug);
                            }}
                            className="min-h-9 rounded-pill border border-separator px-3 text-caption text-ink-2"
                          >
                            {v.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
        {results.length > limit && (
          <Button type="button" variant="outline" onClick={() => setLimit(limit + PAGE)}>
            Show more
          </Button>
        )}
      </div>
    </Modal>
  );
}
