/**
 * Writes `habits.plan_schedule` for the user's plan habits. It reads the plan, the day changes and
 * the skipped days from the server each time: the cached copies may be days old, and a past date,
 * once written, is history.
 */
import { addDays, format, subDays } from 'date-fns';
import { CalculationMethod, Coordinates, Madhab, PrayerTimes } from 'adhan';
import { useUIStore } from '../stores/useUIStore';
import { applyRemoteUiPatch } from './applyRemoteUi';
import { isOnline } from './offlineSync';
import { announcePlanChanged } from './planEvents';
import {
  editedEntries, PLAN_FUTURE_DAYS, PLAN_PAST_DAYS, PLAN_SOURCES, PLAN_WEEK_SENTINEL, planHabitId,
  planSourceOf, scheduleChange, type PlanEdit, type PlanInputs, type PlanSchedule,
} from './planHabits';
import { settingsDirty } from './settingsDirty';
import { supabase } from './supabase';
import { parsePersistedUiFromRemote } from './userAppSettings';
import type { DayOverride, TrainingPlan } from '../types/bioPlan';

const EDITS_KEY = 'lifeos_plan_edits';

interface StoredEdit { userId: string; edit: PlanEdit }

function readEdits(): StoredEdit[] {
  try {
    return JSON.parse(localStorage.getItem(EDITS_KEY) ?? '[]') as StoredEdit[];
  } catch {
    return [];
  }
}

function writeEdits(edits: StoredEdit[]): void {
  try {
    localStorage.setItem(EDITS_KEY, JSON.stringify(edits.slice(-50)));
  } catch {
    // Storage unavailable: past dates keep their recorded value.
  }
}

/** The plan changed: have the schedules rewritten. An explicit edit is kept until it was applied. */
export function requestPlanSync(userId?: string, edit?: PlanEdit): void {
  if (userId && edit) writeEdits([...readEdits(), { userId, edit }]);
  announcePlanChanged();
}

export const planHabitIds = (userId: string) => PLAN_SOURCES.map((source) => planHabitId(userId, source));

export function maghribTime(lat: number | null | undefined, lng: number | null | undefined) {
  return (date: Date): string | null => {
    if (!lat || !lng) return null;
    const params = CalculationMethod.MuslimWorldLeague();
    params.madhab = Madhab.Shafi;
    const { maghrib } = new PrayerTimes(new Coordinates(lat, lng), date, params);
    return Number.isNaN(maghrib.getTime()) ? null : format(maghrib, 'HH:mm');
  };
}

interface AnchorRow {
  id: string;
  user_id: string;
  created_at: string;
  frequency: string;
  week_days: number[] | null;
  is_archived: boolean;
  plan_schedule: PlanSchedule | null;
}

async function fetchInputs(userId: string, today: Date): Promise<PlanInputs | null> {
  const iso = (d: Date) => format(d, 'yyyy-MM-dd');
  // Read before fetching: a save that lands meanwhile clears the flag, but the fetched copy is still old.
  const dirtyBefore = settingsDirty(userId);
  const [plan, overrides, settings] = await Promise.all([
    supabase.from('training_plans')
      .select('id, fasting_weekdays, fast_white_days, hijri_offset, gym_time_normal, gym_time_fasting, plan_days(weekday, workout_type, gym_time), plan_meals(id, day_kind, sort_order)')
      .eq('user_id', userId).maybeSingle(),
    supabase.from('day_overrides').select('date, fasting, workout_type, gym_time').eq('user_id', userId)
      .gte('date', iso(subDays(today, PLAN_PAST_DAYS))).lte('date', iso(addDays(today, PLAN_FUTURE_DAYS))),
    supabase.from('user_app_settings').select('settings').eq('user_id', userId).maybeSingle(),
  ]);
  if (plan.error || overrides.error || settings.error || !plan.data) return null;

  const remote = parsePersistedUiFromRemote(settings.data?.settings) ?? {};
  const dirty = dirtyBefore || settingsDirty(userId);
  // Skips & off days made on another device; an unsaved change made here is newer than the server copy.
  if (!dirty && (remote.skippedWorkoutDays || remote.offWorkoutDays)) {
    applyRemoteUiPatch({
      ...(remote.skippedWorkoutDays ? { skippedWorkoutDays: remote.skippedWorkoutDays } : {}),
      ...(remote.offWorkoutDays ? { offWorkoutDays: remote.offWorkoutDays } : {}),
    });
  }
  const local = useUIStore.getState();
  return {
    plan: plan.data as unknown as TrainingPlan,
    overrides: (overrides.data ?? []) as DayOverride[],
    skipped: (dirty ? undefined : remote.skippedWorkoutDays) ?? local.skippedWorkoutDays,
    offDays: (dirty ? undefined : remote.offWorkoutDays) ?? local.offWorkoutDays,
    maghrib: maghribTime(local.prayerLatitude, local.prayerLongitude),
  };
}

async function runSync(userId: string): Promise<boolean> {
  if (!isOnline()) return false;
  const anchors = await supabase.from('habits')
    .select('id, user_id, created_at, frequency, week_days, is_archived, plan_schedule')
    .in('id', planHabitIds(userId));
  // An error here includes a database without the column yet: nothing to do.
  if (anchors.error) return false;
  const active = ((anchors.data ?? []) as AnchorRow[]).filter((a) => !a.is_archived);
  if (active.length === 0) return false;

  const now = new Date();
  const today = format(now, 'yyyy-MM-dd');
  let wrote = false;

  // A build that does not know plan habits may have saved weekdays on one.
  for (const anchor of active) {
    if (anchor.frequency === 'Weekly' && String(anchor.week_days) === String(PLAN_WEEK_SENTINEL)) continue;
    const { error } = await supabase.from('habits')
      .update({ frequency: 'Weekly', week_days: [...PLAN_WEEK_SENTINEL] }).eq('id', anchor.id);
    wrote ||= !error;
  }

  const edits = readEdits();
  const inputs = await fetchInputs(userId, now);
  if (!inputs) return wrote;

  for (const anchor of active) {
    const source = planSourceOf(anchor)!;
    const change = scheduleChange(anchor, source, inputs, today);
    for (const { userId: owner, edit } of edits) {
      if (owner === userId) Object.assign(change.set, editedEntries(source, edit, inputs, today));
    }
    if (Object.keys(change.fill).length + Object.keys(change.set).length === 0) continue;
    // One statement on the server, so two devices cannot overwrite each other's dates.
    const { error } = await supabase.rpc('merge_plan_schedule', {
      p_habit_id: anchor.id, p_set: change.set, p_fill: change.fill,
    });
    if (error) return wrote;
    wrote = true;
  }
  // Only what was read before the fetch has been applied.
  const applied = new Set(edits.map((e) => JSON.stringify(e)));
  writeEdits(readEdits().filter((e) => e.userId !== userId || !applied.has(JSON.stringify(e))));
  return wrote;
}

let queue: Promise<unknown> = Promise.resolve();

/** Runs one sync at a time. True when a plan habit row changed. */
export function syncPlanSchedules(userId: string): Promise<boolean> {
  const run = queue.then(() => runSync(userId));
  queue = run.catch(() => undefined);
  return run;
}
