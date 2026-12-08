import { format, subDays } from 'date-fns';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

function pruneByDate(record: Record<string, boolean>, cutoff: string): Record<string, boolean> {
  const next: Record<string, boolean> = {};
  for (const [k, v] of Object.entries(record)) {
    if (!v) continue;
    const sep = k.indexOf(':');
    const keyDate = sep >= 0 ? k.slice(0, sep) : '';
    if (sep >= 0 && keyDate >= cutoff) next[k] = v;
  }
  return next;
}

const cutoffDate = () => format(subDays(new Date(), 30), 'yyyy-MM-dd');

interface WarmupStoreState {
  /** `${date}:${workoutKey}` -> true when the workout warm-up block was dismissed */
  dismissedBlocks: Record<string, boolean>;
  /** `${date}:${workoutKey}:${slug}` -> true when a suggested warm-up drill was ticked */
  checkedBlockItems: Record<string, boolean>;
  /** `${date}:${exerciseId}` -> true when percentage warm-up sets were dismissed */
  dismissedSets: Record<string, boolean>;
  /** `${date}:${exerciseId}:${index}` -> true when a warm-up set was ticked */
  checkedSets: Record<string, boolean>;
  setBlockDismissed: (date: string, workout: string, dismissed: boolean) => void;
  toggleBlockItem: (date: string, workout: string, slug: string) => void;
  setSetsDismissed: (date: string, exerciseId: string, dismissed: boolean) => void;
  toggleWarmupSet: (date: string, exerciseId: string, index: number) => void;
}

const wKey = (workout: string) => workout.trim().toLowerCase();

export const useWarmupStore = create<WarmupStoreState>()(
  persist(
    (set) => ({
      dismissedBlocks: {},
      checkedBlockItems: {},
      dismissedSets: {},
      checkedSets: {},
      setBlockDismissed: (date, workout, dismissed) =>
        set((state) => {
          const next = pruneByDate(state.dismissedBlocks, cutoffDate());
          const k = `${date}:${wKey(workout)}`;
          if (dismissed) next[k] = true;
          else delete next[k];
          return { dismissedBlocks: next };
        }),
      toggleBlockItem: (date, workout, slug) =>
        set((state) => {
          const next = pruneByDate(state.checkedBlockItems, cutoffDate());
          const k = `${date}:${wKey(workout)}:${slug}`;
          if (next[k]) delete next[k];
          else next[k] = true;
          return { checkedBlockItems: next };
        }),
      setSetsDismissed: (date, exerciseId, dismissed) =>
        set((state) => {
          const next = pruneByDate(state.dismissedSets, cutoffDate());
          const k = `${date}:${exerciseId}`;
          if (dismissed) next[k] = true;
          else delete next[k];
          return { dismissedSets: next };
        }),
      toggleWarmupSet: (date, exerciseId, index) =>
        set((state) => {
          const next = pruneByDate(state.checkedSets, cutoffDate());
          const k = `${date}:${exerciseId}:${index}`;
          if (next[k]) delete next[k];
          else next[k] = true;
          return { checkedSets: next };
        }),
    }),
    {
      name: 'lifeos-workout-warmups',
      partialize: (state) => ({
        dismissedBlocks: state.dismissedBlocks,
        checkedBlockItems: state.checkedBlockItems,
        dismissedSets: state.dismissedSets,
        checkedSets: state.checkedSets,
      }),
    },
  ),
);
