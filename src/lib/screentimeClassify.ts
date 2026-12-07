import { classifyApp, type AppInput, type AppClassification } from '../../supabase/functions/_shared/appCategories.ts';
import { historySuggester } from './suggestFromHistory';
import type { ScreentimeAppStat } from '../types/schema';

/** A fallback for apps nothing else recognises, learned from the user's own category choices. */
export function overrideFallback(overrides: Record<string, string>): (i: AppInput) => AppClassification | null {
  const suggest = historySuggester(
    Object.entries(overrides)
      .filter(([key, category]) => key.startsWith('name:') && category && category !== 'Uncategorized')
      .map(([key, category]) => ({ name: key.slice('name:'.length), category })),
  );
  return (i) => {
    // Package ids share words like vendor names, so only readable app names are compared.
    if (/^[a-z]\w*(\.\w+)+$/i.test(i.appName.trim())) return null;
    const guess = suggest(i.appName);
    return guess ? { ...guess, source: 'history' } : null;
  };
}

export function classifyAppRows(
  rows: ScreentimeAppStat[],
  overrides: Record<string, string>,
  osCategories: Record<string, string> = {},
  fallback: (i: AppInput) => AppClassification | null = overrideFallback(overrides),
): ScreentimeAppStat[] {
  const cache = new Map<string, AppClassification>();
  return rows.map((row) => {
    const key = JSON.stringify([row.app_name, row.process_path, row.platform, row.category]);
    let result = cache.get(key);
    if (!result) {
      result = classifyApp(
        {
          appName: row.app_name,
          processPath: row.process_path,
          platform: row.platform,
          storedCategory: row.category,
          osCategory: row.process_path ? osCategories[row.process_path] : undefined,
        },
        overrides,
        fallback,
      );
      cache.set(key, result);
    }
    return {
      ...row,
      category: result.category,
      category_confidence: result.confidence,
      category_source: result.source,
    };
  });
}
