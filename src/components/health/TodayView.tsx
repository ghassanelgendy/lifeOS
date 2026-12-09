import { useState } from 'react';
import { addDays, format, isSameDay, parseISO, startOfWeek, subDays } from 'date-fns';
import { ChevronLeft, ChevronRight, Dumbbell, Moon } from 'lucide-react';
import { Input, Modal } from '../ui';
import { Button } from '../ui/Button';
import { Card, SectionTitle } from '../ui/Card';
import { IconButton } from '../ui/IconButton';
import { Segmented } from '../ui/Segmented';
import { Switch } from '../ui/Switch';
import { cn } from '../ui/cn';
import { useClearOverride, useDayOverrides, useSaveOverride } from '../../hooks/useBioPlan';
import { useDayMeals, useResetDayMeal } from '../../hooks/useDayMeals';
import { useMealLogs, useToggleMeal } from '../../hooks/useFood';
import { useDayLogs } from '../../hooks/useWorkouts';
import { useAuth } from '../../hooks/useAuth';
import { usePlanDay } from '../../hooks/usePlanDay';
import { requestPlanSync } from '../../lib/planSync';
import { formatHijri, formatTime, mealTotals, resolveDay } from '../../lib/bioPlan';
import { translateUiPhrase } from '../../lib/i18n';
import { applyDayMeals } from '../../lib/nutrition';
import { isOnline } from '../../lib/offlineSync';
import { useUIStore } from '../../stores/useUIStore';
import type { DayOverride, TrainingPlan } from '../../types/bioPlan';
import { ChoiceField } from './ChoiceField';
import { workoutChoices } from './choices';
import { FormActions } from './FormActions';
import { MealList } from './MealList';
import { MealSwapModal } from './MealSwapModal';
import { WorkoutSection } from './WorkoutSection';

const iso = (d: Date) => format(d, 'yyyy-MM-dd');
const canLogDate = (date: string, today: Date) => date <= iso(today);

export function TodayView({ plan }: { plan: TrainingPlan }) {
  const privacy = useUIStore((s) => s.privacyMode);
  const lang = useUIStore((s) => s.language);
  const skippedWorkoutDays = useUIStore((s) => s.skippedWorkoutDays);
  const skipWorkoutDay = useUIStore((s) => s.skipWorkoutDay);
  const unskipWorkoutDay = useUIStore((s) => s.unskipWorkoutDay);
  const offWorkoutDays = useUIStore((s) => s.offWorkoutDays);
  const addOffWorkoutDay = useUIStore((s) => s.addOffWorkoutDay);
  const removeOffWorkoutDay = useUIStore((s) => s.removeOffWorkoutDay);
  const setWorkoutScheduleShifts = useUIStore((s) => s.setWorkoutScheduleShifts);
  const [today] = useState(() => new Date());
  const [selected, setSelected] = useState(() => iso(today));
  const [editing, setEditing] = useState(false);
  const [swapMealId, setSwapMealId] = useState<string | null>(null);
  const [lastReset, setLastReset] = useState<{ skipped: string[]; off: string[] } | null>(null);

  const date = parseISO(selected);
  const weekStart = startOfWeek(date, { weekStartsOn: 6 });
  const week = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const { data: overrides = [], isError } = useDayOverrides(iso(week[0]), iso(week[6]));
  const dayMeals = useDayMeals(iso(week[0]), iso(week[6]));
  const resetDayMeal = useResetDayMeal();
  const overrideFor = (d: Date) => overrides.find((o) => o.date === iso(d));
  const override = overrideFor(date);
  const day = resolveDay(date, plan, override, skippedWorkoutDays, offWorkoutDays);
  const dayLogs = useDayLogs(selected);
  const planDay = usePlanDay(selected);
  const { user } = useAuth();
  const dayMealRows = dayMeals.data?.rows ?? [];
  const meals = applyDayMeals(selected, day.meals, dayMealRows);
  const swapMeal = swapMealId ? meals.find((m) => m.id === swapMealId) ?? null : null;
  const swapTargetMeal = swapMealId ? day.meals.find((m) => m.id === swapMealId) : undefined;
  const todayIso = iso(today);
  const isToday = isSameDay(date, today);
  const isFuture = selected > todayIso;
  const canLog = selected <= todayIso;
  const gymHabit = Boolean(planDay.anchor('gym')) && Boolean(day.workout) && canLogDate(selected, today);
  const fastHabit = Boolean(planDay.anchor('fasting')) && day.fasting && canLogDate(selected, today);
  const unlogged = !dayLogs.isLoading && (dayLogs.data?.length ?? 0) === 0;
  const canShiftDay =
    !day.skipped &&
    !day.offDay &&
    !planDay.done('gym') &&
    Boolean(day.workout) &&
    selected >= iso(subDays(today, 7)) &&
    unlogged;
  const mealLogs = useMealLogs(selected);
  const toggleMeal = useToggleMeal();
  const eatenIds = mealLogs.data ?? [];
  const swapped = selected >= todayIso
    ? meals
        .filter((m) =>
          dayMealRows.some(
            (r) =>
              r.date === selected &&
              r.meal_id === m.id &&
              // A snapshot may only be reset once we know the meal is not ticked.
              (r.source === 'swap' || (r.source === 'snapshot' && Boolean(mealLogs.data) && !eatenIds.includes(m.id))),
          ),
        )
        .map((m) => m.id)
    : [];
  // Past days and today count what was ticked off; future days show what is planned.
  const totals = mealTotals(canLog ? meals.filter((m) => eatenIds.includes(m.id)) : meals);
  const planned = mealTotals(meals);

  const stats = [
    { label: 'kcal', value: totals.kcal, target: plan.target_kcal ?? planned.kcal },
    { label: 'g protein', value: totals.protein, target: plan.target_protein_g ?? planned.protein },
    { label: 'g carbs', value: totals.carbs, target: plan.target_carbs_g ?? planned.carbs },
    { label: 'g fat', value: totals.fat, target: plan.target_fat_g ?? planned.fat },
  ];

  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <div className="min-w-0 space-y-6">
        <Card className="ds-enter p-4 sm:p-6">
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <h2 className="text-title font-semibold text-ink">
                {isToday ? `Today, ${format(date, 'd MMMM')}` : format(date, 'EEEE, d MMMM')}
              </h2>
              <p className="text-label text-ink-3">{formatHijri(day.hijri)}</p>
            </div>
            <IconButton label="Previous day" onClick={() => setSelected(iso(addDays(date, -1)))}>
              <ChevronLeft size={18} />
            </IconButton>
            <IconButton label="Next day" onClick={() => setSelected(iso(addDays(date, 1)))}>
              <ChevronRight size={18} />
            </IconButton>
          </div>

          <p className="mt-6 text-display font-bold text-ink">
            {day.skipped ? 'Skipped' : day.offDay ? 'Off day' : (day.workout ?? 'Rest day')}
          </p>
          {(day.skipped || day.offDay) && (
            <p className="mt-1 text-label text-ink-3">The plan moved forward one day.</p>
          )}
          <ul className="mt-2 space-y-2 text-body text-ink-2">
            {day.gymTime && (
              <li className="flex items-center gap-2">
                <Dumbbell size={18} aria-hidden="true" />
                Gym at {formatTime(day.gymTime)}
              </li>
            )}
            <li className="flex items-center gap-2">
              <Moon size={18} aria-hidden="true" className={cn(day.fasting && 'text-warning')} />
              {day.fasting ? 'Fasting' : 'Not fasting'}
              {day.reason && ` (${day.reason})`}
            </li>
          </ul>

          {planDay.ready && (gymHabit || fastHabit) && (
            <div className="mt-5 grid auto-cols-fr grid-flow-col gap-2">
              {gymHabit && (
                <Button className="w-full px-3 text-center" variant={planDay.done('gym') ? 'ghost' : 'default'} onClick={() => planDay.mark('gym', !planDay.done('gym'))}>
                  {planDay.done('gym') ? 'Undo workout done' : 'Mark workout done'}
                </Button>
              )}
              {fastHabit && (
                <Button className="w-full px-3 text-center" variant={planDay.done('fasting') ? 'ghost' : 'secondary'} onClick={() => planDay.mark('fasting', !planDay.done('fasting'))}>
                  {planDay.done('fasting') ? 'Undo fast kept' : 'Fast kept'}
                </Button>
              )}
            </div>
          )}

          <div className={cn(planDay.ready && (gymHabit || fastHabit) ? 'mt-3' : 'mt-6', 'grid auto-cols-fr grid-flow-col gap-2')}>
            {day.skipped && (
              <Button className="w-full px-3 text-center" variant="secondary" onClick={() => { setLastReset(null); unskipWorkoutDay(selected); requestPlanSync(user?.id, { kind: 'skip', date: selected }); }}>Undo skip</Button>
            )}
            {day.offDay && (
              <Button className="w-full px-3 text-center" variant="secondary" onClick={() => { setLastReset(null); removeOffWorkoutDay(selected); requestPlanSync(user?.id, { kind: 'off', date: selected }); }}>Undo off day</Button>
            )}
            {canShiftDay && (isToday || isFuture) && (
              <Button className="w-full px-3 text-center" variant="secondary" onClick={() => { setLastReset(null); addOffWorkoutDay(selected); requestPlanSync(user?.id, { kind: 'off', date: selected }); }}>
                {isFuture ? 'Mark as off day' : 'Take off day'}
              </Button>
            )}
            {canShiftDay && !isToday && !isFuture && (
              <Button className="w-full px-3 text-center" variant="secondary" onClick={() => { setLastReset(null); skipWorkoutDay(selected); requestPlanSync(user?.id, { kind: 'skip', date: selected }); }}>
                Mark as skipped
              </Button>
            )}
            <Button className="w-full px-3 text-center" variant="secondary" onClick={() => setEditing(true)}>Change this day</Button>
          </div>
          {!isToday && (
            <Button variant="ghost" className="mt-2 w-full" onClick={() => setSelected(iso(today))}>
              Back to today
            </Button>
          )}
          {day.shift > 0 && (
            <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-ink-3">
              <span>{`Schedule shifted by ${day.shift} ${day.shift === 1 ? 'day' : 'days'}`}</span>
              <button
                type="button"
                className="font-medium text-ink-2 underline underline-offset-2 hover:text-ink"
                onClick={() => {
                  const question = 'Put every workout back on its original weekday?';
                  if (window.confirm(translateUiPhrase(question, lang) ?? question)) {
                    const prev = { skipped: [...skippedWorkoutDays], off: [...offWorkoutDays] };
                    setLastReset(prev);
                    setWorkoutScheduleShifts([], []);
                  }
                }}
              >
                Reset schedule
              </button>
            </p>
          )}
          {lastReset && skippedWorkoutDays.length === 0 && offWorkoutDays.length === 0 && (
            <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-ink-3">
              <span>Schedule reset.</span>
              <button
                type="button"
                className="font-medium text-ink-2 underline underline-offset-2 hover:text-ink"
                onClick={() => {
                  setWorkoutScheduleShifts(lastReset.skipped, lastReset.off);
                  setLastReset(null);
                }}
              >
                Undo
              </button>
            </p>
          )}
          {isError && <p role="alert" className="mt-3 text-label text-danger">Day changes did not load. This shows the plan only.</p>}
          {planDay.failed && <p role="alert" className="mt-3 text-label text-danger">Not saved. Try again.</p>}
        </Card>

        <section>
          <SectionTitle>This week</SectionTitle>
          <Card className="grid grid-cols-7 gap-1 p-1">
            {week.map((d) => {
              const r = resolveDay(d, plan, overrideFor(d), skippedWorkoutDays, offWorkoutDays);
              const on = iso(d) === selected;
              const statusLabel = r.skipped ? 'Skipped' : r.offDay ? 'Off day' : (r.workout ?? 'Rest');
              return (
                <button
                  key={iso(d)}
                  type="button"
                  data-ds
                  aria-pressed={on}
                  aria-label={`${format(d, 'EEEE d MMMM')}, ${r.skipped ? 'Skipped' : r.offDay ? 'Off day' : (r.workout ?? 'rest')}${r.fasting ? ', fasting' : ''}`}
                  onClick={() => setSelected(iso(d))}
                  className={cn('ds-t flex min-h-20 min-w-0 flex-col items-center justify-center gap-1 rounded-control px-0.5',
                    on ? 'bg-sunken text-ink' : 'text-ink-2 hover:bg-hover')}
                >
                  <span className={cn('text-caption', isSameDay(d, today) && 'font-bold text-ink')}>{format(d, 'EEE')}</span>
                  <span className="line-clamp-2 w-full text-center text-caption font-semibold">
                    {statusLabel}
                  </span>
                  <Moon size={14} aria-hidden="true" className={cn(r.fasting ? 'text-warning' : 'invisible')} />
                </button>
              );
            })}
          </Card>
        </section>

        {day.workout && (
          <WorkoutSection workout={day.workout} date={selected} canLog={canLog} onSetsSaved={() => planDay.mark('gym', true)} />
        )}
      </div>

      <section className="min-w-0">
        <SectionTitle>{day.fasting ? 'Meals for a fasting day' : 'Meals for a non-fasting day'}</SectionTitle>
        {meals.length > 0 && (
          <Card className={cn('mb-3 grid grid-cols-4 p-4 text-center', privacy && 'blur-sm')}>
            {stats.map((s) => (
              <div key={s.label} className="min-w-0">
                <p className="text-title font-bold tabular-nums text-ink">{s.value}</p>
                <p className="text-caption text-ink-3">{s.label}</p>
                <p className="text-caption tabular-nums text-ink-3">of {s.target}</p>
              </div>
            ))}
            <p className="col-span-4 pt-2 text-caption tabular-nums text-ink-3">
              {canLog ? 'Eaten. ' : ''}Planned: {planned.kcal} kcal, {planned.protein} g protein
            </p>
          </Card>
        )}
        <MealList
          meals={meals}
          hidden={privacy}
          eaten={canLog && mealLogs.data ? eatenIds : undefined}
          onPress={canLog && mealLogs.data && !toggleMeal.isPending
            ? (m) => toggleMeal.mutate(
                { date: selected, meal_id: m.id, eaten: !eatenIds.includes(m.id) },
                { onSuccess: () => planDay.mirrorMeals(meals.map((meal) => meal.id)) },
              )
            : undefined}
          overlaid={swapped}
          onSwap={selected >= todayIso && meals.length > 0 ? (m) => setSwapMealId(m.id) : undefined}
          onReset={isOnline()
            ? (m) => { if (!resetDayMeal.isPending) resetDayMeal.mutate({ date: selected, meal_id: m.id }); }
            : undefined}
        />
        {(mealLogs.isError || toggleMeal.isError) && (
          <p role="alert" className="pt-2 text-label text-danger">Meal ticks did not sync. Try again.</p>
        )}
        {dayMeals.isError && (
          <p role="alert" className="pt-2 text-label text-danger">Day meals did not load.</p>
        )}
        {resetDayMeal.isError && (
          <p role="alert" className="pt-2 text-label text-danger">Not changed. Try again.</p>
        )}
      </section>

      {editing && (
        <OverrideForm
          date={selected}
          plan={plan}
          override={override}
          skipped={skippedWorkoutDays}
          offDays={offWorkoutDays}
          canMakeOffDay={unlogged && !planDay.done('gym') && selected >= iso(subDays(today, 7))}
          onClose={() => setEditing(false)}
        />
      )}
      {swapMeal && (
        <MealSwapModal
          meal={swapMeal}
          targetMeal={swapTargetMeal}
          date={selected}
          onClose={() => setSwapMealId(null)}
        />
      )}
    </div>
  );
}

type Choice = 'plan' | 'yes' | 'no';

function OverrideForm({ date, plan, override, skipped, offDays, canMakeOffDay, onClose }: {
  date: string;
  plan: TrainingPlan;
  override?: DayOverride;
  skipped: readonly string[];
  offDays: readonly string[];
  canMakeOffDay: boolean;
  onClose: () => void;
}) {
  const save = useSaveOverride();
  const clear = useClearOverride();
  const addOffWorkoutDay = useUIStore((s) => s.addOffWorkoutDay);
  const removeOffWorkoutDay = useUIStore((s) => s.removeOffWorkoutDay);
  const { user } = useAuth();
  const isSkipped = skipped.includes(date);
  const wasOffDay = !isSkipped && offDays.includes(date);
  /** A changed past date is rewritten in the plan habits too; other dates are left as recorded. */
  const saved = () => {
    requestPlanSync(user?.id, { kind: 'override', date, before: override ?? null });
    onClose();
  };
  const planned = resolveDay(parseISO(date), plan, null, skipped, offDays.filter((d) => d !== date));
  const [fasting, setFasting] = useState<Choice>(override?.fasting == null ? 'plan' : override.fasting ? 'yes' : 'no');
  const [workout, setWorkout] = useState(wasOffDay ? '' : (override?.workout_type ?? planned.workout ?? ''));
  const [shiftFollowing, setShiftFollowing] = useState(wasOffDay);
  const [time, setTime] = useState(override?.gym_time?.slice(0, 5) ?? '');
  const showShiftToggle =
    workout.trim() === '' && (wasOffDay || (canMakeOffDay && !isSkipped && Boolean(planned.workout)));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const makeOff = showShiftToggle && shiftFollowing;
    if (makeOff && !wasOffDay) {
      addOffWorkoutDay(date);
      requestPlanSync(user?.id, { kind: 'off', date });
    } else if (!makeOff && wasOffDay) {
      removeOffWorkoutDay(date);
      requestPlanSync(user?.id, { kind: 'off', date });
    }
    const sameWorkout = makeOff || workout.trim() === (planned.workout ?? '');
    const next = {
      date,
      fasting: fasting === 'plan' ? null : fasting === 'yes',
      workout_type: sameWorkout ? null : workout.trim(),
      gym_time: time || null,
    };
    const empty = next.fasting === null && next.workout_type === null && next.gym_time === null;
    if (empty) {
      if (override) clear.mutate(date, { onSuccess: saved });
      else onClose();
    } else {
      save.mutate(next, { onSuccess: saved });
    }
  };

  return (
    <Modal isOpen onClose={onClose} title={format(parseISO(date), 'EEEE, d MMMM')}>
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-1.5">
          <p className="text-label font-medium text-ink-2">Fasting</p>
          <Segmented<Choice>
            label="Fasting"
            value={fasting}
            onChange={setFasting}
            options={[{ value: 'plan', label: 'Follow plan' }, { value: 'yes', label: 'Fasting' }, { value: 'no', label: 'Not fasting' }]}
          />
        </div>
        <ChoiceField label="Workout" emptyLabel="Rest day" options={workoutChoices(plan)} value={workout} onChange={setWorkout} />
        {showShiftToggle && (
          <div className="flex items-center justify-between gap-3 rounded-control border border-separator bg-sunken/50 px-3 py-2.5">
            <span className="text-label font-medium text-ink-2">Shift following days forward</span>
            <Switch label="Shift following days forward" checked={shiftFollowing} onChange={setShiftFollowing} />
          </div>
        )}
        <Input label="Gym time (empty to follow the plan)" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        <FormActions
          pending={save.isPending || clear.isPending}
          failed={save.isError || clear.isError}
          onCancel={onClose}
          extra={(override || wasOffDay) && (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                if (wasOffDay) {
                  removeOffWorkoutDay(date);
                  requestPlanSync(user?.id, { kind: 'off', date });
                }
                if (override) clear.mutate(date, { onSuccess: saved });
                else onClose();
              }}
            >
              Reset to plan
            </Button>
          )}
        />
      </form>
    </Modal>
  );
}
