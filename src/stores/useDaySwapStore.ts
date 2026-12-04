import { format, subDays } from 'date-fns';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface DaySwapStoreState {
  /** Key `${yyyy-MM-dd}:${slotId}` -> exercise id */
  swaps: Record<string, string>;
  setSwap: (date: string, slotId: string, exerciseId: string) => void;
  clearSwapsFrom: (slotId: string, fromDate: string) => void;
}

export const useDaySwapStore = create<DaySwapStoreState>()(
  persist(
    (set) => ({
      swaps: {},
      setSwap: (date, slotId, exerciseId) =>
        set((state) => {
          const cutoff = format(subDays(new Date(), 30), 'yyyy-MM-dd');
          const next: Record<string, string> = {};
          for (const [key, value] of Object.entries(state.swaps)) {
            const sep = key.indexOf(':');
            const keyDate = sep >= 0 ? key.slice(0, sep) : '';
            if (sep >= 0 && keyDate >= cutoff) {
              next[key] = value;
            }
          }
          next[`${date}:${slotId}`] = exerciseId;
          return { swaps: next };
        }),
      clearSwapsFrom: (slotId, fromDate) =>
        set((state) => {
          const next: Record<string, string> = {};
          for (const [key, value] of Object.entries(state.swaps)) {
            const sep = key.indexOf(':');
            const keyDate = sep >= 0 ? key.slice(0, sep) : '';
            const keySlotId = sep >= 0 ? key.slice(sep + 1) : '';
            if (sep >= 0 && keySlotId === slotId && keyDate >= fromDate) {
              continue;
            }
            next[key] = value;
          }
          return { swaps: next };
        }),
    }),
    {
      name: 'lifeos-day-swaps',
      partialize: (state) => ({ swaps: state.swaps }),
    }
  )
);
