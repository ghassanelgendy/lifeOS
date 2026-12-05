import { useState } from 'react';
import { format, parseISO } from 'date-fns';
import { Input, Modal, Select } from '../ui';
import { Button } from '../ui/Button';
import { Card, ListRow, SectionTitle } from '../ui/Card';
import { cn } from '../ui/cn';
import { useDayLogs, useExercises, usePlanExercises, useSaveSets, useSaveSlot, useSetLogs } from '../../hooks/useWorkouts';
import { describeSets, describeSlot, lastSession, setsOn, slotsFor, suggestWeight } from '../../lib/workout';
import { useDaySwapStore } from '../../stores/useDaySwapStore';
import { useUIStore } from '../../stores/useUIStore';
import type { Exercise, PlanExercise, SetLog } from '../../types/workout';
import { DemoImage } from './DemoImage';
import { ExerciseAlternatives } from './ExerciseAlternatives';
import { ExerciseGuide } from './ExerciseGuide';
import { FormActions } from './FormActions';
import { RestBar, useRestTimer, type Rest } from './RestTimer';

/** The exercises of one date's workout, with last-time values and set logging. */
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
  const saveSlot = useSaveSlot();
  const swaps = useDaySwapStore((s) => s.swaps);
  const setSwap = useDaySwapStore((s) => s.setSwap);
  const clearSwapsFrom = useDaySwapStore((s) => s.clearSwapsFrom);
  const [open, setOpen] = useState<string | null>(null);
  const [altSlotId, setAltSlotId] = useState<string | null>(null);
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
  const logs = useSetLogs(slots.map(exerciseOf), date);
  const failed = library.isError || planned.isError || dayLogs.isError || logs.isError;
  const openSlot = slots.find((s) => s.id === open);
  const openExercise = openSlot && exercises.find((e) => e.id === exerciseOf(openSlot));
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
      {!openSlot && <RestBar rest={rest} />}
      {/* Waits for the logs so a swapped exercise opens with its own last-time values. */}
      {!altSlotId && openSlot && openExercise && !canLog && (
        <Modal isOpen onClose={() => setOpen(null)} title={openExercise.name}>
          <div className="space-y-4">
            <ExerciseGuide exercise={openExercise} />
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setOpen(null);
                setAltSlotId(openSlot.id);
              }}
            >
              Find alternatives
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
    </section>
  );
}

function LogForm({ date, slot, exercise, exercises, logs, onSwap, onFindAlternatives, onClose, onSaved, rest }: {
  date: string;
  slot: PlanExercise;
  exercise: Exercise;
  exercises: Exercise[];
  logs: SetLog[];
  onSwap: (exerciseId: string) => void;
  onFindAlternatives: () => void;
  onClose: () => void;
  onSaved?: () => void;
  rest: Rest;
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
          save.mutate({ date, exercise_id: exercise.id, plan_exercise_id: slot.id, sets }, {
            onSuccess: () => {
              if (sets.length > 0) onSaved?.();
              onClose();
            },
          });
        }}
      >
        <ExerciseGuide key={exercise.id} exercise={exercise} />
        {done.length === 0 && (
          <Select
            label="Exercise (swap for this day)"
            value={exercise.id}
            onChange={(e) => onSwap(e.target.value)}
            options={exercises.map((x) => ({ value: x.id, label: x.name }))}
          />
        )}
        <Button type="button" variant="outline" onClick={onFindAlternatives}>
          Find alternatives
        </Button>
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
