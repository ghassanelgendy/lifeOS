/** Ticks the planned meals of a day, for a tick on the Meals habit. It never removes a meal tick. */
import type { QueryClient } from '@tanstack/react-query';
import { dropQueuedState, isNetworkError, isOnline, isPermanentError, queueState, writeMealLog } from './offlineSync';

const MEAL_LOG_KEY = 'bio-meal-logs';

export async function writePlannedMeals(
  userId: string,
  date: string,
  mealIds: readonly string[],
  queryClient: QueryClient,
): Promise<void> {
  if (mealIds.length === 0) return;
  queryClient.setQueryData<string[]>([MEAL_LOG_KEY, userId, date], (ids) =>
    ids && [...new Set([...ids, ...mealIds])]);
  let queued = false;
  for (const meal_id of mealIds) {
    const payload = { user_id: userId, date, meal_id, eaten: true };
    const op = { entity: 'meal_logs', op: 'set', payload } as const;
    const error = isOnline() ? (await writeMealLog(payload)).error : { message: 'offline' };
    if (!error) await dropQueuedState(op);
    else if (isNetworkError(error)) {
      queued = true;
      await queueState(op);
    } else if (!isPermanentError(error)) throw error;
  }
  if (!queued) await queryClient.invalidateQueries({ queryKey: [MEAL_LOG_KEY] });
}
