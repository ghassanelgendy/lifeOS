/** Freezes what ticked days held before a meal or food is edited in place. */
import { format } from 'date-fns';
import { supabase } from './supabase';

export const DAY_MEAL_KEY = ['bio-day-meals'];

const MISSING_TABLE_CODES = new Set(['PGRST205', '42P01', 'PGRST202']);

export const isMissingTable = (e: unknown): boolean => {
  if (typeof e !== 'object' || e === null || !('code' in e)) return false;
  const code = (e as { code?: unknown }).code;
  return typeof code === 'string' && MISSING_TABLE_CODES.has(code);
};

type HistoryCall =
  | ['snapshot_meal_history', { p_meal_id: string }]
  | ['snapshot_food_history', { p_food_id: string }];

/**
 * Call before the edit, and give up on the edit if this returns an error.
 * Before the migration is applied the function does not exist: the edit goes ahead as it always did.
 */
export async function keepHistory(...[name, args]: HistoryCall): Promise<{ error: unknown }> {
  const { error } = await supabase.rpc(name, { ...args, p_today: format(new Date(), 'yyyy-MM-dd') });
  return { error: error && !isMissingTable(error) ? error : null };
}
