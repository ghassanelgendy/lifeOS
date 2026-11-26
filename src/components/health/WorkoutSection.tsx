import { useState } from 'react';
import { format, parseISO } from 'date-fns';
import { Input, Modal, Select } from '../ui';
import { Button } from '../ui/Button';
import { Card, ListRow, SectionTitle } from '../ui/Card';
import { cn } from '../ui/cn';
import { useDayLogs, useExercises, usePlanExercises, useSaveSets, useSetLogs } from '../../hooks/useWorkouts';
import { describeSets, describeSlot, lastSession, setsOn, slotsFor, suggestWeight } from '../../lib/workout';
import { useUIStore } from '../../stores/useUIStore';
import type { Exercise, PlanExercise, SetLog } from '../../types/workout';
import { FormActions } from './FormActions';

/** The exercises of one date's workout, with last-time values and set logging. */
export function WorkoutSection({ workout, date, canLog }: { workout: string; date: string; canLog: boolean }) {
  const privacy = useUIStore((s) => s.privacyMode);
  const library = useExercises();
  const planned = usePlanExercises();
  const dayLogs = useDayLogs(date);
  const [swaps, setSwaps] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<string | null>(null);

  const exercises = library.data ?? [];
  const slots = slotsFor(planned.data ?? [], workout);
  // A slot shows today's swap, else what was already logged for it, else the planned exercise.
  const exerciseOf = (slot: PlanExercise) =>
    swaps[`${date}:${slot.id}`]
    ?? dayLogs.data?.find((l) => l.plan_exercise_id === slot.id)?.exercise_id
    ?? slot.exercise_id;
  const logs = useSetLogs(slots.map(exerciseOf), date);
  const failed = library.isError || planned.isError || dayLogs.isError || logs.isError;
  const openSlot = slots.find((s) => s.id === open);
  const openExercise = openSlot && exercises.find((e) => e.id === exerciseOf(openSlot));

  return (
    <section>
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
            const exercise = exercises.find((e) => e.id === exerciseOf(slot));
            const done = setsOn(logs.data ?? [], exerciseOf(slot), date);
            const last = lastSession(logs.data ?? [], exerciseOf(slot), date);
            const next = exercise && suggestWeight(last, slot, exercise.increment_kg);
            return (
              <ListRow
                key={slot.id}
                className="py-3"
                leading={exercise?.image_urls?.[0] && (
                  <img src={exercise.image_urls[0]} alt="" loading="lazy"
                    className="h-14 w-14 rounded-control bg-sunken object-cover" />
                )}
                onPress={canLog && exercise && logs.data ? () => setOpen(slot.id) : undefined}
                title={<span className="block whitespace-normal font-medium">{exercise?.name ?? 'Exercise'}</span>}
                subtitle={
                  <span className={cn('block whitespace-normal tabular-nums', privacy && 'blur-sm')}>
                    <span className="block">
                      {describeSlot(slot)}, rest {slot.rest_seconds} s
                    </span>
                    {slot.note && <span className="block">{slot.note}</span>}
                    {done.length > 0 ? (
                      <span className="block text-success">Done: {describeSets(done)}</span>
                    ) : (
                      <>
                        {last.length > 0 && (
                          <span className="block">
                            Last, {format(parseISO(last[0].date), 'd MMM')}: {describeSets(last)}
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
      {/* Waits for the logs so a swapped exercise opens with its own last-time values. */}
      {openSlot && openExercise && logs.data && (
        <LogForm
          key={`${openSlot.id}:${openExercise.id}`}
          date={date}
          slot={openSlot}
          exercise={openExercise}
          // An exercise another slot is using today cannot be picked: saving would overwrite it.
          exercises={exercises.filter((x) => !slots.some((s) => s.id !== openSlot.id && exerciseOf(s) === x.id))}
          logs={logs.data}
          onSwap={(id) => setSwaps({ ...swaps, [`${date}:${openSlot.id}`]: id })}
          onClose={() => setOpen(null)}
        />
      )}
    </section>
  );
}

function LogForm({ date, slot, exercise, exercises, logs, onSwap, onClose }: {
  date: string;
  slot: PlanExercise;
  exercise: Exercise;
  exercises: Exercise[];
  logs: SetLog[];
  onSwap: (exerciseId: string) => void;
  onClose: () => void;
}) {
  const save = useSaveSets();
  const done = setsOn(logs, exercise.id, date);
  const last = lastSession(logs, exercise.id, date);
  const next = suggestWeight(last, slot, exercise.increment_kg);
  const [rows, setRows] = useState(() =>
    done.length > 0
      ? done.map((s) => ({ weight: String(s.weight_kg), reps: String(s.reps) }))
      // New session: weight starts from the suggestion or last time; reps are typed.
      : Array.from({ length: slot.sets }, (_, i) => ({
          // A pyramid keeps its steps: each set moves up from its own last weight.
          weight: String(slot.rep_targets?.length
            ? (last[i] ? last[i].weight_kg + (next != null ? exercise.increment_kg : 0) : '')
            : next ?? last[i]?.weight_kg ?? last[last.length - 1]?.weight_kg ?? ''),
          reps: '',
        }))
  );
  const edit = (index: number, field: 'weight' | 'reps', value: string) =>
    setRows(rows.map((r, i) => (i === index ? { ...r, [field]: value } : r)));

  return (
    <Modal isOpen onClose={onClose} title={exercise.name}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const sets = rows
            .filter((r) => r.reps.trim() !== '')
            .map((r) => ({ reps: Math.round(Number(r.reps)), weight_kg: Number(r.weight) || 0 }));
          save.mutate({ date, exercise_id: exercise.id, plan_exercise_id: slot.id, sets }, { onSuccess: onClose });
        }}
      >
        {exercise.image_urls && exercise.image_urls.length > 0 && (
          <div className="grid grid-cols-2 gap-2">
            {exercise.image_urls.map((url, i) => (
              <img key={url} src={url} alt={`${exercise.name}, ${i === 0 ? 'start' : 'end'} position`}
                loading="lazy" className="w-full rounded-control bg-sunken" />
            ))}
          </div>
        )}
        {exercise.instructions && exercise.instructions.length > 0 && (
          <details className="text-label text-ink-2">
            <summary className="flex min-h-11 cursor-pointer items-center font-medium">How to do it</summary>
            <ol className="list-decimal space-y-2 ps-5">
              {exercise.instructions.map((step) => <li key={step}>{step}</li>)}
            </ol>
          </details>
        )}
        {done.length === 0 && (
          <Select
            label="Exercise (swap for this day)"
            value={exercise.id}
            onChange={(e) => onSwap(e.target.value)}
            options={exercises.map((x) => ({ value: x.id, label: x.name }))}
          />
        )}
        {last.length > 0 && <p className="text-label text-ink-2">Last time: {describeSets(last)}</p>}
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
        <p className="text-label text-ink-3">Sets with empty reps are not saved.</p>
        <FormActions pending={save.isPending} failed={save.isError} onCancel={onClose} />
      </form>
    </Modal>
  );
}
