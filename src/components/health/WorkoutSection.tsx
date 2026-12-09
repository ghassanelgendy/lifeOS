import { useEffect, useMemo, useRef, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { Check, Flame, X } from 'lucide-react';
import { Input, Modal, Select } from '../ui';
import { Button } from '../ui/Button';
import { Card, ListRow, SectionTitle } from '../ui/Card';
import { cn } from '../ui/cn';
import type { CatalogExercise } from '../../data/exerciseCatalog';
import { areaLabel, canonicalMuscle, musclesForGroup, regionOf } from '../../data/muscles';
import { useExerciseDb } from '../../hooks/useExerciseDb';
import {
  useDayLogs, useExercises, useExerciseStats, usePlanExercises, useSaveSets, useSaveSlot, useSetLogs,
} from '../../hooks/useWorkouts';
import {
  describeMax, describeSets, describeSlot, formatSetDate, isWarmupSlot, lastSession,
  pickLatestSession, setsOn, slotsFor, suggestWarmupBlock, suggestWarmupSets, suggestWeight,
} from '../../lib/workout';
import { useDaySwapStore } from '../../stores/useDaySwapStore';
import { useUIStore } from '../../stores/useUIStore';
import { useWarmupStore } from '../../stores/useWarmupStore';
import type { Exercise, ExerciseMax, PlanExercise, SetLog } from '../../types/workout';
import { DemoImage } from './DemoImage';
import { ExerciseAlternatives } from './ExerciseAlternatives';
import { ExerciseGuide } from './ExerciseGuide';
import { FormActions } from './FormActions';
import { toExercise } from './ProgramsModal';
import { RestBar, useRestTimer, type Rest } from './RestTimer';

const wKey = (workout: string) => workout.trim().toLowerCase();

function exerciseAreaInfo(ex: Exercise) {
  const primaryWord = ex.primary_muscles?.[0] ?? musclesForGroup(ex.muscle_group ?? '')[0] ?? ex.muscle_group ?? '';
  const parsed = canonicalMuscle(primaryWord);
  const region = regionOf(ex.name, primaryWord) ?? canonicalMuscle(ex.muscle_group ?? '').region;
  return { main: parsed.muscle, region, label: areaLabel(parsed.muscle, region) };
}

function quickSwapOptionsForExercise(current: Exercise, available: Exercise[]) {
  const targetInfo = exerciseAreaInfo(current);
  if (!targetInfo.main) {
    return [{ value: current.id, label: current.name }];
  }
  const exact: Exercise[] = [];
  const sameMuscle: Exercise[] = [];
  for (const candidate of available) {
    if (candidate.id === current.id) continue;
    const info = exerciseAreaInfo(candidate);
    if (info.main !== targetInfo.main) continue;
    if (targetInfo.region && info.region === targetInfo.region) {
      exact.push(candidate);
    } else {
      sameMuscle.push(candidate);
    }
  }
  return [
    { value: current.id, label: current.name },
    ...exact.map((x) => ({ value: x.id, label: x.name })),
    ...sameMuscle.map((x) => {
      const info = exerciseAreaInfo(x);
      return { value: x.id, label: targetInfo.region ? `${x.name} (${info.label})` : x.name };
    }),
  ];
}

function altButtonLabelFor(ex: Exercise) {
  const info = exerciseAreaInfo(ex);
  return info.main ? `Find ${info.label} alternatives` : 'Find alternatives';
}

/** The exercises of one date's workout, with warm-ups, all-time max, last-time values and set logging. */
export function WorkoutSection({ workout, date, canLog, onSetsSaved }: {
  workout: string;
  date: string;
  canLog: boolean;
  /** Saving any set marks the workout done; removing sets never unmarks it. */
  onSetsSaved?: () => void;
}) {
  const privacy = useUIStore((s) => s.privacyMode);
  const library = useExercises();
  const planned = usePlanExercises();
  const dayLogs = useDayLogs(date);
  const db = useExerciseDb();
  const saveSlot = useSaveSlot();
  const swaps = useDaySwapStore((s) => s.swaps);
  const setSwap = useDaySwapStore((s) => s.setSwap);
  const clearSwapsFrom = useDaySwapStore((s) => s.clearSwapsFrom);
  const dismissedBlocks = useWarmupStore((s) => s.dismissedBlocks);
  const checkedBlockItems = useWarmupStore((s) => s.checkedBlockItems);
  const setBlockDismissed = useWarmupStore((s) => s.setBlockDismissed);
  const toggleBlockItem = useWarmupStore((s) => s.toggleBlockItem);
  const [open, setOpen] = useState<string | null>(null);
  const [altSlotId, setAltSlotId] = useState<string | null>(null);
  const [warmupGuide, setWarmupGuide] = useState<CatalogExercise | null>(null);
  const rest = useRestTimer();

  const exercises = library.data ?? [];
  const slots = slotsFor(planned.data ?? [], workout);
  // A slot shows what was already logged for it, else today's swap (if still in library), else the planned exercise.
  const exerciseOf = (slot: PlanExercise) => {
    const logged = dayLogs.data?.find((l) => l.plan_exercise_id === slot.id)?.exercise_id;
    if (logged) return logged;
    const swapped = swaps[`${date}:${slot.id}`];
    if (swapped && exercises.some((e) => e.id === swapped)) return swapped;
    return slot.exercise_id;
  };
  const activeExerciseIds = slots.map(exerciseOf);
  const logs = useSetLogs(activeExerciseIds, date);
  const stats = useExerciseStats(activeExerciseIds, date);
  const failed = library.isError || planned.isError || dayLogs.isError || logs.isError;
  const referenceYear = parseISO(date).getFullYear();

  const statsFor = (exerciseId: string): { last: SetLog[]; max: ExerciseMax | null } => {
    const windowLogs = logs.data ?? [];
    const server = !stats.isError ? stats.data?.[exerciseId] : undefined;
    const last = pickLatestSession(lastSession(windowLogs, exerciseId, date), server?.last ?? []);
    const max = server?.max ?? null;
    return { last, max };
  };

  const workoutExercises = useMemo(() => {
    const nonWarmup = slots
      .filter((s) => !isWarmupSlot(s))
      .map((s) => exercises.find((e) => e.id === exerciseOf(s)))
      .filter((e): e is Exercise => Boolean(e));
    return nonWarmup;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slots, exercises, dayLogs.data, swaps, date]);

  const suggestedWarmup = useMemo(
    () => (workoutExercises.length > 0 ? suggestWarmupBlock(workoutExercises, db.data, 3) : []),
    [workoutExercises, db.data],
  );
  const warmupDismissed = Boolean(dismissedBlocks[`${date}:${wKey(workout)}`]);

  const openSlot = slots.find((s) => s.id === open);
  const openExercise = openSlot && exercises.find((e) => e.id === exerciseOf(openSlot));
  const openStats = openExercise ? statsFor(openExercise.id) : { last: [], max: null };
  const altSlot = slots.find((s) => s.id === altSlotId);
  const altExercise = altSlot && exercises.find((e) => e.id === exerciseOf(altSlot));
  const altDone = altSlot ? setsOn(logs.data ?? [], exerciseOf(altSlot), date) : [];
  const altExcludeIds = altSlot
    ? [
        ...new Set([
          ...slots.filter((s) => s.id !== altSlot.id).flatMap((s) => [exerciseOf(s), s.exercise_id]),
          exerciseOf(altSlot),
        ]),
      ]
    : [];

  return (
    <section className="space-y-4">
      {suggestedWarmup.length > 0 && (
        warmupDismissed ? (
          <div className="flex items-center justify-between gap-2 px-1">
            <button
              type="button"
              onClick={() => setBlockDismissed(date, workout, false)}
              className="inline-flex items-center gap-1.5 text-caption font-medium text-ink-3 underline underline-offset-2 hover:text-ink"
            >
              <Flame size={13} aria-hidden="true" />
              Show warm-up
            </button>
          </div>
        ) : (
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <SectionTitle className="mb-0">Suggested warm-up</SectionTitle>
              <button
                type="button"
                onClick={() => setBlockDismissed(date, workout, true)}
                className="inline-flex items-center gap-1 text-caption font-medium text-ink-3 hover:text-ink"
              >
                <X size={13} aria-hidden="true" />
                Dismiss
              </button>
            </div>
            <Card className="overflow-hidden">
              {suggestedWarmup.map((item) => {
                const checked = Boolean(checkedBlockItems[`${date}:${wKey(workout)}:${item.slug}`]);
                return (
                  <div
                    key={item.slug}
                    className="flex items-center gap-3 border-b border-separator px-3 py-2.5 last:border-b-0"
                  >
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      aria-label={item.name}
                      onClick={() => toggleBlockItem(date, workout, item.slug)}
                      className={cn(
                        'flex h-6 w-6 shrink-0 items-center justify-center rounded-control border transition-colors',
                        checked
                          ? 'border-success bg-success text-white'
                          : 'border-separator bg-sunken text-transparent hover:border-ink-3',
                      )}
                    >
                      <Check size={14} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setWarmupGuide(item)}
                      className="min-w-0 flex-1 text-start"
                    >
                      <span className={cn('block truncate text-body font-medium text-ink', checked && 'line-through text-ink-3')}>
                        {item.name}
                      </span>
                      <span className="block text-caption text-ink-3">
                        {item.muscle_group} · 2 x 10
                      </span>
                    </button>
                    {item.image_urls[0] && (
                      <DemoImage
                        src={item.image_urls[0]}
                        className="h-10 w-10 shrink-0 rounded-control bg-sunken object-cover"
                      />
                    )}
                  </div>
                );
              })}
            </Card>
          </div>
        )
      )}

      <div>
        <SectionTitle>{workout} exercises</SectionTitle>
        <Card className="overflow-hidden">
          {failed ? (
            <ListRow title="Exercises did not load" />
          ) : slots.length === 0 ? (
            <ListRow
              className="py-3"
              title={<span className="block whitespace-normal">No exercises yet. Add them in the Plan tab.</span>}
            />
          ) : (
            slots.map((slot) => {
              const exId = exerciseOf(slot);
              const exercise = exercises.find((e) => e.id === exId);
              const done = setsOn(logs.data ?? [], exId, date);
              const { last, max } = statsFor(exId);
              const next = exercise && !isWarmupSlot(slot) ? suggestWeight(last, slot, exercise.increment_kg) : null;
              return (
                <ListRow
                  key={slot.id}
                  className="py-3"
                  leading={exercise?.image_urls?.[0] && (
                    <DemoImage src={exercise.image_urls[0]}
                      className="h-14 w-14 rounded-control bg-sunken object-cover" />
                  )}
                  // A future day cannot be logged yet; its row opens the technique only.
                  onPress={exercise && (!canLog || logs.data) ? () => { setAltSlotId(null); setOpen(slot.id); } : undefined}
                  title={<span className="block whitespace-normal font-medium">{exercise?.name ?? 'Exercise'}</span>}
                  subtitle={
                    <span className={cn('block whitespace-normal tabular-nums', privacy && 'blur-sm')}>
                      <span className="block">
                        {describeSlot(slot)}, rest {slot.rest_seconds} s
                      </span>
                      {slot.note && <span className="block">{slot.note}</span>}
                      {max && (
                        <span className="block text-ink-2">
                          Max: {describeMax(max, referenceYear)}
                        </span>
                      )}
                      {done.length > 0 ? (
                        <span className="block text-success">Done: {describeSets(done)}</span>
                      ) : (
                        <>
                          {last.length > 0 && (
                            <span className="block">
                              Last, {formatSetDate(last[0].date, referenceYear)}: {describeSets(last)}
                            </span>
                          )}
                          {next != null && (
                            <span className="block font-semibold text-ink">
                              {slot.rep_targets?.length ? `Add ${exercise!.increment_kg} kg to each set` : `Try ${next} kg`}
                            </span>
                          )}
                        </>
                      )}
                    </span>
                  }
                />
              );
            })
          )}
        </Card>
      </div>
      {!openSlot && <RestBar rest={rest} />}
      {/* Waits for the logs so a swapped exercise opens with its own last-time values. */}
      {!altSlotId && openSlot && openExercise && !canLog && (
        <Modal isOpen onClose={() => setOpen(null)} title={openExercise.name}>
          <div className="space-y-4">
            <ExerciseGuide exercise={openExercise} />
            {(openStats.max || openStats.last.length > 0) && (
              <div className={cn('space-y-1 text-label tabular-nums text-ink-2', privacy && 'blur-sm')}>
                {openStats.max && <p>All-time max: {describeMax(openStats.max, referenceYear)}</p>}
                {openStats.last.length > 0 && (
                  <p>Last time, {formatSetDate(openStats.last[0].date, referenceYear)}: {describeSets(openStats.last)}</p>
                )}
              </div>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setOpen(null);
                setAltSlotId(openSlot.id);
              }}
            >
              {altButtonLabelFor(openExercise)}
            </Button>
          </div>
        </Modal>
      )}
      {!altSlotId && openSlot && openExercise && canLog && logs.data && (
        <LogForm
          key={`${openSlot.id}:${openExercise.id}`}
          date={date}
          slot={openSlot}
          exercise={openExercise}
          // An exercise another slot is using today cannot be picked: saving would overwrite it.
          exercises={exercises.filter((x) => !slots.some((s) => s.id !== openSlot.id && exerciseOf(s) === x.id))}
          logs={logs.data}
          lastSets={openStats.last}
          allTimeMax={openStats.max}
          referenceYear={referenceYear}
          onSwap={(id) => setSwap(date, openSlot.id, id)}
          onFindAlternatives={() => {
            setOpen(null);
            setAltSlotId(openSlot.id);
          }}
          onClose={() => setOpen(null)}
          onSaved={onSetsSaved}
          rest={rest}
        />
      )}
      {altSlot && altExercise && (
        <ExerciseAlternatives
          target={altExercise}
          library={exercises}
          excludeIds={altExcludeIds}
          modes={altDone.length === 0 ? ['day', 'plan'] : ['plan']}
          onPick={async (id, mode) => {
            if (mode === 'day') {
              setSwap(date, altSlot.id, id);
              return;
            }
            await saveSlot.mutateAsync({ ...altSlot, exercise_id: id, rep_targets: null, note: null });
            clearSwapsFrom(altSlot.id, format(new Date(), 'yyyy-MM-dd'));
          }}
          onClose={() => setAltSlotId(null)}
        />
      )}
      {warmupGuide && (
        <Modal isOpen onClose={() => setWarmupGuide(null)} title={warmupGuide.name}>
          <ExerciseGuide exercise={{ ...toExercise(warmupGuide), id: warmupGuide.slug }} />
        </Modal>
      )}
    </section>
  );
}

function LogForm({ date, slot, exercise, exercises, logs, lastSets, allTimeMax, referenceYear, onSwap, onFindAlternatives, onClose, onSaved, rest }: {
  date: string;
  slot: PlanExercise;
  exercise: Exercise;
  exercises: Exercise[];
  logs: SetLog[];
  lastSets: SetLog[];
  allTimeMax: ExerciseMax | null;
  referenceYear: number;
  onSwap: (exerciseId: string) => void;
  onFindAlternatives: () => void;
  onClose: () => void;
  onSaved?: () => void;
  rest: Rest;
}) {
  const save = useSaveSets();
  const privacy = useUIStore((s) => s.privacyMode);
  const dismissedSets = useWarmupStore((s) => s.dismissedSets);
  const checkedSets = useWarmupStore((s) => s.checkedSets);
  const setSetsDismissed = useWarmupStore((s) => s.setSetsDismissed);
  const toggleWarmupSet = useWarmupStore((s) => s.toggleWarmupSet);
  const done = setsOn(logs, exercise.id, date);
  const last = lastSets;
  const next = isWarmupSlot(slot) ? null : suggestWeight(last, slot, exercise.increment_kg);
  const suggestedWeight = (i: number) =>
    String(
      slot.rep_targets?.length
        ? (last[i] ? last[i].weight_kg + (next != null ? exercise.increment_kg : 0) : '')
        : (next ?? last[i]?.weight_kg ?? last[last.length - 1]?.weight_kg ?? ''),
    );
  const [rows, setRows] = useState(() =>
    done.length > 0
      ? done.map((s) => ({ weight: String(s.weight_kg), reps: String(s.reps) }))
      // New session: weight starts from the suggestion or last time; reps are typed.
      : Array.from({ length: slot.sets }, (_, i) => ({
          // A pyramid keeps its steps: each set moves up from its own last weight.
          weight: suggestedWeight(i),
          reps: '',
        }))
  );
  const touchedWeights = useRef<Set<number>>(new Set());
  const edit = (index: number, field: 'weight' | 'reps', value: string) => {
    if (field === 'weight') touchedWeights.current.add(index);
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)));
  };
  const lastKey = last.map((s) => `${s.date}:${s.set_number}:${s.weight_kg}:${s.reps}`).join('|');
  useEffect(() => {
    if (done.length > 0 || last.length === 0) return;
    setRows((prev) => {
      let changed = false;
      const updated = prev.map((r, i) => {
        if (r.weight !== '' || touchedWeights.current.has(i)) return r;
        const weight = suggestedWeight(i);
        if (weight === '') return r;
        changed = true;
        return { ...r, weight };
      });
      return changed ? updated : prev;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastKey, next, done.length]);

  const workingWeight = useMemo(() => {
    const typed = rows.map((r) => Number(r.weight)).filter((n) => Number.isFinite(n) && n > 0);
    if (typed.length > 0) return Math.max(...typed);
    if (next != null && next > 0) return next;
    const lastWeights = last.map((s) => s.weight_kg).filter((n) => n > 0);
    return lastWeights.length > 0 ? Math.max(...lastWeights) : 0;
  }, [rows, next, last]);

  const warmupSets = useMemo(
    () => (isWarmupSlot(slot) ? [] : suggestWarmupSets(workingWeight, exercise.increment_kg)),
    [slot, workingWeight, exercise.increment_kg],
  );
  const warmupSetsDismissed = Boolean(dismissedSets[`${date}:${exercise.id}`]);

  return (
    <Modal isOpen onClose={onClose} title={exercise.name}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const sets = rows
            .filter((r) => r.reps.trim() !== '')
            .map((r) => ({ reps: Math.round(Number(r.reps)), weight_kg: Number(r.weight) || 0 }));
          save.mutate({ date, exercise_id: exercise.id, plan_exercise_id: slot.id, sets }, {
            onSuccess: () => {
              if (sets.length > 0) onSaved?.();
              onClose();
            },
          });
        }}
      >
        <ExerciseGuide key={exercise.id} exercise={exercise} />
        {done.length === 0 && (() => {
          const swapOpts = quickSwapOptionsForExercise(exercise, exercises);
          return swapOpts.length > 1 ? (
            <Select
              label="Exercise (swap for this day)"
              value={exercise.id}
              onChange={(e) => onSwap(e.target.value)}
              options={swapOpts}
            />
          ) : null;
        })()}
        <Button type="button" variant="outline" onClick={onFindAlternatives}>
          {altButtonLabelFor(exercise)}
        </Button>
        {(allTimeMax || last.length > 0) && (
          <div className={cn('space-y-1 text-label tabular-nums text-ink-2', privacy && 'blur-sm')}>
            {allTimeMax && <p>All-time max: {describeMax(allTimeMax, referenceYear)}</p>}
            {last.length > 0 && (
              <p>Last time, {formatSetDate(last[0].date, referenceYear)}: {describeSets(last)}</p>
            )}
          </div>
        )}
        {warmupSets.length > 0 && (
          warmupSetsDismissed ? (
            <button
              type="button"
              onClick={() => setSetsDismissed(date, exercise.id, false)}
              className="inline-flex items-center gap-1.5 text-caption font-medium text-ink-3 underline underline-offset-2 hover:text-ink"
            >
              <Flame size={13} aria-hidden="true" />
              Show warm-up sets
            </button>
          ) : (
            <div className="space-y-2 rounded-card border border-separator bg-sunken/50 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-label font-semibold text-ink">Warm-up sets</span>
                <button
                  type="button"
                  onClick={() => setSetsDismissed(date, exercise.id, true)}
                  className="inline-flex items-center gap-1 text-caption font-medium text-ink-3 hover:text-ink"
                >
                  <X size={13} aria-hidden="true" />
                  Dismiss
                </button>
              </div>
              <div className="space-y-1.5">
                {warmupSets.map((ws, i) => {
                  const checked = Boolean(checkedSets[`${date}:${exercise.id}:${i}`]);
                  return (
                    <button
                      key={`${ws.percent}-${ws.weight_kg}`}
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      onClick={() => toggleWarmupSet(date, exercise.id, i)}
                      className="flex w-full items-center gap-2.5 rounded-control px-1 py-1 text-start text-label tabular-nums"
                    >
                      <span
                        className={cn(
                          'flex h-5 w-5 shrink-0 items-center justify-center rounded-control border transition-colors',
                          checked
                            ? 'border-success bg-success text-white'
                            : 'border-separator bg-raised text-transparent',
                        )}
                      >
                        <Check size={12} aria-hidden="true" />
                      </span>
                      <span className={cn(checked ? 'line-through text-ink-3' : 'text-ink', privacy && 'blur-sm')}>
                        {ws.percent}% · {ws.weight_kg} kg x {ws.reps}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="text-caption text-ink-3">Warm-up sets do not count toward max weight or weight suggestions.</p>
            </div>
          )
        )}
        {rows.map((row, i) => (
          <div key={i} className="grid grid-cols-2 gap-3">
            <Input id={`w${i}`} label={`Set ${i + 1} weight (kg)`} type="number" inputMode="decimal" min={0} step="0.25"
              value={row.weight} onChange={(e) => edit(i, 'weight', e.target.value)} />
            <Input id={`r${i}`} label={slot.rep_targets?.[i] ? `Set ${i + 1} reps (aim ${slot.rep_targets[i]})` : `Set ${i + 1} reps`} type="number" inputMode="numeric" min={0}
              value={row.reps} onChange={(e) => edit(i, 'reps', e.target.value)} />
          </div>
        ))}
        {rows.length < 20 && (
          <Button type="button" variant="outline" size="sm"
            onClick={() => setRows([...rows, { weight: rows[rows.length - 1]?.weight ?? '', reps: '' }])}>
            Add set
          </Button>
        )}
        {rest.endsAt === null && slot.rest_seconds > 0 && (
          <Button type="button" variant="secondary" onClick={() => rest.start(slot.rest_seconds, exercise.name)}>
            Start rest
          </Button>
        )}
        <RestBar rest={rest} />
        <p className="text-label text-ink-3">Sets with empty reps are not saved.</p>
        <FormActions pending={save.isPending} failed={save.isError} onCancel={onClose} />
      </form>
    </Modal>
  );
}
