import { act, renderHook, waitFor } from '@testing-library/react';
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useToggleMeal } from './useFood';
import { useLogHabit as useLogHabitWeb } from './useHabits.web';
import { useLogHabit as useLogHabitIos } from './useHabits.ios';

const queued = vi.fn(() => Promise.resolve());
vi.mock('./useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('../lib/supabase', () => ({ supabase: {} }));
vi.mock('../lib/nativeBridge', () => ({ triggerHaptics: () => Promise.resolve() }));
vi.mock('../lib/offlineSync', () => ({
  isOnline: () => false,
  queueState: (...args: unknown[]) => queued(...(args as [])),
  addToOfflineQueue: () => Promise.resolve(),
}));
vi.mock('./usePoints', () => ({ getPointsConfig: () => ({}), isDateEligibleForPoints: () => false }));

const client = () => new QueryClient();
const wrap = (queryClient: QueryClient) => ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

describe('ticks made offline', () => {
  beforeEach(() => onlineManager.setOnline(false));
  afterEach(() => { onlineManager.setOnline(true); queued.mockClear(); });

  it.each([['web', useLogHabitWeb], ['ios', useLogHabitIos]])('queues a habit tick at once (%s)', async (_name, useLog) => {
    const queryClient = client();
    const key = ['habit-logs', 'today', '2026-12-05', 'u1'];
    queryClient.setQueryData(key, []);
    const { result } = renderHook(() => useLog(), { wrapper: wrap(queryClient) });
    act(() => result.current.mutate({ habitId: 'h1', date: '2026-12-05', completed: true, skipQuranAdvance: true }));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(queued).toHaveBeenCalledWith(expect.objectContaining({ entity: 'habit_logs', op: 'set' }));
    expect(queryClient.getQueryData(key)).toEqual([expect.objectContaining({ habit_id: 'h1', completed: true })]);
  });

  it('queues a meal tick at once', async () => {
    const queryClient = client();
    const key = ['bio-meal-logs', 'u1', '2026-12-05'];
    queryClient.setQueryData(key, ['m1']);
    const { result } = renderHook(() => useToggleMeal(), { wrapper: wrap(queryClient) });
    act(() => result.current.mutate({ date: '2026-12-05', meal_id: 'm2', eaten: true }));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(queued).toHaveBeenCalledWith({
      entity: 'meal_logs', op: 'set', payload: { user_id: 'u1', date: '2026-12-05', meal_id: 'm2', eaten: true },
    });
    expect(queryClient.getQueryData(key)).toEqual(['m1', 'm2']);
  });
});
