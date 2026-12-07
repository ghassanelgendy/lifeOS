import { act, renderHook, waitFor } from '@testing-library/react';
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  usePrayerTracker as usePrayerTrackerWeb,
  useSetPrayerStatusAtDate as useSetPrayerStatusAtDateWeb,
  type PrayerTrackerItem,
} from './usePrayerHabits.web';
import {
  usePrayerTracker as usePrayerTrackerIos,
  useSetPrayerStatusAtDate as useSetPrayerStatusAtDateIos,
} from './usePrayerHabits.ios';

// --- Controllable Supabase mock ---
const mockState = {
  failNextInsert: false,
  failNextUpdate: false,
  failNextDelete: false,
  prayerLogsDb: [] as Array<Record<string, any>>,
  habitLogsDb: [] as Array<Record<string, any>>,
  operations: [] as Array<{ table: string; op: string; payload?: any; filters?: Record<string, any> }>,
  deferredResolvers: [] as Array<() => void>,
  deferWrites: false,
};

vi.mock('./useAuth', () => ({
  useAuth: () => ({ user: { id: 'user-1' } }),
}));

vi.mock('./usePrayerTimes', () => ({
  usePrayerTimes: () => ({ times: [] }),
}));

vi.mock('../lib/nativeBridge', () => ({
  triggerHaptics: vi.fn(() => Promise.resolve()),
}));

vi.mock('../lib/qadaaSync', () => ({
  syncQadaaTargetOnMissedPrayer: vi.fn(() => Promise.resolve(0)),
}));

vi.mock('./usePoints', () => ({
  isDateEligibleForPoints: () => false,
}));

vi.mock('../lib/offlineSync', () => ({
  isOnline: () => true,
}));

vi.mock('../db/indexedDb', () => ({
  idbAddPointsTransaction: vi.fn(() => Promise.resolve()),
  idbSavePrayerHabits: vi.fn(() => Promise.resolve()),
  idbGetPrayerHabits: vi.fn(() => Promise.resolve([])),
  idbSavePrayerLogs: vi.fn(() => Promise.resolve()),
  idbGetPrayerLogs: vi.fn(() => Promise.resolve([])),
}));

function makeUuid(prefix: string, n: number) {
  return `${prefix}-0000-4000-8000-${String(n).padStart(12, '0')}`;
}
let nextDbId = 1;

function maybeDefer(): Promise<void> {
  if (!mockState.deferWrites) return Promise.resolve();
  return new Promise<void>((resolve) => {
    mockState.deferredResolvers.push(resolve);
  });
}

function createQueryBuilder(table: string) {
  const filters: Record<string, any> = {};
  let op: 'select' | 'insert' | 'update' | 'delete' = 'select';
  let payload: any = undefined;
  let singleMode: 'none' | 'single' | 'maybeSingle' = 'none';

  const getRows = () => {
    if (table === 'prayer_logs') return mockState.prayerLogsDb;
    if (table === 'habit_logs') return mockState.habitLogsDb;
    return [];
  };

  const matches = (row: Record<string, any>) =>
    Object.entries(filters).every(([k, v]) => {
      if (k.startsWith('gte:')) return row[k.slice(4)] >= v;
      if (k.startsWith('lte:')) return row[k.slice(4)] <= v;
      return row[k] === v;
    });

  const execute = async () => {
    if (op !== 'select') {
      await maybeDefer();
    }
    mockState.operations.push({ table, op, payload, filters: { ...filters } });

    if (op === 'select') {
      const matched = getRows().filter(matches).map((r) => ({ ...r }));
      if (singleMode === 'maybeSingle' || singleMode === 'single') {
        return { data: matched[0] ?? null, error: null };
      }
      return { data: matched, error: null };
    }

    if (op === 'insert') {
      if (mockState.failNextInsert && table === 'prayer_logs') {
        mockState.failNextInsert = false;
        return { data: null, error: new Error('DB insert failed') };
      }
      const rows = getRows();
      if (table === 'prayer_logs') {
        const dup = rows.find(
          (r) => r.prayer_habit_id === payload.prayer_habit_id && r.date === payload.date
        );
        if (dup) {
          return { data: null, error: new Error('duplicate key value violates unique constraint') };
        }
      }
      const created = {
        id: makeUuid(table === 'prayer_logs' ? 'aaaaaaaa' : 'bbbbbbbb', nextDbId++),
        ...payload,
      };
      rows.push(created);
      if (singleMode === 'single' || singleMode === 'maybeSingle') {
        return { data: { ...created }, error: null };
      }
      return { data: [{ ...created }], error: null };
    }

    if (op === 'update') {
      if (mockState.failNextUpdate && table === 'prayer_logs') {
        mockState.failNextUpdate = false;
        return { data: null, error: new Error('DB update failed') };
      }
      const rows = getRows();
      let updated: any = null;
      for (let i = 0; i < rows.length; i++) {
        if (matches(rows[i])) {
          rows[i] = { ...rows[i], ...payload };
          updated = { ...rows[i] };
        }
      }
      if (singleMode === 'single' || singleMode === 'maybeSingle') {
        return { data: updated, error: null };
      }
      return { data: updated ? [updated] : [], error: null };
    }

    if (op === 'delete') {
      if (typeof filters.id === 'string' && filters.id.startsWith('optimistic-')) {
        return {
          data: null,
          error: new Error(`invalid input syntax for type uuid: "${filters.id}"`),
        };
      }
      if (mockState.failNextDelete && table === 'prayer_logs') {
        mockState.failNextDelete = false;
        return { data: null, error: new Error('DB delete failed') };
      }
      const rows = getRows();
      for (let i = rows.length - 1; i >= 0; i--) {
        if (matches(rows[i])) rows.splice(i, 1);
      }
      return { data: [], error: null };
    }

    return { data: null, error: null };
  };

  const builder: any = {
    select() {
      return builder;
    },
    insert(p: any) {
      op = 'insert';
      payload = p;
      return builder;
    },
    update(p: any) {
      op = 'update';
      payload = p;
      return builder;
    },
    delete() {
      op = 'delete';
      return builder;
    },
    eq(col: string, val: any) {
      filters[col] = val;
      return builder;
    },
    gte(col: string, val: any) {
      filters[`gte:${col}`] = val;
      return builder;
    },
    lte(col: string, val: any) {
      filters[`lte:${col}`] = val;
      return builder;
    },
    order() {
      return builder;
    },
    maybeSingle() {
      singleMode = 'maybeSingle';
      return execute();
    },
    single() {
      singleMode = 'single';
      return execute();
    },
    then(resolve: any, reject: any) {
      return execute().then(resolve, reject);
    },
  };

  return builder;
}

vi.mock('../lib/supabase', () => ({
  supabase: {
    auth: {
      getUser: vi.fn(() => Promise.resolve({ data: { user: { id: 'user-1' } } })),
    },
    from: (table: string) => createQueryBuilder(table),
  },
}));

const DATE_STR = '2026-12-07';
const PAST_DATE_STR = '2026-12-05';
const TODAY_DATE = new Date('2026-12-07T12:00:00');

const FAJR_HABIT = {
  id: 'ph-fajr',
  user_id: 'user-1',
  prayer_name: 'Fajr' as const,
  habit_id: 'h-fajr',
  default_time: '05:15:00',
  is_active: true,
  habit: { id: 'h-fajr', title: 'Fajr (5:15 AM)', color: '#8b5cf6' },
};

const DHUHR_HABIT = {
  id: 'ph-dhuhr',
  user_id: 'user-1',
  prayer_name: 'Dhuhr' as const,
  habit_id: 'h-dhuhr',
  default_time: '12:15:00',
  is_active: true,
  habit: { id: 'h-dhuhr', title: 'Dhuhr (12:15 PM)', color: '#8b5cf6' },
};

const FAJR_ITEM: PrayerTrackerItem = {
  prayerName: 'Fajr',
  prayerHabitId: 'ph-fajr',
  habitId: 'h-fajr',
  habitTitle: 'Fajr (5:15 AM)',
  color: '#8b5cf6',
  defaultTime: '05:15:00',
  status: null,
  prayedAt: null,
  logId: undefined,
};

function makeClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: 1000 * 60 * 30 },
      mutations: { retry: false },
    },
  });
}

function makeWrapper(client: QueryClient) {
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

async function flushAllDeferredWrites() {
  mockState.deferWrites = false;
  await act(async () => {
    while (mockState.deferredResolvers.length > 0) {
      mockState.deferredResolvers.shift()?.();
      await new Promise((r) => setTimeout(r, 10));
    }
  });
}

const variants = [
  { name: 'web', usePrayerTracker: usePrayerTrackerWeb, useSetPrayerStatusAtDate: useSetPrayerStatusAtDateWeb },
  { name: 'ios', usePrayerTracker: usePrayerTrackerIos, useSetPrayerStatusAtDate: useSetPrayerStatusAtDateIos },
] as const;

describe.each(variants)('usePrayerHabits ($name)', ({ usePrayerTracker, useSetPrayerStatusAtDate }) => {
  beforeEach(() => {
    onlineManager.setOnline(true);
    mockState.failNextInsert = false;
    mockState.failNextUpdate = false;
    mockState.failNextDelete = false;
    mockState.prayerLogsDb = [];
    mockState.habitLogsDb = [];
    mockState.operations = [];
    mockState.deferredResolvers = [];
    mockState.deferWrites = false;
    nextDbId = 1;
  });

  afterEach(() => {
    onlineManager.setOnline(true);
    while (mockState.deferredResolvers.length > 0) {
      mockState.deferredResolvers.shift()?.();
    }
  });

  it('marks prayer optimistically across loaded caches, writes prayer_logs & habit_logs, and invalidates required keys', async () => {
    const client = makeClient();
    const todayKey = ['prayer-tracker', 'user-1', 'today', DATE_STR];
    const weeklyKey = ['prayer-tracker', 'user-1', 'weekly', DATE_STR];
    const backlogKey = ['prayer-tracker', 'user-1', 'backlog', 'weekly', '2026-12-06', '2026-12-12'];
    const prayerLogsKey = ['prayer-logs', 'wtd', '2026-12-06', DATE_STR, 'user-1', 5];
    const habitLogsKey = ['habit-logs', 'wtd', '2026-12-06', DATE_STR, 'user-1'];

    client.setQueryData(['prayer-tracker', 'user-1', 'habits'], [FAJR_HABIT]);
    client.setQueryData(todayKey, []);
    client.setQueryData(weeklyKey, []);
    client.setQueryData(backlogKey, []);
    client.setQueryData(prayerLogsKey, []);
    client.setQueryData(habitLogsKey, []);

    const invalidateSpy = vi.spyOn(client, 'invalidateQueries');
    mockState.deferWrites = true;

    const { result } = renderHook(() => usePrayerTracker(TODAY_DATE), {
      wrapper: makeWrapper(client),
    });

    act(() => {
      result.current.togglePrayerStatus(result.current.tracker[0], 'Prayed');
    });

    // Optimistic cache + UI update while DB writes are still deferred
    await waitFor(() => {
      expect(result.current.tracker[0].status).toBe('Prayed');
    });
    expect(mockState.prayerLogsDb).toHaveLength(0);
    expect(client.getQueryData<any[]>(weeklyKey)).toEqual([
      expect.objectContaining({ prayer_habit_id: 'ph-fajr', date: DATE_STR, status: 'Prayed' }),
    ]);
    expect(client.getQueryData<any[]>(backlogKey)).toEqual([
      expect.objectContaining({ prayer_habit_id: 'ph-fajr', date: DATE_STR, status: 'Prayed' }),
    ]);
    expect(client.getQueryData<any[]>(prayerLogsKey)).toEqual([
      expect.objectContaining({ prayer_habit_id: 'ph-fajr', date: DATE_STR, status: 'Prayed' }),
    ]);
    expect(client.getQueryData<any[]>(habitLogsKey)).toEqual([
      expect.objectContaining({ habit_id: 'h-fajr', date: DATE_STR, completed: true }),
    ]);

    await flushAllDeferredWrites();
    await waitFor(() => {
      expect(client.isMutating()).toBe(0);
    });

    // Resulting DB operations
    const habitInserts = mockState.operations.filter((o) => o.table === 'habit_logs' && o.op === 'insert');
    const prayerInserts = mockState.operations.filter((o) => o.table === 'prayer_logs' && o.op === 'insert');
    const prayerDeletes = mockState.operations.filter((o) => o.table === 'prayer_logs' && o.op === 'delete');
    expect(habitInserts).toHaveLength(1);
    expect(habitInserts[0].payload).toMatchObject({
      habit_id: 'h-fajr',
      date: DATE_STR,
      completed: true,
      source: 'prayer',
      user_id: 'user-1',
    });
    expect(prayerInserts).toHaveLength(1);
    expect(prayerInserts[0].payload).toMatchObject({
      prayer_habit_id: 'ph-fajr',
      date: DATE_STR,
      status: 'Prayed',
      habit_log_id: mockState.habitLogsDb[0].id,
      user_id: 'user-1',
    });
    expect(prayerDeletes).toHaveLength(0);
    expect(mockState.prayerLogsDb).toHaveLength(1);
    expect(mockState.prayerLogsDb[0].status).toBe('Prayed');

    const invalidatedKeys = invalidateSpy.mock.calls.map(([filters]) => filters?.queryKey);
    expect(invalidatedKeys).toEqual(
      expect.arrayContaining([
        ['habits'],
        ['points-transactions'],
        ['qadaa-settings'],
        ['qadaa-totals'],
      ])
    );
  });

  it('patches current empty today cache without turning unloaded queries into fake fresh data', async () => {
    const client = makeClient();
    const todayKey = ['prayer-tracker', 'user-1', 'today', DATE_STR];
    const weeklyKey = ['prayer-tracker', 'user-1', 'weekly', DATE_STR];
    const backlogKey = ['prayer-tracker', 'user-1', 'backlog', 'weekly', '2026-12-06', '2026-12-12'];
    const prayerLogsKey = ['prayer-logs', 'wtd', '2026-12-06', DATE_STR, 'user-1', 5];
    const habitLogsKey = ['habit-logs', 'wtd', '2026-12-06', DATE_STR, 'user-1'];

    client.setQueryData(['prayer-tracker', 'user-1', 'habits'], [FAJR_HABIT]);
    // Register unloaded queries in cache (data === undefined)
    client.getQueryCache().build(client, { queryKey: backlogKey });
    client.getQueryCache().build(client, { queryKey: prayerLogsKey });
    client.getQueryCache().build(client, { queryKey: habitLogsKey });
    // Keep weekly query pending (unloaded)
    void client.fetchQuery({ queryKey: weeklyKey, queryFn: () => new Promise(() => {}) }).catch(() => {});

    mockState.deferWrites = true;

    const { result } = renderHook(() => usePrayerTracker(TODAY_DATE), {
      wrapper: makeWrapper(client),
    });

    act(() => {
      result.current.togglePrayerStatus(FAJR_ITEM, 'Prayed');
    });

    await waitFor(() => {
      expect(result.current.tracker[0].status).toBe('Prayed');
    });

    // Current today query WAS initialized so the tap feels instant
    expect(client.getQueryData<any[]>(todayKey)).toEqual([
      expect.objectContaining({ prayer_habit_id: 'ph-fajr', status: 'Prayed' }),
    ]);
    // Unloaded caches MUST stay undefined (not fake 1-item fresh data)
    expect(client.getQueryData(weeklyKey)).toBeUndefined();
    expect(client.getQueryData(backlogKey)).toBeUndefined();
    expect(client.getQueryData(prayerLogsKey)).toBeUndefined();
    expect(client.getQueryData(habitLogsKey)).toBeUndefined();

    await flushAllDeferredWrites();
    await waitFor(() => {
      expect(client.isMutating()).toBe(0);
    });
    expect(mockState.prayerLogsDb).toHaveLength(1);
    expect(mockState.prayerLogsDb[0].status).toBe('Prayed');
  });

  it('useSetPrayerStatusAtDate patches loaded backlog/habit-logs without creating unloaded today cache or polluting other dates', async () => {
    const client = makeClient();
    const todayKey = ['prayer-tracker', 'user-1', 'today', DATE_STR];
    const pastTodayKey = ['prayer-tracker', 'user-1', 'today', PAST_DATE_STR];
    const backlogKey = ['prayer-tracker', 'user-1', 'backlog', 'monthly', '2026-12-01', '2026-12-31'];
    const unloadedWeeklyKey = ['prayer-tracker', 'user-1', 'weekly', DATE_STR];
    const habitLogsKey = ['habit-logs', 'h-fajr', 'user-1'];

    client.setQueryData(['prayer-tracker', 'user-1', 'habits'], [FAJR_HABIT]);
    client.setQueryData(todayKey, []);
    client.setQueryData(backlogKey, []);
    client.setQueryData(habitLogsKey, []);
    client.getQueryCache().build(client, { queryKey: unloadedWeeklyKey });

    mockState.deferWrites = true;

    const { result } = renderHook(() => useSetPrayerStatusAtDate(), {
      wrapper: makeWrapper(client),
    });

    act(() => {
      result.current.setPrayerStatusAtDate({
        prayerHabitId: 'ph-fajr',
        habitId: 'h-fajr',
        date: PAST_DATE_STR,
        status: 'Late',
      });
    });

    await waitFor(() => {
      expect(client.getQueryData<any[]>(backlogKey)).toEqual([
        expect.objectContaining({ prayer_habit_id: 'ph-fajr', date: PAST_DATE_STR, status: 'Late' }),
      ]);
    });
    expect(client.getQueryData<any[]>(habitLogsKey)).toEqual([
      expect.objectContaining({ habit_id: 'h-fajr', date: PAST_DATE_STR, completed: true }),
    ]);
    expect(client.getQueryData<any[]>(todayKey)).toEqual([]);
    expect(client.getQueryData(pastTodayKey)).toBeUndefined();
    expect(client.getQueryData(unloadedWeeklyKey)).toBeUndefined();

    await flushAllDeferredWrites();
    await waitFor(() => {
      expect(client.isMutating()).toBe(0);
    });

    const prayerInserts = mockState.operations.filter((o) => o.table === 'prayer_logs' && o.op === 'insert');
    expect(prayerInserts).toHaveLength(1);
    expect(prayerInserts[0].payload).toMatchObject({
      prayer_habit_id: 'ph-fajr',
      date: PAST_DATE_STR,
      status: 'Late',
    });
    expect(mockState.habitLogsDb[0]).toMatchObject({
      habit_id: 'h-fajr',
      date: PAST_DATE_STR,
      completed: true,
    });
  });

  it('undoes an existing persisted prayer log by looking up real row on (prayer_habit_id, date) and resetting habit_log', async () => {
    const existingHabitLogId = makeUuid('bbbbbbbb', 99);
    const existingPrayerLogId = makeUuid('aaaaaaaa', 99);
    mockState.habitLogsDb.push({
      id: existingHabitLogId,
      habit_id: 'h-fajr',
      date: DATE_STR,
      completed: true,
      source: 'prayer',
    });
    mockState.prayerLogsDb.push({
      id: existingPrayerLogId,
      user_id: 'user-1',
      prayer_habit_id: 'ph-fajr',
      date: DATE_STR,
      status: 'Prayed',
      habit_log_id: existingHabitLogId,
    });

    const client = makeClient();
    const todayKey = ['prayer-tracker', 'user-1', 'today', DATE_STR];
    const habitLogsKey = ['habit-logs', 'wtd', '2026-12-06', DATE_STR, 'user-1'];
    client.setQueryData(['prayer-tracker', 'user-1', 'habits'], [FAJR_HABIT]);
    client.setQueryData(todayKey, [{ ...mockState.prayerLogsDb[0] }]);
    client.setQueryData(habitLogsKey, [{ ...mockState.habitLogsDb[0] }]);

    mockState.deferWrites = true;

    const { result } = renderHook(() => usePrayerTracker(TODAY_DATE), {
      wrapper: makeWrapper(client),
    });

    act(() => {
      result.current.togglePrayerStatus(result.current.tracker[0], 'Prayed');
    });

    await waitFor(() => {
      expect(result.current.tracker[0].status).toBeNull();
    });
    expect(client.getQueryData<any[]>(habitLogsKey)?.[0].completed).toBe(false);

    await flushAllDeferredWrites();
    await waitFor(() => {
      expect(client.isMutating()).toBe(0);
    });

    const lookupOp = mockState.operations.find(
      (o) =>
        o.table === 'prayer_logs' &&
        o.op === 'select' &&
        o.filters?.prayer_habit_id === 'ph-fajr' &&
        o.filters?.date === DATE_STR
    );
    const deleteOp = mockState.operations.find((o) => o.table === 'prayer_logs' && o.op === 'delete');
    const resetHabitOp = mockState.operations.find((o) => o.table === 'habit_logs' && o.op === 'update');

    expect(lookupOp).toBeDefined();
    expect(deleteOp?.filters).toEqual({ id: existingPrayerLogId });
    expect(resetHabitOp).toMatchObject({
      filters: { id: existingHabitLogId },
      payload: { completed: false, source: 'prayer' },
    });
    expect(mockState.prayerLogsDb).toHaveLength(0);
    expect(mockState.habitLogsDb[0].completed).toBe(false);
  });

  it('serializes rapid Prayed -> Prayed (mark then undo) and deletes by real DB UUID, never optimistic- id', async () => {
    const client = makeClient();
    client.setQueryData(['prayer-tracker', 'user-1', 'habits'], [FAJR_HABIT]);
    client.setQueryData(['prayer-tracker', 'user-1', 'today', DATE_STR], []);

    mockState.deferWrites = true;

    const { result } = renderHook(() => usePrayerTracker(TODAY_DATE), {
      wrapper: makeWrapper(client),
    });

    // Tap 1: Mark Prayed
    act(() => {
      result.current.togglePrayerStatus(result.current.tracker[0], 'Prayed');
    });
    await waitFor(() => {
      expect(result.current.tracker[0].status).toBe('Prayed');
    });

    // Tap 2 (while Tap 1 is in flight): Undo
    act(() => {
      result.current.togglePrayerStatus(result.current.tracker[0], 'Prayed');
    });
    await waitFor(() => {
      expect(result.current.tracker[0].status).toBeNull();
    });

    await flushAllDeferredWrites();
    await waitFor(() => {
      expect(client.isMutating()).toBe(0);
    });

    const prayerWrites = mockState.operations.filter(
      (o) => o.table === 'prayer_logs' && o.op !== 'select'
    );
    expect(prayerWrites.map((o) => o.op)).toEqual(['insert', 'delete']);
    expect(prayerWrites[0].payload).toMatchObject({ prayer_habit_id: 'ph-fajr', status: 'Prayed' });
    expect(prayerWrites[1].filters?.id).toMatch(/^aaaaaaaa-/);

    const habitUpdates = mockState.operations.filter((o) => o.table === 'habit_logs' && o.op === 'update');
    expect(habitUpdates).toHaveLength(1);
    expect(habitUpdates[0].payload).toMatchObject({ completed: false, source: 'prayer' });

    expect(mockState.prayerLogsDb).toHaveLength(0);
    expect(mockState.habitLogsDb[0].completed).toBe(false);
    expect(result.current.tracker[0].status).toBeNull();
  });

  it('serializes rapid Missed -> Skipped without flicker and invalidates points, qadaa, and habits only on the last settle', async () => {
    const client = makeClient();
    client.setQueryData(['prayer-tracker', 'user-1', 'habits'], [FAJR_HABIT]);
    client.setQueryData(['prayer-tracker', 'user-1', 'today', DATE_STR], []);

    const invalidateSpy = vi.spyOn(client, 'invalidateQueries');
    mockState.deferWrites = true;

    const { result } = renderHook(() => usePrayerTracker(TODAY_DATE), {
      wrapper: makeWrapper(client),
    });

    // Tap 1: Missed (changes points & qadaa)
    act(() => {
      result.current.togglePrayerStatus(result.current.tracker[0], 'Missed');
    });
    await waitFor(() => {
      expect(result.current.tracker[0].status).toBe('Missed');
    });

    // Tap 2: Skipped (same penalty & missed-state as Missed)
    act(() => {
      result.current.togglePrayerStatus(result.current.tracker[0], 'Skipped');
    });
    await waitFor(() => {
      expect(result.current.tracker[0].status).toBe('Skipped');
    });

    // Finish Tap 1's habit_logs insert and prayer_logs insert while Tap 2 stays pending
    await act(async () => {
      mockState.deferredResolvers.shift()?.();
      await new Promise((r) => setTimeout(r, 10));
      mockState.deferredResolvers.shift()?.();
      await new Promise((r) => setTimeout(r, 10));
    });

    // Must NOT invalidate while Tap 2 is still pending, and UI must stay 'Skipped'
    expect(invalidateSpy).not.toHaveBeenCalled();
    expect(result.current.tracker[0].status).toBe('Skipped');

    await flushAllDeferredWrites();
    await waitFor(() => {
      expect(client.isMutating()).toBe(0);
    });

    // DB saw Missed insert followed by Skipped update on the created real row
    const prayerWrites = mockState.operations.filter(
      (o) => o.table === 'prayer_logs' && o.op !== 'select'
    );
    expect(prayerWrites.map((o) => o.op)).toEqual(['insert', 'update']);
    expect(prayerWrites[0].payload).toMatchObject({ status: 'Missed' });
    expect(prayerWrites[1].payload).toMatchObject({ status: 'Skipped' });
    expect(prayerWrites[1].filters).toEqual({ id: mockState.prayerLogsDb[0].id });

    expect(mockState.prayerLogsDb).toHaveLength(1);
    expect(mockState.prayerLogsDb[0].status).toBe('Skipped');
    expect(result.current.tracker[0].status).toBe('Skipped');

    // Last settle ALWAYS invalidates points, qadaa, and habits even though Tap 2 had same penalty/missed state
    const invalidatedKeys = invalidateSpy.mock.calls.map(([filters]) => filters?.queryKey);
    expect(invalidatedKeys).toEqual(
      expect.arrayContaining([
        ['habits'],
        ['points-transactions'],
        ['qadaa-settings'],
        ['qadaa-totals'],
      ])
    );
  });

  it('rolls back by resetting/refetching on insert failure so no optimistic rows remain in active or inactive caches', async () => {
    const client = makeClient();
    const todayKey = ['prayer-tracker', 'user-1', 'today', DATE_STR];
    const backlogKey = ['prayer-tracker', 'user-1', 'backlog', 'weekly', '2026-12-06', '2026-12-12'];
    const habitLogsKey = ['habit-logs', 'wtd', '2026-12-06', DATE_STR, 'user-1'];
    client.setQueryData(['prayer-tracker', 'user-1', 'habits'], [FAJR_HABIT]);
    client.setQueryData(todayKey, []);
    client.setQueryData(backlogKey, []);
    client.setQueryData(habitLogsKey, []);

    mockState.failNextInsert = true;
    mockState.deferWrites = true;

    const { result } = renderHook(() => usePrayerTracker(TODAY_DATE), {
      wrapper: makeWrapper(client),
    });

    act(() => {
      result.current.togglePrayerStatus(result.current.tracker[0], 'Prayed');
    });
    await waitFor(() => {
      expect(result.current.tracker[0].status).toBe('Prayed');
    });

    await flushAllDeferredWrites();
    await waitFor(() => {
      expect(client.isMutating()).toBe(0);
      expect(result.current.tracker[0].status).toBeNull();
    });

    const prayerInserts = mockState.operations.filter((o) => o.table === 'prayer_logs' && o.op === 'insert');
    expect(prayerInserts).toHaveLength(1);
    expect(mockState.prayerLogsDb).toHaveLength(0);

    // Active today refetched to [], inactive caches reset to undefined (zero optimistic rows!)
    expect(client.getQueryData<any[]>(todayKey)).toEqual([]);
    expect(client.getQueryData(backlogKey)).toBeUndefined();
    expect(client.getQueryData(habitLogsKey)).toBeUndefined();
  });

  it('does not leave optimistic rows when a second rapid tap fails after the first tap succeeded', async () => {
    const client = makeClient();
    const todayKey = ['prayer-tracker', 'user-1', 'today', DATE_STR];
    const backlogKey = ['prayer-tracker', 'user-1', 'backlog', 'weekly', '2026-12-06', '2026-12-12'];
    client.setQueryData(['prayer-tracker', 'user-1', 'habits'], [FAJR_HABIT]);
    client.setQueryData(todayKey, []);
    client.setQueryData(backlogKey, []);

    mockState.failNextUpdate = true;
    mockState.deferWrites = true;

    const { result } = renderHook(() => usePrayerTracker(TODAY_DATE), {
      wrapper: makeWrapper(client),
    });

    // Tap 1: Prayed (will succeed in DB)
    act(() => {
      result.current.togglePrayerStatus(result.current.tracker[0], 'Prayed');
    });
    await waitFor(() => {
      expect(result.current.tracker[0].status).toBe('Prayed');
    });

    // Tap 2: Late (will fail in DB — stale snapshot would have contained Tap 1's optimistic- row!)
    act(() => {
      result.current.togglePrayerStatus(result.current.tracker[0], 'Late');
    });
    await waitFor(() => {
      expect(result.current.tracker[0].status).toBe('Late');
    });

    await flushAllDeferredWrites();
    await waitFor(() => {
      expect(client.isMutating()).toBe(0);
      expect(result.current.tracker[0].status).toBe('Prayed');
    });

    const prayerWrites = mockState.operations.filter(
      (o) => o.table === 'prayer_logs' && o.op !== 'select'
    );
    expect(prayerWrites.map((o) => o.op)).toEqual(['insert', 'update']);
    expect(mockState.prayerLogsDb).toHaveLength(1);
    expect(mockState.prayerLogsDb[0].status).toBe('Prayed');

    // Today cache must hold the REAL DB row (never an optimistic- id), and inactive backlog must be reset
    const cachedToday = client.getQueryData<any[]>(todayKey) ?? [];
    expect(cachedToday).toHaveLength(1);
    expect(cachedToday[0].id).toBe(mockState.prayerLogsDb[0].id);
    expect(cachedToday[0].id).not.toMatch(/^optimistic-/);
    expect(client.getQueryData(backlogKey)).toBeUndefined();
  });

  it('wipes failed optimistic rows even when a later queued tap succeeds', async () => {
    const client = makeClient();
    const todayKey = ['prayer-tracker', 'user-1', 'today', DATE_STR];
    const backlogKey = ['prayer-tracker', 'user-1', 'backlog', 'weekly', '2026-12-06', '2026-12-12'];
    client.setQueryData(['prayer-tracker', 'user-1', 'habits'], [FAJR_HABIT, DHUHR_HABIT]);
    client.setQueryData(todayKey, []);
    client.setQueryData(backlogKey, []);

    mockState.failNextInsert = true;
    mockState.deferWrites = true;

    const { result } = renderHook(() => usePrayerTracker(TODAY_DATE), {
      wrapper: makeWrapper(client),
    });

    // Tap 1: Fajr (will fail)
    act(() => {
      result.current.togglePrayerStatus(result.current.tracker[0], 'Prayed');
    });
    // Tap 2: Dhuhr (will succeed)
    act(() => {
      result.current.togglePrayerStatus(result.current.tracker[1], 'Prayed');
    });

    await waitFor(() => {
      expect(result.current.tracker[0].status).toBe('Prayed');
      expect(result.current.tracker[1].status).toBe('Prayed');
    });

    await flushAllDeferredWrites();
    await waitFor(() => {
      expect(client.isMutating()).toBe(0);
      expect(result.current.tracker[0].status).toBeNull();
      expect(result.current.tracker[1].status).toBe('Prayed');
    });

    expect(mockState.prayerLogsDb).toHaveLength(1);
    expect(mockState.prayerLogsDb[0].prayer_habit_id).toBe('ph-dhuhr');
    expect(client.getQueryData(backlogKey)).toBeUndefined();
  });

  it('recovers real DB state on undo delete failure without resetting habit_log', async () => {
    const existingHabitLogId = makeUuid('bbbbbbbb', 77);
    const existingPrayerLogId = makeUuid('aaaaaaaa', 77);
    mockState.habitLogsDb.push({
      id: existingHabitLogId,
      habit_id: 'h-fajr',
      date: DATE_STR,
      completed: true,
      source: 'prayer',
    });
    mockState.prayerLogsDb.push({
      id: existingPrayerLogId,
      user_id: 'user-1',
      prayer_habit_id: 'ph-fajr',
      date: DATE_STR,
      status: 'Prayed',
      habit_log_id: existingHabitLogId,
    });

    const client = makeClient();
    const todayKey = ['prayer-tracker', 'user-1', 'today', DATE_STR];
    const habitLogsKey = ['habit-logs', 'wtd', '2026-12-06', DATE_STR, 'user-1'];
    client.setQueryData(['prayer-tracker', 'user-1', 'habits'], [FAJR_HABIT]);
    client.setQueryData(todayKey, [{ ...mockState.prayerLogsDb[0] }]);
    client.setQueryData(habitLogsKey, [{ ...mockState.habitLogsDb[0] }]);

    mockState.failNextDelete = true;
    mockState.deferWrites = true;

    const { result } = renderHook(() => usePrayerTracker(TODAY_DATE), {
      wrapper: makeWrapper(client),
    });

    act(() => {
      result.current.togglePrayerStatus(result.current.tracker[0], 'Prayed');
    });
    await waitFor(() => {
      expect(result.current.tracker[0].status).toBeNull();
    });

    await flushAllDeferredWrites();
    await waitFor(() => {
      expect(client.isMutating()).toBe(0);
      expect(result.current.tracker[0].status).toBe('Prayed');
    });

    const deleteOps = mockState.operations.filter((o) => o.table === 'prayer_logs' && o.op === 'delete');
    const habitUpdates = mockState.operations.filter((o) => o.table === 'habit_logs' && o.op === 'update');
    expect(deleteOps).toHaveLength(1);
    expect(deleteOps[0].filters).toEqual({ id: existingPrayerLogId });
    expect(habitUpdates).toHaveLength(0);
    expect(mockState.prayerLogsDb).toHaveLength(1);
    expect(mockState.habitLogsDb[0].completed).toBe(true);
    expect(client.getQueryData(habitLogsKey)).toBeUndefined();
  });

  it('cancels an in-flight today fetch without blocking the optimistic update', async () => {
    const client = makeClient();
    const todayKey = ['prayer-tracker', 'user-1', 'today', DATE_STR];
    client.setQueryData(['prayer-tracker', 'user-1', 'habits'], [FAJR_HABIT]);
    client.setQueryData(todayKey, []);

    let resolveInFlightFetch: ((val: any[]) => void) | undefined;
    void client.fetchQuery({
      queryKey: todayKey,
      queryFn: () =>
        new Promise<any[]>((resolve) => {
          resolveInFlightFetch = resolve;
        }),
    }).catch(() => {});

    mockState.deferWrites = true;

    const { result } = renderHook(() => usePrayerTracker(TODAY_DATE), {
      wrapper: makeWrapper(client),
    });

    act(() => {
      result.current.togglePrayerStatus(result.current.tracker[0], 'Prayed');
    });

    await waitFor(() => {
      expect(result.current.tracker[0].status).toBe('Prayed');
    });

    // Late resolution of the cancelled fetch must not overwrite the optimistic status
    await act(async () => {
      resolveInFlightFetch?.([]);
      await new Promise((r) => setTimeout(r, 10));
    });
    expect(result.current.tracker[0].status).toBe('Prayed');
  });

  it('pauses mutation while offline (default React Query behaviour) and persists on reconnect', async () => {
    onlineManager.setOnline(false);
    const client = makeClient();
    client.setQueryData(['prayer-tracker', 'user-1', 'habits'], [FAJR_HABIT]);
    client.setQueryData(['prayer-tracker', 'user-1', 'today', DATE_STR], []);

    const { result } = renderHook(() => usePrayerTracker(TODAY_DATE), {
      wrapper: makeWrapper(client),
    });

    act(() => {
      result.current.togglePrayerStatus(result.current.tracker[0], 'Prayed');
    });

    await waitFor(() => {
      expect(result.current.tracker[0].status).toBe('Prayed');
    });
    expect(client.isMutating()).toBe(1);
    expect(mockState.operations.filter((o) => o.op !== 'select')).toHaveLength(0);

    await act(async () => {
      onlineManager.setOnline(true);
      await client.resumePausedMutations();
    });

    await waitFor(() => {
      expect(client.isMutating()).toBe(0);
    });
    expect(mockState.prayerLogsDb).toHaveLength(1);
    expect(mockState.prayerLogsDb[0].status).toBe('Prayed');
  });
});
