import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useAuth } from './useAuth';
import { usePlanWrite } from './useBioPlan';
import type { GroceryItem, GroceryItemInput, GroceryPeriod, GroceryRun } from '../types/grocery';

const ITEM_KEY = ['bio-grocery-items'];
const RUN_KEY = ['bio-grocery-runs'];

export function useGroceryItems() {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...ITEM_KEY, user?.id],
    queryFn: async () => {
      const { data, error } = await supabase.from('grocery_items')
        .select('id, name, quantity, unit, price_egp')
        .eq('user_id', user!.id).order('name');
      if (error) throw error;
      return (data ?? []) as GroceryItem[];
    },
    enabled: !!user?.id,
  });
}

/** Grocery tasks whose dates are not over yet. `today` is yyyy-MM-dd. */
export function useGroceryRuns(today: string) {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...RUN_KEY, user?.id, today],
    queryFn: async () => {
      const { data, error } = await supabase.from('grocery_runs')
        .select('id, task_id, period, period_start, period_end, repeat')
        .eq('user_id', user!.id).gt('period_end', today).order('period_start');
      if (error) throw error;
      return (data ?? []) as GroceryRun[];
    },
    enabled: !!user?.id,
    // Ticking off a task elsewhere in the app can add a run.
    refetchOnMount: 'always',
  });
}

export const useSaveGroceryItem = () =>
  usePlanWrite<GroceryItemInput>([ITEM_KEY], ({ id, ...item }, user_id) =>
    id
      ? supabase.from('grocery_items').update(item).eq('id', id)
      : supabase.from('grocery_items').insert({ ...item, user_id }));

export const useFillGroceryItems = () =>
  usePlanWrite<GroceryItemInput[]>([ITEM_KEY], (items, user_id) =>
    supabase.from('grocery_items').upsert(
      items.map(({ name, quantity, unit, price_egp }) => ({ name, quantity, unit, price_egp, user_id })),
      { onConflict: 'user_id,name' }));

export const useDeleteGroceryItem = () =>
  usePlanWrite<string>([ITEM_KEY], (id) => supabase.from('grocery_items').delete().eq('id', id));

export const useStopRepeat = () =>
  usePlanWrite<string>([RUN_KEY], (id) => supabase.from('grocery_runs').update({ repeat: false }).eq('id', id));

/** Resolves to whether a new task was made; false means one already covers those dates. */
export function useCreateGroceryList() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { start: string; period: GroceryPeriod; repeat: boolean }) => {
      const { data, error } = await supabase.rpc('create_grocery_list', {
        p_start: input.start, p_period: input.period, p_repeat: input.repeat,
      });
      if (error) throw error;
      return (data as { created: boolean }).created;
    },
    onSuccess: () => Promise.all(
      [RUN_KEY, ['tasks'], ['task-lists']].map((queryKey) => queryClient.invalidateQueries({ queryKey }))),
  });
}
