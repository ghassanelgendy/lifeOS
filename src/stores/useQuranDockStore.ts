import { create } from 'zustand';

/** What the app shells need to draw the Quran play button beside the bottom bar. */
export interface QuranDock {
  isPlaying: boolean;
  /** Position inside the selected ayah range, 0 to 1. */
  progress: number;
  toggle: () => void;
  openPlayer: () => void;
}

interface QuranDockState {
  /** Null while there is nothing to play: the Quran module is closed, or on a tab without a player. */
  dock: QuranDock | null;
  setDock: (dock: QuranDock | null) => void;
}

export const useQuranDockStore = create<QuranDockState>((set) => ({
  dock: null,
  setDock: (dock) => set({ dock }),
}));
