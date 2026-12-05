/**
 * The messages waiting for the owner. They hold the raw SMS, so the app keeps them in the plugin's
 * encrypted store (see reviewStorage.ts), never in the database. Bounded; the oldest fall off.
 */
import type { ReviewReason } from './triage.ts';

export const MAX_REVIEW = 300;

export interface ReviewItem {
  /** The native queue's message id. */
  id: string;
  userId: string;
  sender: string;
  body: string;
  /** SMS timestamp, epoch ms. */
  timestamp: number;
  /** Import identity; becomes the transaction's `processing_notes`. */
  key: string;
  reason: ReviewReason;
  /** In EGP; null when unknown or in another currency. */
  amount: number | null;
  currency: string | null;
  originalAmount: number | null;
  direction: 'In' | 'Out' | null;
  entity: string | null;
  account: string | null;
  bank: string;
  type: string;
  category: string | null;
  /** What the rules alone read; confirming exactly this trusts the wording. */
  rules: { amount: number; direction: string; entity: string | null } | null;
}

export interface TextStorage {
  get(): Promise<string | null>;
  set(value: string): Promise<void>;
}

export interface ReviewStore {
  list(userId: string): Promise<ReviewItem[]>;
  /** Returns how many were new. Throws if they could not be saved. */
  add(items: ReviewItem[]): Promise<number>;
  remove(ids: string[]): Promise<void>;
  subscribe(listener: () => void): () => void;
}

export function createReviewStore(storage: TextStorage): ReviewStore {
  const listeners = new Set<() => void>();
  /** Writes are serialised, so an import and a tap on the screen cannot overwrite each other. */
  let tail: Promise<unknown> = Promise.resolve();

  const read = async (): Promise<ReviewItem[]> => {
    // A failed read throws: writing over a list that could not be read would lose it.
    const raw = await storage.get();
    if (!raw) return [];
    try {
      const value: unknown = JSON.parse(raw);
      return Array.isArray(value) ? (value as ReviewItem[]) : [];
    } catch {
      return [];
    }
  };

  const change = <T>(edit: (items: ReviewItem[]) => { next: ReviewItem[] | null; result: T }): Promise<T> => {
    const run = tail.then(async () => {
      const { next, result } = edit(await read());
      if (next) {
        await storage.set(JSON.stringify(next));
        listeners.forEach((listener) => listener());
      }
      return result;
    });
    tail = run.catch(() => undefined);
    return run;
  };

  return {
    list: async (userId) => {
      await tail;
      return (await read()).filter((i) => i.userId === userId).sort((a, b) => b.timestamp - a.timestamp);
    },
    add: (items) =>
      items.length === 0
        ? Promise.resolve(0)
        : change((current) => {
            const ids = new Set(current.map((i) => i.id));
            const keys = new Set(current.map((i) => `${i.userId}:${i.key}`));
            const fresh = items.filter((i) => {
              if (ids.has(i.id) || keys.has(`${i.userId}:${i.key}`)) return false;
              ids.add(i.id);
              keys.add(`${i.userId}:${i.key}`);
              return true;
            });
            if (fresh.length === 0) return { next: null, result: 0 };
            const next = [...current, ...fresh].sort((a, b) => a.timestamp - b.timestamp).slice(-MAX_REVIEW);
            return { next, result: fresh.length };
          }),
    remove: (ids) =>
      ids.length === 0
        ? Promise.resolve()
        : change((current) => {
            const next = current.filter((i) => !ids.includes(i.id));
            return { next: next.length === current.length ? null : next, result: undefined };
          }),
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
