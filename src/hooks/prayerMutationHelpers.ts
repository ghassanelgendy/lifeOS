import type { QueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { supabase } from '../lib/supabase';
import { isPrayerStatusComplete } from '../lib/prayerStatus';
import type { PrayerLog, PrayerStatus } from '../types/schema';

export const prayerMutationKey = (userId: string | undefined) =>
  ['prayer-status-mutation', userId] as const;

export const prayerScopeId = (userId: string | undefined) =>
  `prayer-status-${userId ?? 'anon'}`;

const erroredScopesByClient = new WeakMap<QueryClient, Set<string>>();

function subtractDaysDateStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() - days);
  return format(dt, 'yyyy-MM-dd');
}

function isDateInRange(start: unknown, end: unknown, targetDate: string): boolean {
  return typeof start === 'string' && typeof end === 'string' && targetDate >= start && targetDate <= end;
}

function doesTrackerQueryMatchDate(
  queryKey: readonly unknown[],
  userId: string | undefined,
  targetDate: string
): boolean {
  if (queryKey[0] !== 'prayer-tracker' || queryKey[1] !== userId) return false;
  const section = queryKey[2];
  if (section === 'today') return queryKey[3] === targetDate;
  if (section === 'weekly') {
    const endDate = typeof queryKey[3] === 'string' ? queryKey[3] : null;
    return !!endDate && targetDate >= subtractDaysDateStr(endDate, 6) && targetDate <= endDate;
  }
  if (section === 'backlog') return isDateInRange(queryKey[4], queryKey[5], targetDate);
  return false;
}

function doesPrayerLogsQueryMatchDate(
  queryKey: readonly unknown[],
  userId: string | undefined,
  targetDate: string
): boolean {
  if (queryKey[0] !== 'prayer-logs') return false;
  if (queryKey[1] === 'wtd') {
    return (queryKey[4] === undefined || queryKey[4] === userId) && isDateInRange(queryKey[2], queryKey[3], targetDate);
  }
  return true;
}

function doesHabitLogsQueryMatch(
  queryKey: readonly unknown[],
  userId: string | undefined,
  habitId: string,
  targetDate: string
): boolean {
  if (queryKey[0] !== 'habit-logs') return false;
  const second = queryKey[1];
  if (second === 'wtd') {
    return (queryKey[4] === undefined || queryKey[4] === userId) && isDateInRange(queryKey[2], queryKey[3], targetDate);
  }
  if (second === 'today') {
    return (queryKey[3] === undefined || queryKey[3] === userId) && queryKey[2] === targetDate;
  }
  return second === habitId && queryKey.length === 3 && (queryKey[2] === undefined || queryKey[2] === userId);
}

export function resolveNextPrayerStatus(
  queryClient: QueryClient,
  userId: string | undefined,
  dateStr: string,
  prayerHabitId: string,
  fallbackStatus: PrayerStatus | null,
  targetStatus: PrayerStatus
): PrayerStatus | null {
  const cachedLogs = queryClient.getQueryData<PrayerLog[]>(['prayer-tracker', userId, 'today', dateStr]);
  const existing = Array.isArray(cachedLogs)
    ? cachedLogs.find((l) => l.prayer_habit_id === prayerHabitId && (!l.date || l.date === dateStr))
    : undefined;
  const currentStatus: PrayerStatus | null = existing
    ? existing.status
    : cachedLogs === undefined
      ? fallbackStatus
      : null;
  return currentStatus === targetStatus ? null : targetStatus;
}

export async function deletePrayerLogWithHabitSync(input: {
  prayerHabitId: string;
  habitId: string;
  date: string;
}): Promise<{ oldStatus: PrayerStatus | null }> {
  const { data: existingPrayerLog, error: fetchErr } = await supabase
    .from('prayer_logs')
    .select('id, status, habit_log_id')
    .eq('prayer_habit_id', input.prayerHabitId)
    .eq('date', input.date)
    .maybeSingle();
  if (fetchErr) throw fetchErr;
  if (!existingPrayerLog) return { oldStatus: null };

  const oldStatus = (existingPrayerLog.status as PrayerStatus | null) ?? null;

  const { error: deleteLogErr } = await supabase
    .from('prayer_logs')
    .delete()
    .eq('id', existingPrayerLog.id);
  if (deleteLogErr) throw deleteLogErr;

  let habitLogId = existingPrayerLog.habit_log_id as string | null | undefined;
  if (!habitLogId) {
    const { data: existingHabitLog, error: habitFetchErr } = await supabase
      .from('habit_logs')
      .select('id')
      .eq('habit_id', input.habitId)
      .eq('date', input.date)
      .maybeSingle();
    if (habitFetchErr) throw habitFetchErr;
    habitLogId = existingHabitLog?.id;
  }

  if (habitLogId) {
    const { error: resetHabitErr } = await supabase
      .from('habit_logs')
      .update({ completed: false, source: 'prayer' })
      .eq('id', habitLogId);
    if (resetHabitErr) throw resetHabitErr;
  }

  return { oldStatus };
}

export function applyOptimisticPrayerUpdate(
  queryClient: QueryClient,
  params: {
    userId: string | undefined;
    prayerHabitId: string;
    habitId: string;
    date: string;
    nextStatus: PrayerStatus | null;
    initTodayIfEmpty?: boolean;
  }
): void {
  const { userId, prayerHabitId, habitId, date, nextStatus, initTodayIfEmpty = false } = params;

  const trackerFilter = {
    queryKey: ['prayer-tracker', userId],
    predicate: (query: { queryKey: readonly unknown[] }) =>
      doesTrackerQueryMatchDate(query.queryKey, userId, date),
  };
  const prayerLogsFilter = {
    queryKey: ['prayer-logs'],
    predicate: (query: { queryKey: readonly unknown[] }) =>
      doesPrayerLogsQueryMatchDate(query.queryKey, userId, date),
  };
  const habitLogsFilter = {
    queryKey: ['habit-logs'],
    predicate: (query: { queryKey: readonly unknown[] }) =>
      doesHabitLogsQueryMatch(query.queryKey, userId, habitId, date),
  };

  void queryClient.cancelQueries(trackerFilter);
  void queryClient.cancelQueries(prayerLogsFilter);
  void queryClient.cancelQueries(habitLogsFilter);

  const nowIso = new Date().toISOString();
  const completed = nextStatus !== null && isPrayerStatusComplete(nextStatus);
  const prayedAt = completed ? nowIso : null;
  const optimisticId = `optimistic-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const patchPrayerLogs = (old: unknown): unknown => {
    if (!Array.isArray(old)) return old;
    const next = [...old];
    const idx = next.findIndex(
      (l: { prayer_habit_id?: string; date?: string }) =>
        l.prayer_habit_id === prayerHabitId && (l.date === date || l.date === undefined)
    );
    if (nextStatus === null) {
      if (idx >= 0) next.splice(idx, 1);
      return next;
    }
    if (idx >= 0) {
      next[idx] = { ...next[idx], status: nextStatus, prayed_at: prayedAt, updated_at: nowIso };
    } else {
      next.push({
        id: optimisticId,
        user_id: userId,
        prayer_habit_id: prayerHabitId,
        date,
        status: nextStatus,
        prayed_at: prayedAt,
        created_at: nowIso,
        updated_at: nowIso,
      });
    }
    return next;
  };

  queryClient.setQueriesData(trackerFilter, patchPrayerLogs);

  if (initTodayIfEmpty) {
    const todayKey = ['prayer-tracker', userId, 'today', date];
    if (!Array.isArray(queryClient.getQueryData(todayKey))) {
      queryClient.setQueryData(todayKey, patchPrayerLogs([]));
    }
  }

  queryClient.setQueriesData(prayerLogsFilter, patchPrayerLogs);

  queryClient.setQueriesData(habitLogsFilter, (old: unknown) => {
    if (!Array.isArray(old)) return old;
    const next = [...old];
    const idx = next.findIndex(
      (l: { habit_id?: string; date?: string }) => l.habit_id === habitId && l.date === date
    );
    if (idx >= 0) {
      next[idx] = { ...next[idx], completed, source: 'prayer', completed_at: completed ? nowIso : null };
    } else if (completed) {
      next.push({
        id: `optimistic-habit-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        habit_id: habitId,
        date,
        completed: true,
        source: 'prayer',
        completed_at: nowIso,
      });
    }
    return next;
  });
}

export function settlePrayerMutation(
  queryClient: QueryClient,
  userId: string | undefined,
  error: unknown
): void {
  const scopeId = prayerScopeId(userId);
  if (error != null) {
    let set = erroredScopesByClient.get(queryClient);
    if (!set) {
      set = new Set();
      erroredScopesByClient.set(queryClient, set);
    }
    set.add(scopeId);
  }

  if (queryClient.isMutating({ mutationKey: prayerMutationKey(userId) }) > 1) return;

  const hadError = erroredScopesByClient.get(queryClient)?.delete(scopeId) ?? false;
  const trackerLogFilter = {
    queryKey: ['prayer-tracker', userId],
    predicate: (query: { queryKey: readonly unknown[] }) =>
      query.queryKey[2] === 'today' ||
      query.queryKey[2] === 'weekly' ||
      query.queryKey[2] === 'backlog',
  };

  if (hadError) {
    void queryClient.resetQueries(trackerLogFilter);
    void queryClient.resetQueries({ queryKey: ['habit-logs'] });
    void queryClient.resetQueries({ queryKey: ['prayer-logs'] });
  } else {
    void queryClient.invalidateQueries(trackerLogFilter);
    void queryClient.invalidateQueries({ queryKey: ['habit-logs'] });
    void queryClient.invalidateQueries({ queryKey: ['prayer-logs'] });
  }

  void queryClient.invalidateQueries({ queryKey: ['habits'] });
  void queryClient.invalidateQueries({ queryKey: ['points-transactions'] });
  void queryClient.invalidateQueries({ queryKey: ['qadaa-settings'] });
  void queryClient.invalidateQueries({ queryKey: ['qadaa-totals'] });
}
