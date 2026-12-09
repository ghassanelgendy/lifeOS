import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { BookOpen, ListChecks, Search } from 'lucide-react';
import { Input, Modal, Select } from '../ui';
import { Button } from '../ui/Button';
import { Card, ListRow, SectionTitle } from '../ui/Card';
import { cn } from '../ui/cn';
import {
  useDeleteExercise, useDeleteSlot, useExercises, useExerciseStats, usePlanExercises, useSaveExercise, useSaveSlot,
} from '../../hooks/useWorkouts';
import { describeMax, describeSets, describeSlot, formatSetDate, sameWorkout, slotsFor } from '../../lib/workout';
import { WEEK_ORDER } from '../../lib/bioPlan';
import { musclesForGroup } from '../../data/muscles';
import { useDaySwapStore } from '../../stores/useDaySwapStore';
import { useUIStore } from '../../stores/useUIStore';
import type { TrainingPlan } from '../../types/bioPlan';
import type { Exercise, ExerciseStats, PlanExercise } from '../../types/workout';
import { ChoiceField } from './ChoiceField';
import { DemoImage } from './DemoImage';
import { MUSCLE_GROUPS } from './choices';
import { ExerciseAlternatives } from './ExerciseAlternatives';
import { ExerciseCatalogModal } from './ExerciseCatalogModal';
import { ExerciseGuide } from './ExerciseGuide';
import { FormActions } from './FormActions';
import { OfflineDemos } from './OfflineDemos';
import { ProgramsModal } from './ProgramsModal';

type Editing =
  | { type: 'slot'; workout: string; slot?: PlanExercise }
  | { type: 'exercise'; exercise?: Exercise }
  | null;

/** Plan tab: the exercises of each workout, and the searchable exercise library + starter catalog. */
export function ExercisePlan({ plan }: { plan: TrainingPlan }) {
  const privacy = useUIStore((s) => s.privacyMode);
  const library = useExercises();
  const planned = usePlanExercises();
  const stats = useExerciseStats();
  const [editing, setEditing] = useState<Editing>(null);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [programsOpen, setProgramsOpen] = useState(false);
  const [libSearch, setLibSearch] = useState('');
  const [libMuscle, setLibMuscle] = useState<string>('All');
  const close = () => setEditing(null);
  const exercises = library.data ?? [];
  const slots = planned.data ?? [];
  const statsByExercise = !stats.isError ? (stats.data ?? {}) : {};

  const muscleOptions = useMemo(() => {
    const unique = new Set<string>();
    for (const e of exercises) {
      if (e.muscle_group?.trim()) unique.add(e.muscle_group.trim());
    }
    return ['All', ...Array.from(unique).sort()];
  }, [exercises]);

  const filteredExercises = useMemo(() => {
    const q = libSearch.trim().toLowerCase();
    return exercises.filter((e) => {
      if (libMuscle !== 'All' && (e.muscle_group ?? '').toLowerCase() !== libMuscle.toLowerCase()) {
        return false;
      }
      if (!q) return true;
      return (
        e.name.toLowerCase().includes(q) ||
        (e.muscle_group ?? '').toLowerCase().includes(q) ||
        (e.primary_muscles ?? []).some((m) => m.toLowerCase().includes(q))
      );
    });
  }, [exercises, libSearch, libMuscle]);

  // Workouts in week order, then any that still have exercises but are no longer scheduled.
  const names = [
    ...WEEK_ORDER.map((d) => plan.plan_days.find((p) => p.weekday === d)?.workout_type ?? ''),
    ...slots.map((s) => s.workout),
  ].reduce<string[]>(
    (list, name) => (name.trim() && !list.some((n) => sameWorkout(n, name)) ? [...list, name.trim()] : list),
    []
  );

  if (library.isError || planned.isError) {
    return <p role="alert" className="text-label text-danger">Exercises did not load.</p>;
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <div className="min-w-0 space-y-6">
        {names.map((workout) => (
          <section key={workout}>
            <SectionTitle>{workout} exercises</SectionTitle>
            <Card className="overflow-hidden">
              {slotsFor(slots, workout).map((slot) => {
                const stat = statsByExercise[slot.exercise_id];
                return (
                  <ListRow
                    key={slot.id}
                    className="py-2.5"
                    title={exercises.find((e) => e.id === slot.exercise_id)?.name ?? 'Exercise'}
                    subtitle={
                      <span className="block whitespace-normal tabular-nums">
                        <span className="block">{describeSlot(slot)}, rest {slot.rest_seconds} s</span>
                        {(stat?.max || (stat?.last.length ?? 0) > 0) && (
                          <span className={cn('block text-ink-2', privacy && 'blur-sm')}>
                            {stat?.max && <span className="block">Max: {describeMax(stat.max)}</span>}
                            {stat && stat.last.length > 0 && (
                              <span className="block">
                                Last, {formatSetDate(stat.last[0].date)}: {describeSets(stat.last)}
                              </span>
                            )}
                          </span>
                        )}
                      </span>
                    }
                    onPress={() => setEditing({ type: 'slot', workout, slot })}
                  />
                );
              })}
              <div className="border-t border-separator p-3 first:border-t-0">
                <Button variant="secondary" disabled={exercises.length === 0}
                  onClick={() => setEditing({ type: 'slot', workout })}>
                  Add to {workout}
                </Button>
              </div>
            </Card>
          </section>
        ))}
      </div>

      <section className="min-w-0">
        <SectionTitle>Exercise library</SectionTitle>

        {exercises.length > 0 && (
          <div className="mb-3 space-y-2">
            <div className="relative">
              <Search
                size={15}
                className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-ink-3"
                aria-hidden="true"
              />
              <Input
                aria-label="Filter your exercises"
                placeholder="Filter your exercises..."
                value={libSearch}
                onChange={(e) => setLibSearch(e.target.value)}
                className="ps-9"
              />
            </div>
            {muscleOptions.length > 2 && (
              <div data-hscroll className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
                {muscleOptions.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setLibMuscle(m)}
                    className={cn(
                      'shrink-0 whitespace-nowrap rounded-pill border px-2.5 py-1 text-caption font-medium transition-colors',
                      libMuscle === m
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-separator bg-sunken text-ink-2'
                    )}
                  >
                    {m}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <Card className="overflow-hidden">
          {exercises.length === 0 && (
            <ListRow
              title="No exercises yet"
              subtitle="Pick a ready-made program, browse the catalog, or create your own."
            />
          )}
          {exercises.length > 0 && filteredExercises.length === 0 && (
            <ListRow title="No matching exercises" />
          )}
          {filteredExercises.map((exercise) => {
            const stat = statsByExercise[exercise.id];
            return (
              <ListRow
                key={exercise.id}
                className="py-2.5"
                leading={exercise.image_urls?.[0] && (
                  <DemoImage src={exercise.image_urls[0]} className="h-12 w-12 rounded-control bg-sunken object-cover" />
                )}
                title={exercise.name}
                subtitle={
                  exercise.muscle_group || stat?.max || (stat?.last.length ?? 0) > 0 ? (
                    <span className="block whitespace-normal tabular-nums">
                      {exercise.muscle_group && <span className="block">{exercise.muscle_group}</span>}
                      {(stat?.max || (stat?.last.length ?? 0) > 0) && (
                        <span className={cn('block text-ink-2', privacy && 'blur-sm')}>
                          {stat?.max && <span className="block">Max: {describeMax(stat.max)}</span>}
                          {stat && stat.last.length > 0 && (
                            <span className="block">
                              Last, {formatSetDate(stat.last[0].date)}: {describeSets(stat.last)}
                            </span>
                          )}
                        </span>
                      )}
                    </span>
                  ) : undefined
                }
                onPress={() => setEditing({ type: 'exercise', exercise })}
              />
            );
          })}
        </Card>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="default" onClick={() => setProgramsOpen(true)}>
            <ListChecks size={16} />
            Programs
          </Button>
          <Button variant="secondary" onClick={() => setCatalogOpen(true)}>
            <BookOpen size={16} />
            Browse catalog
          </Button>
          <Button variant="outline" onClick={() => setEditing({ type: 'exercise' })}>
            New exercise
          </Button>
        </div>
        <div className="mt-3">
          <OfflineDemos label="Save my exercise demos"
            urls={[...new Set(exercises.flatMap((e) => e.image_urls ?? []))]} />
        </div>
      </section>

      <ExerciseCatalogModal
        isOpen={catalogOpen}
        onClose={() => setCatalogOpen(false)}
        existingExercises={exercises}
      />

      {programsOpen && <ProgramsModal plan={plan} onClose={() => setProgramsOpen(false)} />}

      {editing?.type === 'exercise' && (
        <ExerciseForm
          exercise={editing.exercise}
          stat={editing.exercise ? statsByExercise[editing.exercise.id] : undefined}
          onClose={close}
        />
      )}
      {editing?.type === 'slot' && (
        <SlotForm plan={plan} workout={editing.workout} slot={editing.slot}
          exercises={exercises} slots={slotsFor(slots, editing.workout)} statsByExercise={statsByExercise} onClose={close} />
      )}
    </div>
  );
}

function ExerciseForm({ exercise, stat, onClose }: { exercise?: Exercise; stat?: ExerciseStats; onClose: () => void }) {
  const privacy = useUIStore((s) => s.privacyMode);
  const save = useSaveExercise();
  const remove = useDeleteExercise();
  const [name, setName] = useState(exercise?.name ?? '');
  const [group, setGroup] = useState(exercise?.muscle_group ?? '');
  const [step, setStep] = useState(String(exercise?.increment_kg ?? 2.5));

  return (
    <Modal isOpen onClose={onClose} title={exercise ? 'Edit exercise' : 'New exercise'}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          const trimmedGroup = group.trim() || null;
          const mappedMuscles = trimmedGroup ? musclesForGroup(trimmedGroup) : [];
          save.mutate(
            {
              id: exercise?.id,
              name: name.trim(),
              muscle_group: trimmedGroup,
              ...(mappedMuscles.length > 0 ? { primary_muscles: mappedMuscles } : {}),
              increment_kg: Number(step) || 2.5,
            },
            { onSuccess: onClose }
          );
        }}
      >
        {exercise && <ExerciseGuide exercise={exercise} />}
        {(stat?.max || (stat?.last.length ?? 0) > 0) && (
          <div className={cn('space-y-1 text-label tabular-nums text-ink-2', privacy && 'blur-sm')}>
            {stat?.max && <p>All-time max: {describeMax(stat.max)}</p>}
            {stat && stat.last.length > 0 && (
              <p>Last time, {formatSetDate(stat.last[0].date)}: {describeSets(stat.last)}</p>
            )}
          </div>
        )}
        <Input label="Name" required value={name} onChange={(e) => setName(e.target.value)} />
        <ChoiceField label="Muscle group" emptyLabel="Not set" options={MUSCLE_GROUPS} value={group} onChange={setGroup} />
        <Input label="Weight step (kg)" type="number" min={0.25} step="0.25" value={step}
          onChange={(e) => setStep(e.target.value)} />
        {remove.isError && (
          <p role="alert" className="text-label text-danger">
            Not deleted. An exercise with logged sets is kept for your history.
          </p>
        )}
        <FormActions
          pending={save.isPending || remove.isPending}
          failed={save.isError}
          onCancel={onClose}
          extra={exercise && (
            <Button type="button" variant="destructive" onClick={() => remove.mutate(exercise.id, { onSuccess: onClose })}>
              Delete exercise
            </Button>
          )}
        />
      </form>
    </Modal>
  );
}

function SlotForm({ plan, workout, slot, exercises, slots, statsByExercise, onClose }: {
  plan: TrainingPlan;
  workout: string;
  slot?: PlanExercise;
  exercises: Exercise[];
  slots: PlanExercise[];
  statsByExercise: Record<string, ExerciseStats>;
  onClose: () => void;
}) {
  const privacy = useUIStore((s) => s.privacyMode);
  const save = useSaveSlot();
  const remove = useDeleteSlot();
  const clearSwapsFrom = useDaySwapStore((s) => s.clearSwapsFrom);
  const [showAlternatives, setShowAlternatives] = useState(false);
  // An exercise can appear once per workout.
  const free = exercises.filter((e) => e.id === slot?.exercise_id || !slots.some((s) => s.exercise_id === e.id));
  const [exerciseId, setExerciseId] = useState(slot?.exercise_id ?? free[0]?.id ?? '');
  const [values, setValues] = useState({
    sets: String(slot?.sets ?? 3),
    rep_min: String(slot?.rep_min ?? 8),
    rep_max: String(slot?.rep_max ?? 12),
    rest_seconds: String(slot?.rest_seconds ?? 90),
    sort_order: String(slot?.sort_order ?? slots.length + 1),
  });
  const field = (key: keyof typeof values, label: string, min: number, max?: number) => (
    <Input label={label} type="number" inputMode="numeric" required min={min} max={max} value={values[key]}
      onChange={(e) => setValues({ ...values, [key]: e.target.value })} />
  );
  const badRange = Number(values.rep_max) < Number(values.rep_min);
  const within = (value: string, min: number, max = Infinity) =>
    value.trim() !== '' && Number(value) >= min && Number(value) <= max;
  // "Find alternatives" saves the form as it stands, so it needs the same checks as submitting it.
  const savable = !badRange && within(values.sets, 1, 20) && within(values.rest_seconds, 0)
    && within(values.rep_min, 1) && within(values.rep_max, 1) && within(values.sort_order, 0);
  const targetExercise = slot
    ? exercises.find((e) => e.id === exerciseId) ?? exercises.find((e) => e.id === slot.exercise_id)
    : undefined;

  if (showAlternatives && slot && targetExercise) {
    return (
      <ExerciseAlternatives
        target={targetExercise}
        library={exercises}
        excludeIds={slots.map((s) => s.exercise_id)}
        modes={['plan']}
        onPick={async (id) => {
          await save.mutateAsync({
            ...slot,
            exercise_id: id,
            sets: Number(values.sets),
            rep_min: Number(values.rep_min),
            rep_max: Number(values.rep_max),
            rest_seconds: Number(values.rest_seconds),
            sort_order: Number(values.sort_order),
            rep_targets: null,
            note: null,
          });
          clearSwapsFrom(slot.id, format(new Date(), 'yyyy-MM-dd'));
          onClose();
        }}
        onClose={() => setShowAlternatives(false)}
      />
    );
  }

  return (
    <Modal isOpen onClose={onClose} title={slot ? `Edit ${workout} exercise` : `Add to ${workout}`}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!exerciseId || badRange) return;
          save.mutate({
            id: slot?.id,
            plan_id: plan.id,
            workout: slot?.workout ?? workout,
            exercise_id: exerciseId,
            sets: Number(values.sets),
            rep_min: Number(values.rep_min),
            rep_max: Number(values.rep_max),
            // Per-set targets no longer fit once the exercise, sets or range are changed.
            rep_targets: slot && exerciseId === slot.exercise_id && Number(values.sets) === slot.sets
              && Number(values.rep_min) === slot.rep_min && Number(values.rep_max) === slot.rep_max
              ? slot.rep_targets ?? null
              : null,
            rest_seconds: Number(values.rest_seconds),
            sort_order: Number(values.sort_order),
          }, { onSuccess: onClose });
        }}
      >
        {free.length === 0 ? (
          <p className="text-label text-ink-2">Every exercise is already in this workout. Add a new one to the library.</p>
        ) : (
          <Select label="Exercise" value={exerciseId} onChange={(e) => setExerciseId(e.target.value)}
            options={free.map((e) => ({ value: e.id, label: e.muscle_group ? `${e.name} (${e.muscle_group})` : e.name }))} />
        )}
        {slot && targetExercise && (
          <Button type="button" variant="outline" disabled={!savable} onClick={() => setShowAlternatives(true)}>
            Find alternatives
          </Button>
        )}
        {exerciseId && (statsByExercise[exerciseId]?.max || (statsByExercise[exerciseId]?.last.length ?? 0) > 0) && (
          <div className={cn('space-y-1 text-label tabular-nums text-ink-2', privacy && 'blur-sm')}>
            {statsByExercise[exerciseId]?.max && (
              <p>All-time max: {describeMax(statsByExercise[exerciseId].max!)}</p>
            )}
            {statsByExercise[exerciseId]?.last.length > 0 && (
              <p>
                Last time, {formatSetDate(statsByExercise[exerciseId].last[0].date)}:{' '}
                {describeSets(statsByExercise[exerciseId].last)}
              </p>
            )}
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          {field('sets', 'Sets', 1, 20)}
          {field('rest_seconds', 'Rest (seconds)', 0)}
          {field('rep_min', 'Lowest reps', 1)}
          {field('rep_max', 'Highest reps', 1)}
          {field('sort_order', 'Order in the workout', 0)}
        </div>
        {badRange && <p role="alert" className="text-label text-danger">Highest reps must be at least the lowest.</p>}
        <FormActions
          pending={save.isPending || remove.isPending || !exerciseId}
          failed={save.isError || remove.isError}
          onCancel={onClose}
          extra={slot && (
            <Button type="button" variant="destructive" onClick={() => remove.mutate(slot.id, { onSuccess: onClose })}>
              Remove
            </Button>
          )}
        />
      </form>
    </Modal>
  );
}
