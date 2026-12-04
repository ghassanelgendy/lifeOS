import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isMissingTable, useDayMeals } from './useDayMeals';

const mockDayMealsResult = vi.fn<() => Promise<{ data: unknown; error: unknown }>>();

vi.mock('./useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('../lib/supabase', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({
          gte: () => ({
            lte: () => mockDayMealsResult(),
          }),
        }),
      }),
    }),
  },
}));

function createWrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

describe('useDayMeals', () => {
  beforeEach(() => {
    mockDayMealsResult.mockReset();
  });

  it('detects missing-table PostgREST and Postgres codes', () => {
    expect(isMissingTable({ code: 'PGRST205' })).toBe(true);
    expect(isMissingTable({ code: '42P01' })).toBe(true);
    expect(isMissingTable({ code: 'PGRST202' })).toBe(true);
    expect(isMissingTable({ code: 'XX000' })).toBe(false);
    expect(isMissingTable(null)).toBe(false);
  });

  it('returns { available: false, rows: [] } on a missing-table error', async () => {
    mockDayMealsResult.mockResolvedValue({
      data: null,
      error: { code: 'PGRST205', message: 'Could not find the table day_meals' },
    });

    const { result } = renderHook(() => useDayMeals('2026-12-01', '2026-12-07'), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual({ available: false, rows: [] });
  });

  it('surfaces non-missing-table errors as query errors', async () => {
    mockDayMealsResult.mockResolvedValue({
      data: null,
      error: { code: 'XX000', message: 'Internal error' },
    });

    const { result } = renderHook(() => useDayMeals('2026-12-01', '2026-12-07'), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});
