import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseExerciseStatsRows, useSaveSets } from './useWorkouts';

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

  it('queues the sets and updates cached logs and all-time stats at once', async () => {
    const client = new QueryClient();
    const key = ['bio-set-logs', 'u1', '2026-11-30', ['bench']];
    const dayKey = ['bio-set-logs', 'day', 'u1', '2026-11-30'];
    const statsKey = ['bio-set-logs', 'stats', 'u1', 'all', 'all'];
    const old = { date: '2026-11-23', exercise_id: 'bench', plan_exercise_id: 's', set_number: 1, reps: 8, weight_kg: 40 };
    client.setQueryData(key, [old]);
    client.setQueryData(dayKey, []);
    client.setQueryData(statsKey, { bench: { max: { weight_kg: 40, reps: 8, date: '2026-11-23' }, last: [old] } });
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
    expect(client.getQueryData(statsKey)).toEqual({
      bench: {
        max: { weight_kg: 42.5, reps: 10, date: '2026-11-30' },
        last: [expect.objectContaining({ date: '2026-11-30', weight_kg: 42.5, reps: 10 })],
      },
    });
  });

  it('drops unknown all-time max when offline edit lowers the PR date, and recomputes last on offline delete', async () => {
    const client = new QueryClient();
    const key = ['bio-set-logs', 'u1', '2026-11-30', ['bench']];
    const dayKey = ['bio-set-logs', 'day', 'u1', '2026-11-30'];
    const statsKey = ['bio-set-logs', 'stats', 'u1', 'all', 'all'];
    const earlier = { date: '2026-11-23', exercise_id: 'bench', plan_exercise_id: 's', set_number: 1, reps: 8, weight_kg: 80 };
    const pr = { date: '2026-11-30', exercise_id: 'bench', plan_exercise_id: 's', set_number: 1, reps: 5, weight_kg: 100 };
    client.setQueryData(key, [pr, earlier]);
    client.setQueryData(dayKey, [pr]);
    client.setQueryData(statsKey, { bench: { max: { weight_kg: 100, reps: 5, date: '2026-11-30' }, last: [pr] } });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useSaveSets(), { wrapper });

    // Lower the PR session offline: true all-time max is unknown (>180d history might beat 80 kg), so drop it
    act(() => result.current.mutate({
      date: '2026-11-30', exercise_id: 'bench', plan_exercise_id: 's', sets: [{ reps: 5, weight_kg: 70 }],
    }));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(client.getQueryData(statsKey)).toEqual({
      bench: {
        max: null,
        last: [expect.objectContaining({ date: '2026-11-30', weight_kg: 70, reps: 5 })],
      },
    });

    // Delete the latest session offline: last falls back to the cached earlier session instead of []
    act(() => result.current.mutate({
      date: '2026-11-30', exercise_id: 'bench', plan_exercise_id: 's', sets: [],
    }));
    await waitFor(() => expect(client.getQueryData(dayKey)).toEqual([]));
    expect(client.getQueryData(statsKey)).toEqual({
      bench: {
        max: null,
        last: [earlier],
      },
    });
  });

  it('keeps older all-time max and drops last when deleting the only cached session offline', async () => {
    const client = new QueryClient();
    const key = ['bio-set-logs', 'u1', '2026-11-30', ['bench']];
    const statsKey = ['bio-set-logs', 'stats', 'u1', 'all', 'all'];
    const latest = { date: '2026-11-30', exercise_id: 'bench', plan_exercise_id: 's', set_number: 1, reps: 8, weight_kg: 80 };
    const oldPr = { weight_kg: 120, reps: 3, date: '2025-02-14' };
    client.setQueryData(key, [latest]);
    client.setQueryData(statsKey, { bench: { max: oldPr, last: [latest] } });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useSaveSets(), { wrapper });

    act(() => result.current.mutate({
      date: '2026-11-30', exercise_id: 'bench', plan_exercise_id: 's', sets: [],
    }));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(client.getQueryData(statsKey)).toEqual({
      bench: {
        max: oldPr,
        last: [],
      },
    });
  });

  it('parses embedded all-time max and latest session rows from PostgREST', () => {
    const parsed = parseExerciseStatsRows([
      {
        id: 'bench',
        max_set: [{ date: '2025-01-10', reps: 5, weight_kg: 100, set_number: 2 }],
        recent: [
          { date: '2025-05-01', exercise_id: 'bench', plan_exercise_id: null, set_number: 2, reps: 10, weight_kg: 80 },
          { date: '2025-05-01', exercise_id: 'bench', plan_exercise_id: null, set_number: 1, reps: 12, weight_kg: 80 },
          { date: '2025-04-20', exercise_id: 'bench', plan_exercise_id: null, set_number: 1, reps: 12, weight_kg: 75 },
        ],
      },
      { id: 'empty', max_set: [], recent: [] },
    ]);
    expect(parsed.bench.max).toEqual({ date: '2025-01-10', reps: 5, weight_kg: 100 });
    expect(parsed.bench.last.map((s) => [s.date, s.set_number, s.reps])).toEqual([
      ['2025-05-01', 1, 12],
      ['2025-05-01', 2, 10],
    ]);
    expect(parsed.empty).toEqual({ max: null, last: [] });
  });
});
