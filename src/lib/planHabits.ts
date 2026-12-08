/**
 * Health plan items (gym, meals, fasting) as ordinary habits. One "anchor" habit per kind, with a
 * fixed id, carries the dates it is due in `habits.plan_schedule`. The app writes that column from
 * the plan (planSync.ts); everything that asks "is this habit due?" only reads it.
 */
import { addDays, format, parseISO, subDays } from 'date-fns';
import { v5 as uuidv5 } from 'uuid';
import { resolveDay } from './bioPlan';
import type { DayOverride, TrainingPlan } from '../types/bioPlan';

export type PlanSource = 'gym' | 'meals' | 'fasting';
export const PLAN_SOURCES: readonly PlanSource[] = ['gym', 'meals', 'fasting'];

/** Namespace of the anchor ids. Changing it would orphan every anchor: never change it. */
export const PLAN_NS = 'b7f0d2a4-6c1e-4f8a-9d53-2e41c8a7b690';

/** Anchors are never due by weekday, so builds that do not know them show and remind nothing. */
export const PLAN_WEEK_SENTINEL: readonly number[] = [-1];

export const PLAN_PAST_DAYS = 60;
export const PLAN_FUTURE_DAYS = 30;

export interface PlanEntry {
  due: boolean;
  /** HH:mm. Gym time, or Maghrib on a fasting day. */
  time?: string;
  /** Workout name, meal count or fasting reason. */
  label?: string;
  /** Meal ids planned that day (today and later only). */
  meals?: string[];
}

/** Per-anchor settings, kept on the row so another device saving the app settings cannot drop them. */
export interface PlanPrefs {
  gymLeadMin: number;
  fastingEve: boolean;
  fastingEveTime: string;
  /** Set while the anchor is switched off; the gap is not due when it is switched on again. */
  disabledOn?: string;
}

/** `habits.plan_schedule`: yyyy-MM-dd to entry, plus `prefs`. */
export type PlanSchedule = { prefs?: Partial<PlanPrefs> } & { [date: string]: PlanEntry | Partial<PlanPrefs> | undefined };

export interface PlanHabitRow {
  id?: string;
  user_id?: string | null;
  plan_schedule?: PlanSchedule | null;
}

const ids = new Map<string, string>();

export function planHabitId(userId: string, source: PlanSource): string {
  const name = `${userId}:${source}`;
  let id = ids.get(name);
  if (!id) ids.set(name, (id = uuidv5(name, PLAN_NS)));
  return id;
}

/** Which plan item a habit stands for. Decided by its id alone, whatever else was edited. */
export function planSourceOf(habit: PlanHabitRow | null | undefined): PlanSource | null {
  const { id, user_id } = habit ?? {};
  if (!id || !user_id) return null;
  return PLAN_SOURCES.find((source) => planHabitId(user_id, source) === id) ?? null;
}

/** A plan item shown as a task is left out of the habit lists; it still counts like any habit. */
export const isListedHabit = (habit: PlanHabitRow & { show_in_tasks?: boolean }) =>
  !(habit.show_in_tasks && planSourceOf(habit));

const dayKey = (date: Date | string) => (typeof date === 'string' ? date.slice(0, 10) : format(date, 'yyyy-MM-dd'));

export function planEntry(habit: PlanHabitRow, date: Date | string): PlanEntry | undefined {
  return habit.plan_schedule?.[dayKey(date)] as PlanEntry | undefined;
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
export const isPlanTime = (value: unknown): value is string => typeof value === 'string' && TIME.test(value);

export const DEFAULT_PLAN_PREFS: PlanPrefs = { gymLeadMin: 30, fastingEve: true, fastingEveTime: '20:00' };

export function planPrefs(habit: PlanHabitRow): PlanPrefs {
  const saved = habit.plan_schedule?.prefs ?? {};
  const lead = Number(saved.gymLeadMin);
  return {
    gymLeadMin: saved.gymLeadMin != null && Number.isFinite(lead) ? Math.min(240, Math.max(0, Math.round(lead))) : 30,
    fastingEve: saved.fastingEve ?? true,
    fastingEveTime: isPlanTime(saved.fastingEveTime) ? saved.fastingEveTime : '20:00',
    ...(saved.disabledOn ? { disabledOn: saved.disabledOn } : {}),
  };
}

export interface PlanInputs {
  plan: TrainingPlan;
  overrides: readonly DayOverride[];
  skipped: readonly string[];
  offDays?: readonly string[];
  /** Maghrib as HH:mm, or null where the location is unknown. */
  maghrib: (date: Date) => string | null;
}

export function buildPlanEntry(source: PlanSource, date: string, inputs: PlanInputs): PlanEntry {
  const day = parseISO(date);
  const resolved = resolveDay(day, inputs.plan, inputs.overrides.find((o) => o.date === date), inputs.skipped, inputs.offDays);
  if (source === 'gym') {
    return resolved.workout
      ? { due: true, ...(resolved.gymTime ? { time: resolved.gymTime } : {}), label: resolved.workout }
      : { due: false };
  }
  if (source === 'meals') {
    const meals = resolved.meals.map((m) => m.id);
    if (meals.length === 0) return { due: false };
    return { due: true, label: meals.length === 1 ? '1 meal' : `${meals.length} meals`, meals };
  }
  if (!resolved.fasting) return { due: false };
  const time = inputs.maghrib(day);
  return { due: true, ...(time ? { time } : {}), label: resolved.reason };
}

const same = (a: PlanEntry | undefined, b: PlanEntry) =>
  !!a && a.due === b.due && a.time === b.time && a.label === b.label && String(a.meals ?? '') === String(b.meals ?? '');

export interface ScheduleChange {
  /** Past dates: written only where nothing is recorded yet. */
  fill: Record<string, PlanEntry>;
  /** Today, later and explicitly edited dates: overwrite. */
  set: Record<string, PlanEntry>;
}

/** Whole days from `from` to `to`, both included. */
export function dateRange(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = parseISO(from); dayKey(d) <= to; d = addDays(d, 1)) out.push(dayKey(d));
  return out;
}

/**
 * What has to be written so the anchor's schedule matches the plan. Recorded past dates are history:
 * a plan edit never rewrites them.
 */
export function scheduleChange(
  habit: PlanHabitRow & { created_at?: string },
  source: PlanSource,
  inputs: PlanInputs,
  today: string,
): ScheduleChange {
  const change: ScheduleChange = { fill: {}, set: {} };
  const now = parseISO(today);
  const oldest = dayKey(subDays(now, PLAN_PAST_DAYS));
  const created = habit.created_at ? dayKey(parseISO(habit.created_at)) : today;
  for (const date of dateRange(created > oldest ? created : oldest, dayKey(subDays(now, 1)))) {
    if (planEntry(habit, date)) continue;
    const { meals: _, ...entry } = buildPlanEntry(source, date, inputs);
    change.fill[date] = entry;
  }
  for (const date of dateRange(today, dayKey(addDays(now, PLAN_FUTURE_DAYS)))) {
    const entry = buildPlanEntry(source, date, inputs);
    if (!same(planEntry(habit, date), entry)) change.set[date] = entry;
  }
  return change;
}

/** Something the user did to particular dates, which may therefore rewrite their past entries. */
export type PlanEdit =
  | { kind: 'skip'; date: string }
  | { kind: 'off'; date: string }
  | { kind: 'override'; date: string; before: DayOverride | null };

/**
 * Past entries an explicit edit changes. A skip or off day moves the gym on that date and after it;
 * a changed day moves only that date, and only for the items it actually changed.
 */
export function editedEntries(
  source: PlanSource,
  edit: PlanEdit,
  inputs: PlanInputs,
  today: string,
): Record<string, PlanEntry> {
  if (edit.date >= today) return {}; // Today and later are rewritten anyway.
  const isShiftEdit = edit.kind === 'skip' || edit.kind === 'off';
  if (isShiftEdit && source !== 'gym') return {};
  const offDays = inputs.offDays ?? [];
  const before: PlanInputs = edit.kind === 'skip'
    ? {
        ...inputs,
        skipped: inputs.skipped.includes(edit.date)
          ? inputs.skipped.filter((d) => d !== edit.date)
          : [...inputs.skipped, edit.date],
      }
    : edit.kind === 'off'
      ? {
          ...inputs,
          offDays: offDays.includes(edit.date)
            ? offDays.filter((d) => d !== edit.date)
            : [...offDays, edit.date],
        }
      : {
          ...inputs,
          overrides: [...inputs.overrides.filter((o) => o.date !== edit.date), ...(edit.before ? [edit.before] : [])],
        };
  const last = isShiftEdit ? dayKey(subDays(parseISO(today), 1)) : edit.date;
  const out: Record<string, PlanEntry> = {};
  for (const date of dateRange(edit.date, last)) {
    const { meals: _a, ...was } = buildPlanEntry(source, date, before);
    const { meals: _b, ...is } = buildPlanEntry(source, date, inputs);
    if (!same(was, is)) out[date] = is;
  }
  return out;
}

/** A meals day is complete when every planned meal is ticked. */
export function mealsComplete(planned: readonly string[], eaten: readonly string[]): boolean {
  return planned.length > 0 && planned.every((id) => eaten.includes(id));
}
