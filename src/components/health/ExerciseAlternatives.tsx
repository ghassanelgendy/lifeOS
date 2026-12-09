import { useMemo, useState } from 'react';
import { Input, Modal, Select } from '../ui';
import { Button } from '../ui/Button';
import { Segmented } from '../ui/Segmented';
import { searchExerciseCatalog, type CatalogExercise } from '../../data/exerciseCatalog';
import { groupedAlternativesFor, resolveTarget } from '../../data/exerciseDb';
import { areaLabel, regionOf, SPECIFIC_MUSCLE_OPTIONS } from '../../data/muscles';
import { useExerciseDb } from '../../hooks/useExerciseDb';
import { useEnsureExercise } from '../../hooks/useWorkouts';
import { isOnline } from '../../lib/offlineSync';
import type { Exercise } from '../../types/workout';
import { DemoImage } from './DemoImage';
import { ExerciseGuide } from './ExerciseGuide';

const PAGE = 30;
type AlternativeScope = 'exact' | 'muscle';

export function ExerciseAlternatives({
  target,
  library,
  excludeIds,
  modes,
  onPick,
  onClose,
}: {
  target: Exercise;
  library: Exercise[];
  excludeIds: string[];
  modes: ('day' | 'plan')[];
  onPick: (exerciseId: string, mode: 'day' | 'plan') => Promise<void> | void;
  onClose: () => void;
}) {
  const db = useExerciseDb();
  const ensureExercise = useEnsureExercise();

  const [chosenMuscle, setChosenMuscle] = useState('');
  const [scope, setScope] = useState<AlternativeScope>('exact');
  const [query, setQuery] = useState('');
  const [equipment, setEquipment] = useState('All');
  const [limit, setLimit] = useState(PAGE);
  const [expandedSlug, setExpandedSlug] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);

  const resolved = useMemo(
    () => (db.data.length > 0 ? resolveTarget(target, db.data) : null),
    [target, db.data]
  );

  const effectiveTarget = useMemo<CatalogExercise | null>(() => {
    if (resolved) return resolved;
    if (!chosenMuscle) return null;
    return {
      slug: `saved-${target.id}`,
      name: target.name,
      muscle_group: chosenMuscle,
      equipment: 'Other',
      increment_kg: target.increment_kg,
      primary_muscles: [chosenMuscle.toLowerCase()],
      secondary_muscles: [],
      instructions: target.instructions ?? [],
      image_urls: target.image_urls ?? [],
    };
  }, [resolved, chosenMuscle, target]);

  const excludedNames = useMemo(() => {
    const excludeSet = new Set(excludeIds);
    const names = new Set<string>([target.name.trim().toLowerCase()]);
    for (const ex of library) {
      if (excludeSet.has(ex.id)) {
        names.add(ex.name.trim().toLowerCase());
      }
    }
    return names;
  }, [excludeIds, library, target.name]);

  const libraryByName = useMemo(
    () => new Map(library.map((e) => [e.name.trim().toLowerCase(), e.id])),
    [library]
  );

  const grouped = useMemo(() => {
    if (!effectiveTarget) return null;
    const raw = groupedAlternativesFor(effectiveTarget, db.data);
    const keep = (items: CatalogExercise[]) =>
      items.filter((item) => !excludedNames.has(item.name.trim().toLowerCase()));
    return {
      ...raw,
      exactArea: keep(raw.exactArea),
      sameMuscleOther: keep(raw.sameMuscleOther),
      secondary: keep(raw.secondary),
    };
  }, [effectiveTarget, db.data, excludedNames]);

  const activeScope: AlternativeScope =
    grouped && grouped.exactArea.length > 0 ? scope : 'muscle';

  const list = useMemo(() => {
    if (!grouped) return [];
    if (activeScope === 'exact' && grouped.exactArea.length > 0) {
      return grouped.exactArea;
    }
    const primaryCombined = [...grouped.exactArea, ...grouped.sameMuscleOther];
    return primaryCombined.length > 0 ? primaryCombined : grouped.secondary;
  }, [grouped, activeScope]);

  const equipmentOptions = useMemo(
    () => ['All', ...[...new Set(list.map((e) => e.equipment))].sort()],
    [list]
  );

  const filtered = useMemo(
    () => searchExerciseCatalog(query, 'All', list, equipment),
    [query, list, equipment]
  );

  const online = isOnline();

  const handlePick = async (item: CatalogExercise, mode: 'day' | 'plan') => {
    if (pending) return;
    const existingId = libraryByName.get(item.name.trim().toLowerCase());
    if (mode === 'plan' && !isOnline()) return;
    if (!existingId && !isOnline()) return;
    setPending(true);
    setError(false);
    try {
      const id = existingId ?? (await ensureExercise.mutateAsync(item));
      await onPick(id, mode);
      onClose();
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  };

  const formatItemSubtitle = (item: CatalogExercise): string => {
    const primary = item.primary_muscles[0] ?? item.muscle_group;
    const region = primary ? regionOf(item.name, primary) : undefined;
    const area = primary ? areaLabel(primary, region) : item.muscle_group;
    const mechanic = item.mechanic
      ? item.mechanic[0].toUpperCase() + item.mechanic.slice(1)
      : null;
    return [area, item.equipment, mechanic].filter(Boolean).join(' · ');
  };

  return (
    <Modal isOpen onClose={onClose} title="Alternatives" className="max-w-2xl">
      <div className="space-y-4">
        {db.error ? (
          <p role="alert" className="text-label text-danger">
            Exercises did not load
          </p>
        ) : db.data.length === 0 ? (
          <p className="text-label text-ink-3">Loading exercises</p>
        ) : (
          <>
            {!resolved && (
              <Select
                label="Muscle"
                value={chosenMuscle}
                onChange={(e) => {
                  setChosenMuscle(e.target.value);
                  setScope('exact');
                  setEquipment('All');
                  setLimit(PAGE);
                  setExpandedSlug(null);
                  setError(false);
                }}
                options={[
                  { value: '', label: 'Select' },
                  ...SPECIFIC_MUSCLE_OPTIONS.map((m) => ({ value: m, label: m })),
                ]}
              />
            )}

            {effectiveTarget && grouped && (
              <>
                <div className="rounded-control border border-separator bg-sunken/60 px-3 py-2 text-label text-ink-2">
                  <span>{`Replacing ${target.name} · Targets `}</span>
                  <strong className="font-semibold text-ink">{grouped.areaTitle}</strong>
                </div>

                {grouped.targetRegion && grouped.sameMuscleOther.length > 0 && (
                  <Segmented<AlternativeScope>
                    label="Target area filter"
                    value={activeScope}
                    onChange={(next) => {
                      setScope(next);
                      setEquipment('All');
                      setLimit(PAGE);
                      setExpandedSlug(null);
                    }}
                    options={[
                      {
                        value: 'exact',
                        label: `${grouped.areaTitle} (${grouped.exactArea.length})`,
                      },
                      {
                        value: 'muscle',
                        label: `All ${grouped.muscleTitle} (${grouped.exactArea.length + grouped.sameMuscleOther.length})`,
                      },
                    ]}
                  />
                )}

                <Input
                  label="Search exercises"
                  placeholder="Search exercises"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setLimit(PAGE);
                  }}
                />

                <Select
                  label="Equipment"
                  value={equipment}
                  onChange={(e) => {
                    setEquipment(e.target.value);
                    setLimit(PAGE);
                  }}
                  options={equipmentOptions.map((e) => ({ value: e, label: e }))}
                />

                <p className="text-caption text-ink-3">{`${filtered.length} alternatives`}</p>

                <div className="divide-y divide-separator overflow-hidden rounded-card border border-separator bg-raised">
                  {filtered.length === 0 ? (
                    <p className="p-4 text-center text-label text-ink-3">No alternatives found</p>
                  ) : (
                    filtered.slice(0, limit).map((item) => {
                      const isExpanded = expandedSlug === item.slug;
                      const existingId = libraryByName.get(item.name.trim().toLowerCase());
                      return (
                        <div key={item.slug}>
                          <button
                            type="button"
                            aria-expanded={isExpanded}
                            onClick={() => {
                              setExpandedSlug(isExpanded ? null : item.slug);
                              setError(false);
                            }}
                            className="flex min-h-14 w-full items-center gap-3 p-3 text-start"
                          >
                            {item.image_urls[0] && (
                              <DemoImage
                                src={item.image_urls[0]}
                                width={56}
                                height={56}
                                className="h-14 w-14 shrink-0 rounded-control bg-sunken object-cover"
                              />
                            )}
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-body font-medium text-ink">
                                {item.name}
                              </span>
                              <span className="block truncate text-caption text-ink-3">
                                {formatItemSubtitle(item)}
                              </span>
                            </span>
                          </button>

                          {isExpanded && (
                            <div className="space-y-3 border-t border-separator p-3">
                              <ExerciseGuide
                                key={item.slug}
                                exercise={{
                                  id: item.slug,
                                  name: item.name,
                                  muscle_group: item.muscle_group,
                                  increment_kg: item.increment_kg,
                                  image_urls: item.image_urls,
                                  instructions: item.instructions,
                                  primary_muscles: item.primary_muscles,
                                  secondary_muscles: item.secondary_muscles,
                                }}
                              />
                              <div className="flex flex-wrap gap-2">
                                {modes.map((mode) => {
                                  const label = mode === 'day' ? 'Just this day' : 'Replace in plan';
                                  const disabled =
                                    pending || (mode === 'plan' && !online) || (!existingId && !online);
                                  return (
                                    <Button
                                      key={mode}
                                      type="button"
                                      variant={mode === 'day' ? 'default' : 'outline'}
                                      disabled={disabled}
                                      onClick={() => void handlePick(item, mode)}
                                    >
                                      {label}
                                    </Button>
                                  );
                                })}
                              </div>
                              {error && (
                                <p role="alert" className="text-label text-danger">
                                  Not changed. Try again.
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {filtered.length > limit && (
                  <Button type="button" variant="outline" onClick={() => setLimit((n) => n + PAGE)}>
                    Show more
                  </Button>
                )}
              </>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
