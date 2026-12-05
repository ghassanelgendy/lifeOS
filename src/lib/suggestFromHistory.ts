/**
 * Guesses from the user's own labels (rules, categorised expenses, app overrides). Pure and
 * on-device: nothing is stored or sent anywhere. A word of the new name counts when at least two
 * different labelled merchants/apps contain it and 80% of them share a category.
 */
import { normalizeMerchant } from '../../supabase/functions/_shared/merchants.ts';

export interface Labelled {
  name: string;
  category: string;
}

export interface HistorySuggestion {
  category: string;
  confidence: number;
}

export const HISTORY_CONFIDENCE = 0.65;
const MIN_NAMES = 2;
const MIN_AGREEMENT = 0.8;

const STOP_WORDS = new Set(
  [
    'egypt', 'store', 'branch', 'city', 'mall', 'user',
    // words that say nothing about what a merchant or app is
    'card', 'account', 'acc', 'order', 'cash', 'gate', 'pos', 'ref', 'transfer', 'payment', 'quick', 'expense',
    'paymob', 'fawry', 'paypal', 'the', 'and', 'for', 'com', 'app', 'pro', 'lite', 'beta', 'free', 'mobile',
    'android', 'google', 'microsoft', 'samsung',
  ].map(normalizeMerchant),
);

function words(name: string): string[] {
  return normalizeMerchant(name)
    .split(' ')
    .filter((w) => w.length >= 3 && !/^\p{N}+$/u.test(w));
}

/** Builds the lookup once; use it when suggesting for many names. */
export function historySuggester(labelled: Labelled[]): (name: string) => HistorySuggestion | null {
  // One vote per merchant/app, however many rows or branch numbers it has.
  const votes = new Map<string, Map<string, number>>();
  for (const { name, category } of labelled) {
    const identity = words(name).join(' ');
    if (!identity) continue;
    const counts = votes.get(identity) ?? new Map<string, number>();
    counts.set(category, (counts.get(category) ?? 0) + 1);
    votes.set(identity, counts);
  }

  const index = new Map<string, Map<string, number>>();
  for (const [identity, counts] of votes) {
    const [category] = [...counts].sort((a, b) => b[1] - a[1])[0];
    for (const word of new Set(identity.split(' '))) {
      if (STOP_WORDS.has(word)) continue;
      const byCategory = index.get(word) ?? new Map<string, number>();
      byCategory.set(category, (byCategory.get(category) ?? 0) + 1);
      index.set(word, byCategory);
    }
  }

  return (name) => {
    const found = new Set<string>();
    for (const word of words(name)) {
      const byCategory = index.get(word);
      if (!byCategory) continue;
      const total = [...byCategory.values()].reduce((a, b) => a + b, 0);
      if (total < MIN_NAMES) continue;
      for (const [category, n] of byCategory) {
        if (n / total >= MIN_AGREEMENT) found.add(category);
      }
    }
    // Words pointing at different categories are not evidence for either.
    if (found.size !== 1) return null;
    return { category: [...found][0], confidence: HISTORY_CONFIDENCE };
  };
}

export function suggestFromHistory(name: string, labelled: Labelled[]): HistorySuggestion | null {
  return historySuggester(labelled)(name);
}
