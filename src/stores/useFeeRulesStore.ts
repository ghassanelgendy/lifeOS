import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DEFAULT_FEE_RULES, type FeeRule } from '../lib/finance/fees';

interface FeeRulesState {
  rules: FeeRule[];
  addRule: (rule: Omit<FeeRule, 'id'>) => void;
  updateRule: (id: string, patch: Partial<Omit<FeeRule, 'id'>>) => void;
  removeRule: (id: string) => void;
  reset: () => void;
}

/** The user's fee schedules. Kept on the device; fees are derived from them on read. */
export const useFeeRulesStore = create<FeeRulesState>()(
  persist(
    (set) => ({
      rules: DEFAULT_FEE_RULES,
      addRule: (rule) => set((s) => ({ rules: [...s.rules, { ...rule, id: `fee-${Date.now().toString(36)}` }] })),
      updateRule: (id, patch) => set((s) => ({ rules: s.rules.map((r) => (r.id === id ? { ...r, ...patch } : r)) })),
      removeRule: (id) => set((s) => ({ rules: s.rules.filter((r) => r.id !== id) })),
      reset: () => set({ rules: DEFAULT_FEE_RULES }),
    }),
    { name: 'lifeos-fee-rules' },
  ),
);
