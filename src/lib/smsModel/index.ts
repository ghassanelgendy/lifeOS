import type { HistoryRow } from './history.ts';
import { learnedExamples, readMemory, saveHistory } from './learning.ts';
import type { SmsModel } from './model.ts';

let loading: Promise<SmsModel> | null = null;
let trained: { signature: string; model: SmsModel } | null = null;

/** Loaded on demand so the weights stay out of the main bundle. */
export function loadSmsModel(): Promise<SmsModel> {
  loading ??= Promise.all([import('./model.ts'), import('./weights.json')]).then(([m, w]) =>
    m.createSmsModel(w.default),
  );
  loading.catch(() => {
    loading = null;
  });
  return loading;
}

export type { SmsModel, SmsPrediction } from './model.ts';

/**
 * The shipped model plus what this phone has learned. On first use it studies the owner's saved
 * SMS transactions (`fetchHistory`, once per device); after that it needs no network.
 */
export async function loadPersonalSmsModel(
  userId: string,
  fetchHistory: () => Promise<HistoryRow[]>,
): Promise<SmsModel> {
  const [base, { personalize }, { examplesFromHistory }] = await Promise.all([
    loadSmsModel(),
    import('./personal.ts'),
    import('./history.ts'),
  ]);
  if (readMemory(userId).history === null) {
    // If this fails, history stays unset and is fetched again next time.
    await fetchHistory()
      .then((rows) => saveHistory(userId, examplesFromHistory(rows)))
      .catch((error) => console.warn('SMS history unavailable; will retry', error));
  }
  const examples = learnedExamples(userId);
  const signature = `${userId}:${JSON.stringify(examples)}`;
  if (trained?.signature !== signature) trained = { signature, model: personalize(base, examples) };
  return trained.model;
}
