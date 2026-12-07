import { act, renderHook, waitFor } from '@testing-library/react';
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { format, subDays } from 'date-fns';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { planHabitId } from '../lib/planHabits';
import { useLogHabit as useLogHabitIos } from './useHabits.ios';
import { useLogHabit as useLogHabitWeb } from './useHabits.web';
import { setPlanHabit } from './usePlanHabits';

const U = '00000000-0000-4000-8000-000000000001';
const queued = vi.hoisted(() => [] as { entity: string; payload: Record<string, unknown> }[]);
const db = vi.hoisted(() => ({ row: null as unknown, insertError: null as unknown, calls: [] as [string, unknown][] }));
vi.mock('./useAuth', () => ({ useAuth: () => ({ user: { id: '00000000-0000-4000-8000-000000000001' } }) }));
vi.mock('../lib/supabase', () => {
  const q: Record<string, unknown> = {};
  for (const name of ['select', 'eq', 'in']) q[name] = () => q;
  q.maybeSingle = async () => ({ data: db.row, error: null });
  q.insert = async (row: unknown) => (db.calls.push(['insert', row]), { error: db.insertError });
  q.update = (fields: unknown) => (db.calls.push(['update', fields]), { eq: async () => ({ error: null }) });
  return { supabase: { from: () => q, rpc: async (_n: string, args: unknown) => (db.calls.push(['rpc', args]), { error: null }) } };
});
vi.mock('../lib/planSync', () => ({ planHabitIds: () => [], syncPlanSchedules: async () => false }));
vi.mock('../lib/nativeBridge', () => ({ triggerHaptics: () => Promise.resolve() }));
vi.mock('../lib/offlineSync', () => ({
  isOnline: () => false,
  queueState: async (op: (typeof queued)[number]) => void queued.push(op),
  dropQueuedState: async () => undefined,
  isNetworkError: () => true,
  isPermanentError: () => false,
  writeMealLog: async () => ({ error: null }),
  addToOfflineQueue: async () => undefined,
}));
vi.mock('./usePoints', () => ({ getPointsConfig: () => ({}), isDateEligibleForPoints: () => false }));

const today = format(new Date(), 'yyyy-MM-dd');
const meals = planHabitId(U, 'meals');

describe.each([['web', useLogHabitWeb], ['ios', useLogHabitIos]])('ticking the Meals habit (%s)', (_name, useLog) => {
  beforeEach(() => { onlineManager.setOnline(false); queued.length = 0; });
  afterEach(() => onlineManager.setOnline(true));

  const tick = async (input: { date: string; completed: boolean; note?: string }) => {
    const client = new QueryClient();
    client.setQueryData(['habits', U], [{ id: meals, user_id: U, plan_schedule: {
      [input.date]: { due: true, meals: ['m1', 'm2'] },
    } }]);
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    const { result } = renderHook(() => useLog(), { wrapper });
    act(() => result.current.mutate({ habitId: meals, skipQuranAdvance: true, ...input }));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    return queued.filter((op) => op.entity === 'meal_logs').map((op) => op.payload.meal_id);
  };

  it('ticks the planned meals today', async () => {
    expect(await tick({ date: today, completed: true })).toEqual(['m1', 'm2']);
  });

  it.each([
    ['unticking', { date: today, completed: false }],
    ['a streak rescue', { date: today, completed: true, note: 'rescue' }],
    ['a past date', { date: format(subDays(new Date(), 1), 'yyyy-MM-dd'), completed: true }],
  ])('writes no meal for %s', async (_label, input) => {
    expect(await tick(input)).toEqual([]);
  });
});

describe('switching a plan habit', () => {
  beforeEach(() => { db.calls.length = 0; db.row = null; db.insertError = null; });
  const rpcArgs = () => db.calls.find(([kind]) => kind === 'rpc')?.[1] as { p_set: Record<string, { due?: boolean; disabledOn?: string }> };

  it('creates the anchor with its fixed id and accepts that another device made it first', async () => {
    db.insertError = { code: '23505' };
    await setPlanHabit(U, { source: 'meals', enabled: true });
    expect(db.calls[0]).toEqual(['insert', expect.objectContaining({ id: meals, week_days: [-1], is_archived: false })]);
  });

  it('stops being due from the day it is switched off, keeping the row', async () => {
    db.row = { id: meals, user_id: U, is_archived: false, plan_schedule: {} };
    await setPlanHabit(U, { source: 'meals', enabled: false });
    expect(db.calls[0]).toEqual(['update', { is_archived: true }]);
    expect(rpcArgs().p_set[today]).toEqual({ due: false });
    expect(rpcArgs().p_set.prefs.disabledOn).toBe(today);
  });

  it('leaves the days it was off not due when switched on again', async () => {
    const off = format(subDays(new Date(), 3), 'yyyy-MM-dd');
    db.row = { id: meals, user_id: U, is_archived: true, plan_schedule: { prefs: { disabledOn: off } } };
    await setPlanHabit(U, { source: 'meals', enabled: true });
    expect(rpcArgs().p_set[off]).toEqual({ due: false });
    expect(rpcArgs().p_set[today]).toBeUndefined();
    expect(rpcArgs().p_set.prefs.disabledOn).toBeUndefined();
    expect(db.calls.some(([kind]) => kind === 'insert')).toBe(false);
  });
});
