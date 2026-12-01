import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useSaveSets } from './useWorkouts';

const queue = vi.fn(() => Promise.resolve());
vi.mock('./useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('../lib/supabase', () => ({ supabase: {} }));
vi.mock('../lib/offlineSync', () => ({
  isOnline: () => false,
  addToOfflineQueue: (...args: unknown[]) => queue(...(args as [])),
  writeSetSession: vi.fn(),
}));

describe('logging sets offline', () => {
  afterEach(() => queue.mockClear());

  it('queues the sets and shows them at once', async () => {
    const client = new QueryClient();
    const key = ['bio-set-logs', 'u1', '2026-11-30', ['bench']];
    const dayKey = ['bio-set-logs', 'day', 'u1', '2026-11-30'];
    const old = { date: '2026-11-23', exercise_id: 'bench', plan_exercise_id: 's', set_number: 1, reps: 8, weight_kg: 40 };
    client.setQueryData(key, [old]);
    client.setQueryData(dayKey, []);
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useSaveSets(), { wrapper });

    act(() => result.current.mutate({
      date: '2026-11-30', exercise_id: 'bench', plan_exercise_id: 's', sets: [{ reps: 10, weight_kg: 42.5 }],
    }));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(queue).toHaveBeenCalledWith(expect.objectContaining({ entity: 'set_logs', op: 'replace' }));
    expect(client.getQueryData(key)).toEqual([expect.objectContaining({ date: '2026-11-30', reps: 10 }), old]);
    expect(client.getQueryData(dayKey)).toEqual([expect.objectContaining({ exercise_id: 'bench' })]);
  });
});
