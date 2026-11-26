import { useState } from 'react';
import { Input, Modal, Select } from '../ui';
import { Button } from '../ui/Button';
import { Card, ListRow, SectionTitle } from '../ui/Card';
import {
  useDeleteExercise, useDeleteSlot, useExercises, usePlanExercises, useSaveExercise, useSaveSlot,
} from '../../hooks/useWorkouts';
import { describeSlot, sameWorkout, slotsFor } from '../../lib/workout';
import { WEEK_ORDER } from '../../lib/bioPlan';
import type { TrainingPlan } from '../../types/bioPlan';
import type { Exercise, PlanExercise } from '../../types/workout';
import { ChoiceField } from './ChoiceField';
import { MUSCLE_GROUPS } from './choices';
import { ExerciseGuide } from './ExerciseGuide';
import { FormActions } from './FormActions';

type Editing =
  | { type: 'slot'; workout: string; slot?: PlanExercise }
  | { type: 'exercise'; exercise?: Exercise }
  | null;

/** Plan tab: the exercises of each workout, and the exercise library. */
export function ExercisePlan({ plan }: { plan: TrainingPlan }) {
  const library = useExercises();
  const planned = usePlanExercises();
  const [editing, setEditing] = useState<Editing>(null);
  const close = () => setEditing(null);
  const exercises = library.data ?? [];
  const slots = planned.data ?? [];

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
              {slotsFor(slots, workout).map((slot) => (
                <ListRow
                  key={slot.id}
                  title={exercises.find((e) => e.id === slot.exercise_id)?.name ?? 'Exercise'}
                  subtitle={`${describeSlot(slot)}, rest ${slot.rest_seconds} s`}
                  onPress={() => setEditing({ type: 'slot', workout, slot })}
                />
              ))}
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
        <Card className="overflow-hidden">
          {exercises.length === 0 && <ListRow title="No exercises yet" />}
          {exercises.map((exercise) => (
            <ListRow
              key={exercise.id}
              leading={exercise.image_urls?.[0] && (
                <img src={exercise.image_urls[0]} alt="" loading="lazy" className="h-12 w-12 rounded-control bg-sunken object-cover" />
              )}
              title={exercise.name}
              subtitle={exercise.muscle_group ?? undefined}
              onPress={() => setEditing({ type: 'exercise', exercise })}
            />
          ))}
        </Card>
        <Button variant="outline" className="mt-3" onClick={() => setEditing({ type: 'exercise' })}>New exercise</Button>
      </section>

      {editing?.type === 'exercise' && <ExerciseForm exercise={editing.exercise} onClose={close} />}
      {editing?.type === 'slot' && (
        <SlotForm plan={plan} workout={editing.workout} slot={editing.slot}
          exercises={exercises} slots={slotsFor(slots, editing.workout)} onClose={close} />
      )}
    </div>
  );
}

function ExerciseForm({ exercise, onClose }: { exercise?: Exercise; onClose: () => void }) {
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
          save.mutate(
            { id: exercise?.id, name: name.trim(), muscle_group: group.trim() || null, increment_kg: Number(step) || 2.5 },
            { onSuccess: onClose }
          );
        }}
      >
        {exercise && <ExerciseGuide exercise={exercise} />}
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

function SlotForm({ plan, workout, slot, exercises, slots, onClose }: {
  plan: TrainingPlan;
  workout: string;
  slot?: PlanExercise;
  exercises: Exercise[];
  slots: PlanExercise[];
  onClose: () => void;
}) {
  const save = useSaveSlot();
  const remove = useDeleteSlot();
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
            // Per-set targets no longer fit once the sets or range are changed.
            rep_targets: slot && Number(values.sets) === slot.sets && Number(values.rep_min) === slot.rep_min
              && Number(values.rep_max) === slot.rep_max ? slot.rep_targets ?? null : null,
            rest_seconds: Number(values.rest_seconds),
            sort_order: Number(values.sort_order),
          }, { onSuccess: onClose });
        }}
      >
        {free.length === 0 ? (
          <p className="text-label text-ink-2">Every exercise is already in this workout. Add a new one to the library.</p>
        ) : (
          <Select label="Exercise" value={exerciseId} onChange={(e) => setExerciseId(e.target.value)}
            options={free.map((e) => ({ value: e.id, label: e.name }))} />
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
