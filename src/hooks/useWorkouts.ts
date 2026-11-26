import { useQuery } from '@tanstack/react-query';
import { format, subDays, parseISO } from 'date-fns';
import { supabase } from '../lib/supabase';
import { useAuth } from './useAuth';
import { usePlanWrite } from './useBioPlan';
import type { Exercise, PlanExercise, SetLog } from '../types/workout';

// Shared prefix: deleting an exercise also removes its workout slots.
const EXERCISE_KEY = ['bio-exercises'];
const LIBRARY_KEY = [...EXERCISE_KEY, 'library'];
const SLOTS_KEY = [...EXERCISE_KEY, 'slots'];
const LOGS_KEY = ['bio-set-logs'];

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
  });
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

export interface SessionInput {
  date: string;
  exercise_id: string;
  plan_exercise_id: string;
  sets: { reps: number; weight_kg: number }[];
}

/** Replaces one exercise's sets for a date: upsert first, so a failure never loses logged sets. */
export const useSaveSets = () =>
  usePlanWrite<SessionInput>([LOGS_KEY], async ({ date, exercise_id, plan_exercise_id, sets }, user_id) => {
    if (sets.length > 0) {
      const rows = sets.map((s, i) => ({ ...s, user_id, date, exercise_id, plan_exercise_id, set_number: i + 1 }));
      const saved = await supabase.from('set_logs').upsert(rows, { onConflict: 'user_id,date,exercise_id,set_number' });
      if (saved.error) return saved;
    }
    return supabase.from('set_logs').delete()
      .eq('user_id', user_id).eq('date', date).eq('exercise_id', exercise_id).gt('set_number', sets.length);
  });
