import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/**
 * Android "wallpaper colours" setting. Kept out of useUIStore on purpose: it is a per-device choice
 * and must not sync to `user_app_settings`.
 */
interface DynamicColorState {
  enabled: boolean;
  /** Whether this device has system palettes; null until checked. Not persisted. */
  supported: boolean | null;
  setEnabled: (enabled: boolean) => void;
  setSupported: (supported: boolean) => void;
}

export const useDynamicColorStore = create<DynamicColorState>()(
  persist(
    (set) => ({
      enabled: true,
      supported: null,
      setEnabled: (enabled) => set({ enabled }),
      setSupported: (supported) => set({ supported }),
    }),
    { name: 'lifeos-dynamic-color', partialize: ({ enabled }) => ({ enabled }) },
  ),
);
