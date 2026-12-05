import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { format } from 'date-fns';
import { useToday } from './useResumeRevision';

describe('today', () => {
  afterEach(() => vi.useRealTimers());

  it('moves on at midnight and is otherwise the same object', async () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 5, 23, 59, 30) });
    const { result, rerender } = renderHook(() => useToday());
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
    await act(async () => void (await vi.advanceTimersByTimeAsync(40_000)));
    expect(format(result.current, 'yyyy-MM-dd')).toBe('2026-12-06');
  });
});
