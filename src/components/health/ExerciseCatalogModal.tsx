import { useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Plus, Search } from 'lucide-react';
import { Input, Modal } from '../ui';
import { Button } from '../ui/Button';
import { cn } from '../ui/cn';
import { useSaveExercise } from '../../hooks/useWorkouts';
import {
  CATALOG_MUSCLE_FILTERS,
  searchExerciseCatalog,
  type CatalogExercise,
} from '../../data/exerciseCatalog';
import type { Exercise } from '../../types/workout';
import { ExerciseGuide } from './ExerciseGuide';

interface ExerciseCatalogModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingExercises: Exercise[];
}

/**
 * Searchable, muscle-filterable starter gym library with two-frame movement demos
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

  const results = useMemo(() => searchExerciseCatalog(query, muscle), [query, muscle]);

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
            onChange={(e) => setQuery(e.target.value)}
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
                onClick={() => setMuscle(m)}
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
            results.map((item) => {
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
                        <img
                          src={previewThumb}
                          alt=""
                          loading="lazy"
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
                      disabled={isAdded || addingSlug === item.slug}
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
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </Modal>
  );
}
