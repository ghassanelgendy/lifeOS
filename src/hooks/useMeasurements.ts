import { useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useAuth } from './useAuth';
import { usePlanWrite } from './useBioPlan';
import type { BodyMeasurement } from '../lib/measurements';

const KEY = ['body-measurements'];

/** All of the user's measurements, newest first. */
export function useMeasurements() {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...KEY, user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('body_measurements')
        .select('id, date, waist_cm, chest_cm, arm_cm, thigh_cm')
        .eq('user_id', user!.id)
        .order('date', { ascending: false });
      if (error) throw error;
      return (data ?? []) as BodyMeasurement[];
    },
    enabled: !!user?.id,
  });
}

/** One entry per day: saving a date again replaces it. */
export const useSaveMeasurement = () =>
  usePlanWrite<Omit<BodyMeasurement, 'id'>>([KEY], (row, user_id) =>
    supabase.from('body_measurements').upsert({ ...row, user_id }, { onConflict: 'user_id,date' }));

export const useDeleteMeasurement = () =>
  usePlanWrite<string>([KEY], (id) => supabase.from('body_measurements').delete().eq('id', id));
