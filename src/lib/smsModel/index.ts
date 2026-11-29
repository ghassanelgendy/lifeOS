import type { SmsModel } from './model.ts';

let loading: Promise<SmsModel> | null = null;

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
