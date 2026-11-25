import { useState } from 'react';
import { Input, Modal, Select, TextArea } from '../ui';
import { Button } from '../ui/Button';
import { Card, ListRow, SectionTitle } from '../ui/Card';
import { Switch } from '../ui/Switch';
import { cn } from '../ui/cn';
import { useDeleteMeal, useSaveMeal, useSavePlan, useSavePlanDay } from '../../hooks/useBioPlan';
import { formatTime, mealsFor, WEEK_ORDER, WEEKDAYS } from '../../lib/bioPlan';
import { useUIStore } from '../../stores/useUIStore';
import type { DayKind, PlanMeal, TrainingPlan } from '../../types/bioPlan';
import { FormActions } from './FormActions';
import { MealList } from './MealList';

type Editing =
  | { type: 'day'; weekday: number }
  | { type: 'rules' }
  | { type: 'meal'; kind: DayKind; meal?: PlanMeal }
  | null;

const num = (s: string) => (s.trim() === '' ? null : Math.max(0, Math.round(Number(s))));
const str = (n: number | null | undefined) => (n == null ? '' : String(n));

export function PlanView({ plan }: { plan: TrainingPlan }) {
  const privacy = useUIStore((s) => s.privacyMode);
  const [editing, setEditing] = useState<Editing>(null);
  const close = () => setEditing(null);
  const fastDays = WEEK_ORDER.filter((d) => plan.fasting_weekdays.includes(d)).map((d) => WEEKDAYS[d]);

  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <div className="min-w-0 space-y-6">
        <section>
          <SectionTitle>Training week</SectionTitle>
          <Card className="overflow-hidden">
            {WEEK_ORDER.map((weekday) => {
              const day = plan.plan_days.find((d) => d.weekday === weekday);
              return (
                <ListRow
                  key={weekday}
                  title={WEEKDAYS[weekday]}
                  subtitle={day?.gym_time ? `Gym at ${formatTime(day.gym_time)}` : undefined}
                  trailing={day?.workout_type || 'Rest'}
                  onPress={() => setEditing({ type: 'day', weekday })}
                />
              );
            })}
          </Card>
        </section>

        <section>
          <SectionTitle>Fasting, gym times and targets</SectionTitle>
          <Card className="overflow-hidden">
            <ListRow title="Weekly fasts" trailing={fastDays.join(', ') || 'None'} />
            <ListRow title="White days (13, 14, 15)" trailing={plan.fast_white_days ? 'On' : 'Off'} />
            <ListRow title="Gym when not fasting" trailing={formatTime(plan.gym_time_normal)} />
            <ListRow title="Gym when fasting" trailing={formatTime(plan.gym_time_fasting)} />
            <ListRow
              title="Daily calories"
              trailing={<span className={cn(privacy && 'blur-sm')}>{plan.target_kcal != null ? `${plan.target_kcal} kcal` : 'Not set'}</span>}
            />
            <div className="border-t border-separator p-3">
              <Button variant="secondary" onClick={() => setEditing({ type: 'rules' })}>Edit rules and targets</Button>
            </div>
          </Card>
        </section>
      </div>

      <div className="min-w-0 space-y-6">
        {(['normal', 'fasting'] as const).map((kind) => (
          <section key={kind}>
            <SectionTitle>{kind === 'fasting' ? 'Meals when fasting' : 'Meals when not fasting'}</SectionTitle>
            <MealList meals={mealsFor(plan, kind)} hidden={privacy} onPress={(meal) => setEditing({ type: 'meal', kind, meal })} />
            <Button variant="outline" className="mt-3" onClick={() => setEditing({ type: 'meal', kind })}>Add meal</Button>
          </section>
        ))}
      </div>

      {editing?.type === 'day' && <DayForm plan={plan} weekday={editing.weekday} onClose={close} />}
      {editing?.type === 'rules' && <RulesForm plan={plan} onClose={close} />}
      {editing?.type === 'meal' && <MealForm plan={plan} kind={editing.kind} meal={editing.meal} onClose={close} />}
    </div>
  );
}

function DayForm({ plan, weekday, onClose }: { plan: TrainingPlan; weekday: number; onClose: () => void }) {
  const day = plan.plan_days.find((d) => d.weekday === weekday);
  const save = useSavePlanDay();
  const [workout, setWorkout] = useState(day?.workout_type ?? '');
  const [time, setTime] = useState(day?.gym_time?.slice(0, 5) ?? '');
  return (
    <Modal isOpen onClose={onClose} title={WEEKDAYS[weekday]}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(
            { plan_id: plan.id, weekday, workout_type: workout.trim() || null, gym_time: time || null },
            { onSuccess: onClose }
          );
        }}
      >
        <Input label="Workout (empty for rest)" value={workout} onChange={(e) => setWorkout(e.target.value)} />
        <Input label="Gym time (empty for the usual time)" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        <FormActions pending={save.isPending} failed={save.isError} onCancel={onClose} />
      </form>
    </Modal>
  );
}

function RulesForm({ plan, onClose }: { plan: TrainingPlan; onClose: () => void }) {
  const save = useSavePlan();
  const [weekdays, setWeekdays] = useState(plan.fasting_weekdays);
  const [white, setWhite] = useState(plan.fast_white_days);
  const [offset, setOffset] = useState(String(plan.hijri_offset));
  const [normal, setNormal] = useState(plan.gym_time_normal.slice(0, 5));
  const [fasting, setFasting] = useState(plan.gym_time_fasting.slice(0, 5));
  const [targets, setTargets] = useState({
    target_kcal: str(plan.target_kcal),
    target_protein_g: str(plan.target_protein_g),
    target_carbs_g: str(plan.target_carbs_g),
    target_fat_g: str(plan.target_fat_g),
  });
  const targetLabels: [keyof typeof targets, string][] = [
    ['target_kcal', 'Calories (kcal)'], ['target_protein_g', 'Protein (g)'],
    ['target_carbs_g', 'Carbs (g)'], ['target_fat_g', 'Fat (g)'],
  ];

  return (
    <Modal isOpen onClose={onClose} title="Rules and targets">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate({
            fasting_weekdays: weekdays,
            fast_white_days: white,
            hijri_offset: Number(offset),
            gym_time_normal: normal,
            gym_time_fasting: fasting,
            target_kcal: num(targets.target_kcal),
            target_protein_g: num(targets.target_protein_g),
            target_carbs_g: num(targets.target_carbs_g),
            target_fat_g: num(targets.target_fat_g),
          }, { onSuccess: onClose });
        }}
      >
        <fieldset>
          <legend className="pb-1.5 text-label font-medium text-ink-2">Weekly fasts</legend>
          <div className="flex flex-wrap gap-2">
            {WEEK_ORDER.map((d) => {
              const on = weekdays.includes(d);
              return (
                <Button
                  key={d}
                  type="button"
                  size="sm"
                  variant={on ? 'default' : 'outline'}
                  aria-pressed={on}
                  onClick={() => setWeekdays(on ? weekdays.filter((x) => x !== d) : [...weekdays, d])}
                >
                  {WEEKDAYS[d].slice(0, 3)}
                </Button>
              );
            })}
          </div>
        </fieldset>
        <div className="flex items-center justify-between gap-3">
          <span className="text-label font-medium text-ink-2">Fast the white days (13, 14, 15)</span>
          <Switch label="Fast the white days" checked={white} onChange={setWhite} />
        </div>
        <Select
          label="Moon sighting against the calculated calendar"
          value={offset}
          onChange={(e) => setOffset(e.target.value)}
          options={[
            { value: '-2', label: 'Two days behind' },
            { value: '-1', label: 'One day behind' },
            { value: '0', label: 'Same day' },
            { value: '1', label: 'One day ahead' },
            { value: '2', label: 'Two days ahead' },
          ]}
        />
        <div className="grid grid-cols-2 gap-3">
          <Input label="Gym, not fasting" type="time" required value={normal} onChange={(e) => setNormal(e.target.value)} />
          <Input label="Gym, fasting" type="time" required value={fasting} onChange={(e) => setFasting(e.target.value)} />
          {targetLabels.map(([key, label]) => (
            <Input key={key} label={label} type="number" min={0} value={targets[key]}
              onChange={(e) => setTargets({ ...targets, [key]: e.target.value })} />
          ))}
        </div>
        <FormActions pending={save.isPending} failed={save.isError} onCancel={onClose} />
      </form>
    </Modal>
  );
}

function MealForm({ plan, kind, meal, onClose }: { plan: TrainingPlan; kind: DayKind; meal?: PlanMeal; onClose: () => void }) {
  const save = useSaveMeal();
  const remove = useDeleteMeal();
  const [timeLabel, setTimeLabel] = useState(meal?.time_label ?? '');
  const [items, setItems] = useState(meal?.items ?? '');
  const [order, setOrder] = useState(String(meal?.sort_order ?? mealsFor(plan, kind).length + 1));
  const [macros, setMacros] = useState({
    kcal: str(meal?.kcal), protein_g: str(meal?.protein_g), carbs_g: str(meal?.carbs_g), fat_g: str(meal?.fat_g),
  });
  const macroLabels: [keyof typeof macros, string][] = [
    ['kcal', 'Calories (kcal)'], ['protein_g', 'Protein (g)'], ['carbs_g', 'Carbs (g)'], ['fat_g', 'Fat (g)'],
  ];

  return (
    <Modal isOpen onClose={onClose} title={meal ? 'Edit meal' : 'Add meal'}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!items.trim()) return;
          save.mutate({
            id: meal?.id,
            plan_id: plan.id,
            day_kind: kind,
            sort_order: num(order) ?? 0,
            time_label: timeLabel.trim(),
            items: items.trim(),
            kcal: num(macros.kcal),
            protein_g: num(macros.protein_g),
            carbs_g: num(macros.carbs_g),
            fat_g: num(macros.fat_g),
          }, { onSuccess: onClose });
        }}
      >
        <Input label="When" placeholder="Breakfast" value={timeLabel} onChange={(e) => setTimeLabel(e.target.value)} />
        <TextArea label="Food" required value={items} onChange={(e) => setItems(e.target.value)} />
        <div className="grid grid-cols-2 gap-3">
          {macroLabels.map(([key, label]) => (
            <Input key={key} label={label} type="number" min={0} value={macros[key]}
              onChange={(e) => setMacros({ ...macros, [key]: e.target.value })} />
          ))}
          <Input label="Order in the day" type="number" min={0} value={order} onChange={(e) => setOrder(e.target.value)} />
        </div>
        <FormActions
          pending={save.isPending || remove.isPending}
          failed={save.isError || remove.isError}
          onCancel={onClose}
          extra={meal && (
            <Button type="button" variant="destructive" onClick={() => remove.mutate(meal.id, { onSuccess: onClose })}>
              Delete meal
            </Button>
          )}
        />
      </form>
    </Modal>
  );
}
