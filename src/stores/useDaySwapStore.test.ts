import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useDaySwapStore } from './useDaySwapStore';

describe('useDaySwapStore', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-04T12:00:00Z'));
    useDaySwapStore.setState({ swaps: {} });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('stores a swap for a date and slot', () => {
    useDaySwapStore.getState().setSwap('2026-12-04', 'slot-1', 'ex-2');
    expect(useDaySwapStore.getState().swaps).toEqual({
      '2026-12-04:slot-1': 'ex-2',
    });
  });

  it('prunes keys older than 30 days before today on setSwap', () => {
    useDaySwapStore.setState({
      swaps: {
        '2026-11-03:slot-old': 'ex-old', // 31 days ago -> pruned
        '2026-11-04:slot-edge': 'ex-edge', // 30 days ago -> kept
        '2026-12-01:slot-recent': 'ex-recent', // recent -> kept
      },
    });

    useDaySwapStore.getState().setSwap('2026-12-04', 'slot-new', 'ex-new');

    expect(useDaySwapStore.getState().swaps).toEqual({
      '2026-11-04:slot-edge': 'ex-edge',
      '2026-12-01:slot-recent': 'ex-recent',
      '2026-12-04:slot-new': 'ex-new',
    });
  });

  it('clearSwapsFrom deletes swaps of that slot from fromDate onward and keeps earlier dates and other slots', () => {
    useDaySwapStore.setState({
      swaps: {
        '2026-12-02:slot-1': 'ex-past',
        '2026-12-04:slot-1': 'ex-today',
        '2026-12-06:slot-1': 'ex-future',
        '2026-12-04:slot-2': 'ex-other',
      },
    });

    useDaySwapStore.getState().clearSwapsFrom('slot-1', '2026-12-04');

    expect(useDaySwapStore.getState().swaps).toEqual({
      '2026-12-02:slot-1': 'ex-past',
      '2026-12-04:slot-2': 'ex-other',
    });
  });
});
