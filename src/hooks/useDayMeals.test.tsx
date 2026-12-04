import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PoolFood } from '../data/foodDb';
import type { Portion } from '../lib/mealGen';
import type { Food } from '../types/bioPlan';
import { ensureFoods, isMissingTable, useDayMeals } from './useDayMeals';

const mockDayMealsResult = vi.fn<() => Promise<{ data: unknown; error: unknown }>>();
const mockFoodsSelect = vi.fn<() => Promise<{ data: unknown; error: unknown }>>();
const mockFoodsInsert = vi.fn<(rows: unknown[]) => Promise<{ data: unknown; error: unknown }>>();

vi.mock('./useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('../lib/supabase', () => ({
  supabase: {
    from: (table: string) => {
      if (table === 'foods') {
        return {
          select: () => ({
            eq: () => mockFoodsSelect(),
          }),
          insert: (rows: unknown[]) => ({
            select: () => mockFoodsInsert(rows),
          }),
        };
      }
      return {
        select: () => ({
          eq: () => ({
            gte: () => ({
              lte: () => mockDayMealsResult(),
            }),
          }),
        }),
      };
    },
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
    mockFoodsSelect.mockReset();
    mockFoodsInsert.mockReset();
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

  it('ensureFoods never creates a new food for a portion with existing and preserves order while merging duplicates', async () => {
    const customFood: Food = {
      id: 'existing-1',
      name: 'Homemade Sauce',
      per_amount: 100,
      unit: 'g',
      kcal: 90,
      protein_g: 2,
      carbs_g: 10,
      fat_g: 4,
      image_url: null,
    };
    const secondFood: Food = {
      id: 'existing-2',
      name: 'House Salad',
      per_amount: 100,
      unit: 'g',
      kcal: 25,
      protein_g: 1,
      carbs_g: 4,
      fat_g: 0.2,
      image_url: null,
    };
    const dummyPool = (f: Food): PoolFood => ({
      ...f,
      image_url: undefined,
      source: 'Starter',
      role: 'carb',
      slots: [],
      allergens: [],
      grams_per_unit: f.per_amount,
      unit: 'g',
    });
    const newPoolFood: PoolFood = {
      id: 'usda-quinoa',
      name: 'Quinoa, cooked',
      per_amount: 100,
      unit: 'g',
      grams_per_unit: 100,
      kcal: 120,
      protein_g: 4.4,
      carbs_g: 21.3,
      fat_g: 1.92,
      role: 'carb',
      slots: ['main'],
      allergens: [],
      source: 'USDA',
    };

    const existingOnly: Portion[] = [{ food: dummyPool(customFood), amount: 50, existing: customFood }];
    const existingOnlyResult = await ensureFoods(existingOnly, 'u1');
    expect(mockFoodsSelect).not.toHaveBeenCalled();
    expect(mockFoodsInsert).not.toHaveBeenCalled();
    expect(existingOnlyResult).toEqual([
      { food_id: 'existing-1', amount: 50, food: customFood },
    ]);

    const createdQuinoa: Food = {
      id: 'created-quinoa',
      name: 'Quinoa, cooked',
      per_amount: 100,
      unit: 'g',
      kcal: 120,
      protein_g: 4.4,
      carbs_g: 21.3,
      fat_g: 1.92,
      image_url: null,
    };
    mockFoodsSelect.mockResolvedValue({ data: [], error: null });
    mockFoodsInsert.mockResolvedValue({ data: [createdQuinoa], error: null });

    const mixed: Portion[] = [
      { food: dummyPool(customFood), amount: 40, existing: customFood },
      { food: newPoolFood, amount: 150 },
      { food: dummyPool(secondFood), amount: 80, existing: secondFood },
      { food: dummyPool(customFood), amount: 20, existing: customFood },
    ];
    const mixedResult = await ensureFoods(mixed, 'u1');

    expect(mockFoodsInsert).toHaveBeenCalledTimes(1);
    const insertedRows = mockFoodsInsert.mock.calls[0][0];
    expect(insertedRows).toHaveLength(1);
    expect((insertedRows[0] as { name: string }).name).toBe('Quinoa, cooked');

    expect(mixedResult).toEqual([
      { food_id: 'existing-1', amount: 60, food: customFood },
      { food_id: 'created-quinoa', amount: 150, food: createdQuinoa },
      { food_id: 'existing-2', amount: 80, food: secondFood },
    ]);
  });
});
