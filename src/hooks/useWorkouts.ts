import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { format, subDays, parseISO } from 'date-fns';
import { supabase } from '../lib/supabase';
import { useAuth } from './useAuth';
import { usePlanWrite } from './useBioPlan';
import { addToOfflineQueue, isOnline, writeSetSession, type SetSession } from '../lib/offlineSync';
import { lastSession, maxWeightSet, mergeExerciseMax, pickLatestSession, sameWorkout } from '../lib/workout';
import type { CatalogExercise } from '../data/exerciseCatalog';
import type { Exercise, ExerciseMax, ExerciseStats, PlanExercise, SetLog } from '../types/workout';

// Shared prefix: deleting an exercise also removes its workout slots.
const EXERCISE_KEY = ['bio-exercises'];
const LIBRARY_KEY = [...EXERCISE_KEY, 'library'];
const SLOTS_KEY = [...EXERCISE_KEY, 'slots'];
const LOGS_KEY = ['bio-set-logs'];

export interface ExerciseStatsRow {
  id: string;
  max_set?: Pick<SetLog, 'date' | 'reps' | 'weight_kg' | 'set_number'>[] | null;
  recent?: SetLog[] | null;
}

/** Converts PostgREST embedded `max_set` + `recent` rows into per-exercise all-time stats. */
export function parseExerciseStatsRows(rows: readonly ExerciseStatsRow[]): Record<string, ExerciseStats> {
  const out: Record<string, ExerciseStats> = {};
  for (const row of rows) {
    const rawMax = row.max_set?.[0];
    const max = rawMax
      ? {
          weight_kg: Number(rawMax.weight_kg) || 0,
          reps: Number(rawMax.reps) || 0,
          date: String(rawMax.date),
        }
      : null;
    const recent = (row.recent ?? []).map((s) => ({
      ...s,
      exercise_id: s.exercise_id ?? row.id,
      weight_kg: Number(s.weight_kg) || 0,
      reps: Number(s.reps) || 0,
      set_number: Number(s.set_number) || 0,
    }));
    const latestDate = recent[0]?.date;
    const last = latestDate
      ? recent.filter((s) => s.date === latestDate).sort((a, b) => a.set_number - b.set_number)
      : [];
    out[row.id] = { max, last };
  }
  return out;
}

function cachedStats(
  client: QueryClient,
  userId: string | undefined,
  ids: string[] | undefined,
  beforeDate?: string,
): Record<string, ExerciseStats> {
  const out: Record<string, ExerciseStats> = {};
  const allow = ids ? new Set(ids) : null;
  for (const [key, data] of client.getQueriesData<Record<string, ExerciseStats>>({ queryKey: [...LOGS_KEY, 'stats'] })) {
    if (key[2] !== userId || !data) continue;
    for (const [id, entry] of Object.entries(data)) {
      if (allow && !allow.has(id)) continue;
      const cur = out[id] ?? { max: null, last: [] };
      const validLast = beforeDate ? entry.last.filter((s) => s.date < beforeDate) : entry.last;
      out[id] = {
        max: mergeExerciseMax(cur.max, entry.max),
        last: pickLatestSession(cur.last, validLast),
      };
    }
  }
  for (const [key, data] of client.getQueriesData<SetLog[]>({ queryKey: LOGS_KEY })) {
    if (key[1] !== userId || !Array.isArray(data)) continue;
    for (const log of data) {
      if (allow && !allow.has(log.exercise_id)) continue;
      if (beforeDate && log.date >= beforeDate) continue;
      const cur = out[log.exercise_id] ?? { max: null, last: [] };
      const sameDateLogs = data.filter((l) => l.exercise_id === log.exercise_id && l.date === log.date);
      out[log.exercise_id] = {
        max: cur.max,
        last: pickLatestSession(cur.last, sameDateLogs),
      };
    }
  }
  return out;
}

/**
 * All-time max weight (with reps & date) and true last-session sets across all history,
 * fetched in a single low-egress PostgREST query using embedded resource limits.
 * When `beforeDate` is omitted, `last` is the most recent session overall; when given, strictly before `beforeDate`.
 */
export function useExerciseStats(exerciseIds?: string[], beforeDate?: string) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const ids = exerciseIds ? [...new Set(exerciseIds)].sort() : undefined;
  return useQuery({
    queryKey: [...LOGS_KEY, 'stats', user?.id, beforeDate ?? 'all', ids ?? 'all'],
    queryFn: async () => {
      let query = supabase
        .from('exercises')
        .select(
          'id, max_set:set_logs(date, reps, weight_kg, set_number), recent:set_logs(date, exercise_id, plan_exercise_id, set_number, reps, weight_kg)',
        )
        .eq('user_id', user!.id)
        .order('weight_kg', { referencedTable: 'max_set', ascending: false })
        .order('reps', { referencedTable: 'max_set', ascending: false })
        .order('date', { referencedTable: 'max_set', ascending: false })
        .limit(1, { referencedTable: 'max_set' })
        .order('date', { referencedTable: 'recent', ascending: false })
        .order('set_number', { referencedTable: 'recent', ascending: true })
        .limit(20, { referencedTable: 'recent' });
      if (ids) query = query.in('id', ids);
      if (beforeDate) query = query.lt('recent.date', beforeDate);
      const { data, error } = await query;
      if (error) throw error;
      return parseExerciseStatsRows((data ?? []) as ExerciseStatsRow[]);
    },
    enabled: !!user?.id && (ids === undefined || ids.length > 0),
    placeholderData: () => (isOnline() ? undefined : cachedStats(queryClient, user?.id, ids, beforeDate)),
  });
}

export function useExercises() {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...LIBRARY_KEY, user?.id],
    queryFn: async () => {
      const { data, error } = await supabase.from('exercises').select('id, name, muscle_group, increment_kg, image_urls, instructions, primary_muscles, secondary_muscles')
        .eq('user_id', user!.id).order('name');
      if (error) throw error;
      return (data ?? []) as Exercise[];
    },
    enabled: !!user?.id,
  });
}

export function usePlanExercises() {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...SLOTS_KEY, user?.id],
    queryFn: async () => {
      const { data, error } = await supabase.from('plan_exercises').select('*').eq('user_id', user!.id);
      if (error) throw error;
      return (data ?? []) as PlanExercise[];
    },
    enabled: !!user?.id,
  });
}

/** Sets of these exercises in the 180 days up to `date`, newest first (egress budget). */
export function useSetLogs(exerciseIds: string[], date: string) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const ids = [...exerciseIds].sort();
  return useQuery({
    queryKey: [...LOGS_KEY, user?.id, date, ids],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('set_logs')
        .select('date, exercise_id, plan_exercise_id, set_number, reps, weight_kg')
        .eq('user_id', user!.id)
        .in('exercise_id', ids)
        .gte('date', format(subDays(parseISO(date), 180), 'yyyy-MM-dd'))
        .lte('date', date)
        .order('date', { ascending: false })
        .limit(600);
      if (error) throw error;
      return (data ?? []) as SetLog[];
    },
    enabled: !!user?.id && ids.length > 0,
    // Offline on a day that was never loaded: show the sets other days already loaded.
    placeholderData: () => (isOnline() ? undefined : cachedLogs(queryClient, user?.id, ids, date)),
  });
}

function cachedLogs(client: QueryClient, userId: string | undefined, ids: string[], date: string): SetLog[] {
  const seen = new Map<string, SetLog>();
  for (const [key, data] of client.getQueriesData<SetLog[]>({ queryKey: LOGS_KEY })) {
    if (key[1] !== userId || !Array.isArray(data)) continue;
    for (const log of data ?? []) {
      if (ids.includes(log.exercise_id) && log.date <= date) {
        seen.set(`${log.date}:${log.exercise_id}:${log.set_number}`, log);
      }
    }
  }
  return [...seen.values()].sort((a, b) => b.date.localeCompare(a.date));
}

/** Which exercise each planned slot was logged as on one date (survives a reload after a swap). */
export function useDayLogs(date: string) {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...LOGS_KEY, 'day', user?.id, date],
    queryFn: async () => {
      const { data, error } = await supabase.from('set_logs').select('exercise_id, plan_exercise_id')
        .eq('user_id', user!.id).eq('date', date);
      if (error) throw error;
      return (data ?? []) as Pick<SetLog, 'exercise_id' | 'plan_exercise_id'>[];
    },
    enabled: !!user?.id,
  });
}

export type ExerciseInput = Omit<Exercise, 'id'> & { id?: string };

export const useSaveExercise = () =>
  usePlanWrite<ExerciseInput>([LIBRARY_KEY], ({ id, ...exercise }, user_id) =>
    id
      ? supabase.from('exercises').update(exercise).eq('id', id)
      : supabase.from('exercises').insert({ ...exercise, user_id }));

/** Finds a library exercise by name or inserts it from the catalog, returning its id. */
export function useEnsureExercise() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (item: CatalogExercise): Promise<string> => {
      if (!user?.id) throw new Error('Not signed in');
      const { data: existing, error: selectError } = await supabase
        .from('exercises')
        .select('id, name')
        .eq('user_id', user.id);
      if (selectError) throw selectError;
      const wanted = item.name.trim().toLowerCase();
      const match = (existing ?? []).find((row) => String(row.name).trim().toLowerCase() === wanted);
      if (match) return match.id as string;

      const { data: inserted, error: insertError } = await supabase
        .from('exercises')
        .insert({
          name: item.name,
          muscle_group: item.muscle_group,
          increment_kg: item.increment_kg,
          image_urls: item.image_urls,
          instructions: item.instructions,
          primary_muscles: item.primary_muscles,
          secondary_muscles: item.secondary_muscles,
          user_id: user.id,
        })
        .select('id')
        .single();
      if (insertError) throw insertError;
      return inserted.id as string;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: LIBRARY_KEY }),
  });
}

export const useDeleteExercise = () =>
  usePlanWrite<string>([EXERCISE_KEY], (id) => supabase.from('exercises').delete().eq('id', id));

export type SlotInput = Omit<PlanExercise, 'id'> & { id?: string };

export const useSaveSlot = () =>
  usePlanWrite<SlotInput>([SLOTS_KEY], ({ id, ...slot }, user_id) =>
    id
      ? supabase.from('plan_exercises').update(slot).eq('id', id)
      : supabase.from('plan_exercises').insert({ ...slot, user_id }));

export const useDeleteSlot = () =>
  usePlanWrite<string>([SLOTS_KEY], (id) => supabase.from('plan_exercises').delete().eq('id', id));

export type SessionInput = Omit<SetSession, 'user_id'>;

const isAtLeastMax = (a: ExerciseMax | null, b: ExerciseMax): boolean =>
  !!a && (a.weight_kg > b.weight_kg || (a.weight_kg === b.weight_kg && a.reps >= b.reps));

/** Shows an offline save at once, in the cache that is kept on the device. */
function applyOffline(client: QueryClient, { sets, ...session }: SetSession) {
  const rows: SetLog[] = sets.map((s, i) => ({
    ...s, date: session.date, exercise_id: session.exercise_id,
    plan_exercise_id: session.plan_exercise_id, set_number: i + 1,
  }));
  const others = (log: Pick<SetLog, 'exercise_id'> & { date?: string }) =>
    log.exercise_id !== session.exercise_id || (log.date !== undefined && log.date !== session.date);
  for (const [key, data] of client.getQueriesData<SetLog[]>({ queryKey: LOGS_KEY })) {
    if (key[1] === 'stats') continue;
    if (key[1] === 'day') {
      if (key[2] === session.user_id && key[3] === session.date) {
        client.setQueryData(key, [...(data ?? []).filter(others), ...rows]);
      }
    } else if (key[1] === session.user_id && String(key[2]) >= session.date
      && (key[3] as string[]).includes(session.exercise_id)) {
      client.setQueryData(key, [...(data ?? []).filter(others), ...rows]
        .sort((a, b) => b.date.localeCompare(a.date)));
    }
  }

  const cachedByKey = new Map<string, SetLog>();
  const coveringByKey = new Map<string, SetLog>();
  let hasCoveringLogQuery = false;
  for (const [key, data] of client.getQueriesData<SetLog[]>({ queryKey: LOGS_KEY })) {
    if (key[1] !== session.user_id || !Array.isArray(data)) continue;
    const queryDate = String(key[2]);
    const windowStart = format(subDays(parseISO(queryDate), 180), 'yyyy-MM-dd');
    const coversSession =
      queryDate >= session.date &&
      windowStart <= session.date &&
      Array.isArray(key[3]) &&
      (key[3] as string[]).includes(session.exercise_id);
    if (coversSession) hasCoveringLogQuery = true;
    for (const log of data) {
      if (log.exercise_id !== session.exercise_id || log.date === session.date) continue;
      const k = `${log.date}:${log.set_number}`;
      cachedByKey.set(k, log);
      if (coversSession) coveringByKey.set(k, log);
    }
  }
  const cachedRows = [...cachedByKey.values(), ...rows];
  const coveringRows = [...coveringByKey.values(), ...rows];
  const cachedMax = maxWeightSet(cachedRows, session.exercise_id);
  const sessionMax = maxWeightSet(rows, session.exercise_id);
  const hasOtherCachedDates = cachedByKey.size > 0;

  for (const [key, data] of client.getQueriesData<Record<string, ExerciseStats>>({ queryKey: [...LOGS_KEY, 'stats'] })) {
    if (key[2] !== session.user_id || !data) continue;
    const beforeDate = key[3] === 'all' ? undefined : String(key[3]);
    const idFilter = key[4];
    if (Array.isArray(idFilter) && !idFilter.includes(session.exercise_id)) continue;
    const prev = data[session.exercise_id] ?? { max: null, last: [] };

    let nextMax: ExerciseMax | null;
    if (!prev.max) {
      nextMax = prev.last.length > 0 || hasOtherCachedDates ? null : sessionMax;
    } else if (prev.max.date !== session.date) {
      nextMax = mergeExerciseMax(prev.max, sessionMax);
    } else if (isAtLeastMax(cachedMax, prev.max)) {
      nextMax = cachedMax;
    } else {
      nextMax = null;
    }

    let nextLast = prev.last;
    if (!beforeDate || session.date < beforeDate) {
      if (rows.length > 0) {
        nextLast = prev.last[0]?.date === session.date ? rows : pickLatestSession(prev.last, rows);
      } else if (prev.last[0]?.date === session.date) {
        nextLast = hasCoveringLogQuery
          ? lastSession(coveringRows, session.exercise_id, session.date)
          : [];
      }
    }

    client.setQueryData(key, { ...data, [session.exercise_id]: { max: nextMax, last: nextLast } });
  }
}

/** Replaces one exercise's sets for a date. Offline, the sets are queued and sent on reconnect. */
export function useSaveSets() {
  const { user } = useAuth();
  const client = useQueryClient();
  return useMutation({
    // Run while offline too, instead of waiting for a connection.
    networkMode: 'always',
    mutationFn: async (input: SessionInput) => {
      if (!user?.id) throw new Error('Not signed in');
      const session = { ...input, user_id: user.id };
      if (!isOnline()) {
        await addToOfflineQueue({ entity: 'set_logs', op: 'replace', payload: session });
        applyOffline(client, session);
        return;
      }
      const { error } = await writeSetSession(session);
      if (error) throw error;
      await client.invalidateQueries({ queryKey: LOGS_KEY });
    },
  });
}

export interface ProgramDayInput {
  planId: string;
  workout: string;
  items: {
    exercise: ExerciseInput;
    slot: Pick<PlanExercise, 'sets' | 'rep_min' | 'rep_max' | 'rest_seconds' | 'note'>;
  }[];
}

/**
 * Copies a program day into one workout: saves the exercises the library lacks, then adds
 * them after the workout's own. Exercises the workout already has are left as they are.
 */
export const useAddProgramDay = () =>
  usePlanWrite<ProgramDayInput>([EXERCISE_KEY], async ({ planId, workout, items }, user_id) => {
    const key = (name: string) => name.trim().toLowerCase();
    const library = await supabase.from('exercises').select('id, name').eq('user_id', user_id);
    if (library.error) return library;
    const ids = new Map((library.data ?? []).map((e) => [key(e.name), e.id as string]));
    const missing = items.filter((i) => !ids.has(key(i.exercise.name)));
    if (missing.length > 0) {
      const added = await supabase.from('exercises')
        .insert(missing.map((i) => ({ ...i.exercise, user_id }))).select('id, name');
      if (added.error) return added;
      for (const e of added.data ?? []) ids.set(key(e.name), e.id as string);
    }
    const existing = await supabase.from('plan_exercises')
      .select('workout, exercise_id, sort_order').eq('user_id', user_id).eq('plan_id', planId);
    if (existing.error) return existing;
    const here = (existing.data ?? []).filter((s) => sameWorkout(s.workout, workout));
    const taken = new Set(here.map((s) => s.exercise_id));
    const first = here.reduce((max, s) => Math.max(max, s.sort_order), 0) + 1;
    const rows = items
      .map((i) => ({ ...i.slot, exercise_id: ids.get(key(i.exercise.name))! }))
      .filter((row) => !taken.has(row.exercise_id))
      .map((row, i) => ({
        ...row, user_id, plan_id: planId, workout: here[0]?.workout ?? workout, sort_order: first + i,
      }));
    return rows.length > 0 ? supabase.from('plan_exercises').insert(rows) : { error: null };
  });
