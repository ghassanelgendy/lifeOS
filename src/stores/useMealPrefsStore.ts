import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Allergen } from '../data/foodDb';

interface MealPrefsState {
  byUser: Record<string, Allergen[]>;
  toggle: (userId: string, allergen: Allergen) => void;
}

export const useMealPrefsStore = create<MealPrefsState>()(
  persist(
    (set) => ({
      byUser: {},
      toggle: (userId, allergen) =>
        set((state) => {
          const current = state.byUser[userId] ?? [];
          const next = current.includes(allergen)
            ? current.filter((a) => a !== allergen)
            : [...current, allergen];
          return {
            byUser: {
              ...state.byUser,
              [userId]: next,
            },
          };
        }),
    }),
    {
      name: 'lifeos-meal-exclusions',
      partialize: (state) => ({ byUser: state.byUser }),
    },
  ),
);
