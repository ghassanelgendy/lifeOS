import { useMemo, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Modal, Select } from '../ui';
import { Button } from '../ui/Button';
import { useAddProgramDay } from '../../hooks/useWorkouts';
import { useExerciseDb } from '../../hooks/useExerciseDb';
import { exerciseKey, variantsOf } from '../../data/exerciseDb';
import { WORKOUT_PROGRAMS, type WorkoutProgram } from '../../data/workoutPrograms';
import type { CatalogExercise } from '../../data/exerciseCatalog';
import { EXERCISE_DEMO_CACHE, downloadMedia } from '../../lib/mediaCache';
import { isOnline } from '../../lib/offlineSync';
import type { TrainingPlan } from '../../types/bioPlan';
import { workoutChoices } from './choices';
import { ExerciseGuide } from './ExerciseGuide';
import { OfflineDemos } from './OfflineDemos';

export const toExercise = ({ slug: _slug, equipment: _equipment, ...item }: CatalogExercise) => item;

/** Ready-made programs: look through each day, pick a variant of any exercise, add it to a workout. */
export function ProgramsModal({ plan, onClose }: { plan: TrainingPlan; onClose: () => void }) {
  const [program, setProgram] = useState<WorkoutProgram | null>(null);

  return (
    <Modal isOpen onClose={onClose} title={program?.name ?? 'Programs'} className="max-w-2xl">
      {program ? (
        <ProgramDetail plan={plan} program={program} onBack={() => setProgram(null)} />
      ) : (
        <div className="divide-y divide-separator overflow-hidden rounded-card border border-separator bg-raised">
          {WORKOUT_PROGRAMS.map((p) => (
            <button key={p.slug} type="button" onClick={() => setProgram(p)}
              className="block min-h-14 w-full p-3 text-start">
              <span className="block text-body font-medium text-ink">{p.name}</span>
              <span className="block text-caption text-ink-3">{p.summary}</span>
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
}

function ProgramDetail({ plan, program, onBack }: { plan: TrainingPlan; program: WorkoutProgram; onBack: () => void }) {
  const db = useExerciseDb();
  const byKey = useMemo(() => new Map(db.data.map((e) => [exerciseKey(e), e])), [db.data]);
  // Chosen variants, keyed by "workout:exercise id" and holding the replacement's slug.
  const [picks, setPicks] = useState<Record<string, string>>({});

  const chosen = (workout: string, id: string) => {
    const slug = picks[`${workout}:${id}`];
    return (slug && db.data.find((e) => e.slug === slug)) || byKey.get(id);
  };
  const demoUrls = program.days.flatMap((day) =>
    day.items.flatMap((item) => chosen(day.workout, item.id)?.image_urls ?? []));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft size={14} className="rtl:rotate-180" />
          All programs
        </Button>
        <OfflineDemos label="Save demos" urls={[...new Set(demoUrls)]} />
      </div>
      {db.error && <p role="alert" className="text-label text-danger">The exercise database did not load.</p>}
      {db.data.length > 0 && program.days.map((day) => (
        <ProgramDay key={day.workout} plan={plan} day={day} db={db.data}
          chosen={(id) => chosen(day.workout, id)}
          original={(id) => byKey.get(id)}
          onPick={(id, slug) => setPicks({ ...picks, [`${day.workout}:${id}`]: slug })} />
      ))}
    </div>
  );
}

function ProgramDay({ plan, day, db, chosen, original, onPick }: {
  plan: TrainingPlan;
  day: WorkoutProgram['days'][number];
  db: CatalogExercise[];
  chosen: (id: string) => CatalogExercise | undefined;
  original: (id: string) => CatalogExercise | undefined;
  onPick: (id: string, slug: string) => void;
}) {
  const add = useAddProgramDay();
  const names = workoutChoices(plan);
  const [workout, setWorkout] = useState(
    () => names.find((n) => n.toLowerCase() === day.workout.toLowerCase()) ?? day.workout
  );
  const [open, setOpen] = useState<string | null>(null);
  const options = names.some((n) => n.toLowerCase() === day.workout.toLowerCase()) ? names : [day.workout, ...names];
  const scheduled = plan.plan_days.some((d) => d.workout_type?.trim().toLowerCase() === workout.toLowerCase());

  const handleAdd = () => {
    const items = day.items.flatMap((item) => {
      const exercise = chosen(item.id);
      return exercise ? [{
        exercise: toExercise(exercise),
        slot: {
          sets: item.sets, rep_min: item.repMin, rep_max: item.repMax, rest_seconds: item.rest,
          note: item.warmup ? 'Warm-up, easy' : item.note ?? null,
        },
      }] : [];
    });
    add.mutate({ planId: plan.id, workout, items }, {
      // The new demos are saved straight away, ready for the gym.
      onSuccess: () => void downloadMedia(EXERCISE_DEMO_CACHE, items.flatMap((i) => i.exercise.image_urls ?? []))
        .catch(() => {}),
    });
  };

  return (
    <section className="overflow-hidden rounded-card border border-separator bg-raised">
      <h3 className="border-b border-separator p-3 text-body font-semibold text-ink">{day.workout}</h3>
      <ol className="divide-y divide-separator">
        {day.items.map((item) => {
          const exercise = chosen(item.id);
          const base = original(item.id);
          if (!exercise || !base) return null;
          const expanded = open === item.id;
          return (
            <li key={item.id} className="p-3">
              <button type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : item.id)}
                className="block min-h-11 w-full text-start">
                <span className="block text-body text-ink">{exercise.name}</span>
                <span className="block text-caption tabular-nums text-ink-3">
                  {item.warmup ? 'Warm-up, ' : ''}{item.sets} x {item.repMin === item.repMax ? item.repMin : `${item.repMin} to ${item.repMax}`}
                  {item.note ? `, ${item.note}` : ''}
                </span>
              </button>
              {expanded && (
                <div className="mt-3 space-y-3">
                  <Select label="Variant" value={exercise.slug} onChange={(e) => onPick(item.id, e.target.value)}
                    options={[base, ...variantsOf(base, db)].map((v) => ({
                      value: v.slug, label: `${v.name} (${v.equipment})`,
                    }))} />
                  <ExerciseGuide key={exercise.slug} exercise={{ ...toExercise(exercise), id: exercise.slug }} />
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <div className="space-y-2 border-t border-separator p-3">
        <Select label="Add to workout" value={workout} onChange={(e) => { add.reset(); setWorkout(e.target.value); }}
          options={options.map((n) => ({ value: n, label: n }))} />
        <Button type="button" disabled={add.isPending || add.isSuccess || !isOnline()} onClick={handleAdd}>
          {add.isSuccess ? `Added to ${workout}` : `Add to ${workout}`}
        </Button>
        {!isOnline() && <p className="text-caption text-ink-3">Connect to the internet to change your plan.</p>}
        {!scheduled && (
          <p className="text-caption text-ink-3">Set {workout} on a day in the weekly schedule to log it.</p>
        )}
        {add.isError && <p role="alert" className="text-label text-danger">Not added. Try again.</p>}
      </div>
    </section>
  );
}
